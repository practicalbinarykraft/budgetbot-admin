// ===== Environment Validation (MUST be first import) =====
import { env, logEnvConfig } from "./lib/env";

// ===== Sentry Initialization (MUST be early, after env validation) =====
import { initSentry } from "./lib/sentry";
initSentry();

import express, { type Request, Response, NextFunction } from "express";
import cors from "cors";
import { registerRoutes } from "./routes/index";
import { setupAuth } from "./auth";
import { createServer } from "http";
import logger, { logError, logInfo, logRequest } from "./lib/logger";
import { captureException } from "./lib/sentry";
import { isAppError, toAppError } from "./lib/errors";
import { apiLimiter } from "./middleware/rate-limiter";
import { securityHeaders } from "./middleware/security-headers";
import { requestId } from "./middleware/request-id";
import { compressResponse } from "./middleware/compression";

// Log validated environment config
logEnvConfig(logInfo);

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3001; // Другой порт для админки!

// Render.com requires longer timeouts for free tier
server.keepAliveTimeout = 120000;
server.headersTimeout = 120000;

// Security headers - MUST be first middleware
app.use(securityHeaders);

// Request ID for tracing
app.use(requestId);

// Response compression (gzip)
app.use(compressResponse);

// CORS - разрешить только админский домен
app.use(cors({
  origin: process.env.ADMIN_FRONTEND_URL || "http://localhost:5174",
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Rate limiting - protect API from abuse
app.use('/api', apiLimiter);

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;

    // Log API requests
    if (req.path.startsWith("/api")) {
      logRequest(req, res, duration);
    }
  });

  next();
});

(async () => {
  // Setup authentication (async - needs to check DB connection)
  await setupAuth(app);
  
  logInfo('[ADMIN SERVER] About to register routes...');
  registerRoutes(app);
  logInfo('[ADMIN SERVER] Routes registered');

  // Global error handler - MUST be last middleware
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    // Convert to AppError for consistent handling
    const appError = isAppError(err) ? err : toAppError(err);
    const status = appError.statusCode || 500;
    const admin = req.admin as { id?: number; email?: string } | undefined;

    // Log error with Winston
    logError('Request failed', err, {
      requestId: req.requestId,
      status,
      code: appError.code,
      path: req.path,
      method: req.method,
      ip: req.ip,
      adminId: admin?.id,
    });

    // Send to Sentry
    captureException(err, {
      tags: {
        component: 'admin-server',
        path: req.path,
        method: req.method,
      },
      extra: {
        requestId: req.requestId,
        adminId: admin?.id,
        adminEmail: admin?.email,
      },
    });

    // Send error response
    res.status(status).json({
      error: appError.message || 'Internal server error',
      code: appError.code,
      requestId: req.requestId,
    });
  });

  // Health check endpoint — verifies database connectivity
  app.get('/api/health', async (_req, res) => {
    try {
      const { pool } = await import('./db');
      await pool.query('SELECT 1');
      res.json({
        status: 'healthy',
        service: 'admin-server',
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: 'unhealthy',
        service: 'admin-server',
        timestamp: new Date().toISOString(),
        error: 'Database connection failed',
      });
    }
  });

  // Start server
  server.listen(PORT, () => {
    logInfo(`[ADMIN SERVER] Running on port ${PORT}`);
    logInfo(`[ADMIN SERVER] Environment: ${env.NODE_ENV}`);
    logInfo(`[ADMIN SERVER] Frontend URL: ${process.env.ADMIN_FRONTEND_URL || 'http://localhost:5174'}`);
  });

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logInfo(`[ADMIN SERVER] ${signal} received, shutting down gracefully...`);
    server.close(async () => {
      try {
        const { pool } = await import('./db');
        await pool.end();
        logInfo('[ADMIN SERVER] Database pool closed');
      } catch (err) {
        logError('Error closing database pool', err);
      }
      try {
        const { closeRedis } = await import('./lib/redis');
        await closeRedis();
        logInfo('[ADMIN SERVER] Redis connection closed');
      } catch (err) {
        logError('Error closing Redis connection', err);
      }
      logInfo('[ADMIN SERVER] Server closed');
      process.exit(0);
    });

    // Force exit after 30s if graceful shutdown fails
    setTimeout(() => {
      logError('Graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, 30000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
})();
