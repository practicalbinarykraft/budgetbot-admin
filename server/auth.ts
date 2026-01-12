/**
 * Admin Server Authentication Setup
 * 
 * Junior-Friendly Guide:
 * =====================
 * Этот файл настраивает сессии для админ-сервера.
 * В отличие от основного проекта, здесь НЕТ авторизации обычных пользователей,
 * только админские сессии (adminId в req.session).
 * 
 * Админская авторизация обрабатывается в routes/auth.routes.ts
 * через admin-auth.service.ts
 */

import type { Express } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import memorystore from "memorystore";
import { pool } from "./db";
import { logError, logWarning, logInfo } from "./lib/logger";
import { env } from "./lib/env";

const PgSession = connectPgSimple(session);
const MemoryStore = memorystore(session);

export async function setupAuth(app: Express) {
  // 🔒 Validate SESSION_SECRET
  if (!process.env.SESSION_SECRET) {
    throw new Error(
      'SESSION_SECRET environment variable is required. ' +
      'Generate with: openssl rand -base64 32'
    );
  }

  if (process.env.SESSION_SECRET.length < 32) {
    logWarning(
      'SESSION_SECRET is too short (< 32 characters). ' +
      'Generate a stronger secret with: openssl rand -base64 32'
    );
  }

  // 💾 Session Store - Try PostgreSQL, fallback to Memory
  let sessionStore: session.Store;
  
  try {
    // Test database connection first
    await pool.query('SELECT 1');
    
    // Database is available, use PostgreSQL session store
    sessionStore = new PgSession({
      pool: pool,
      tableName: 'session',
      createTableIfMissing: false,
      pruneSessionInterval: 60 * 15,
      errorLog: (error) => {
        logError('Session store error', error as Error);
      }
    });
    logInfo('✅ [ADMIN SERVER] Using PostgreSQL session store');
  } catch (error) {
    // Fallback to memory store if PostgreSQL is unavailable
    logWarning('⚠️  [ADMIN SERVER] PostgreSQL unavailable, using Memory session store (sessions will not persist across restarts)');
    logError('Database connection failed', error as Error);
    sessionStore = new MemoryStore({
      checkPeriod: 86400000 // Prune expired entries every 24h
    });
  }

  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      httpOnly: true, // Prevent XSS attacks
      sameSite: 'lax', // CSRF protection
    },
  };

  if (app.get("env") === "production") {
    app.set("trust proxy", 1);
    // Only enable secure cookies if SECURE_COOKIES is not explicitly disabled
    if (env.SECURE_COOKIES) {
      sessionSettings.cookie = {
        ...sessionSettings.cookie,
        secure: true, // HTTPS only
      };
    } else {
      logWarning('⚠️  [ADMIN SERVER] Running in production without secure cookies (SECURE_COOKIES=false). Sessions will work over HTTP but this is not recommended for production.');
    }
  }

  app.use(session(sessionSettings));
  
  logInfo('✅ [ADMIN SERVER] Session middleware configured');
}
