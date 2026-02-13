/**
 * Security Headers Middleware
 *
 * Adds security headers to protect against common web vulnerabilities.
 *
 * Headers added:
 * - X-Content-Type-Options: nosniff (prevents MIME sniffing)
 * - X-Frame-Options: DENY (prevents clickjacking)
 * - X-XSS-Protection: 0 (disabled, CSP is better)
 * - Strict-Transport-Security (HTTPS enforcement in production)
 * - Content-Security-Policy (XSS prevention)
 */

import helmet from 'helmet';

const isDev = process.env.NODE_ENV === 'development';
const isSecure = process.env.SECURE_COOKIES !== 'false';

/**
 * Security headers middleware using helmet
 * Configured for API + SPA architecture
 */
export const securityHeaders = helmet({
  // Prevent clickjacking
  frameguard: { action: 'deny' },

  // Prevent MIME type sniffing
  noSniff: true,

  // Hide X-Powered-By header
  hidePoweredBy: true,

  // HSTS - enable only when HTTPS is configured (SECURE_COOKIES=true)
  hsts: isSecure
    ? { maxAge: 31536000, includeSubDomains: true, preload: false }
    : false,

  // Cross-Origin headers for SPA assets
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: false,
  originAgentCluster: false,

  // Content Security Policy
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      // unsafe-inline needed for Vite HMR in dev; unsafe-eval needed for some chart libs
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        ...(isDev ? ["'unsafe-eval'"] : []),
        "https://telegram.org",
      ],
      scriptSrcElem: ["'self'", "'unsafe-inline'", "https://telegram.org"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      connectSrc: [
        "'self'",
        "https://api.anthropic.com",
        "https://fonts.googleapis.com",
        "https://fonts.gstatic.com",
        // WebSocket for production (wss) and development (ws)
        ...(isDev ? ["ws:", "http://localhost:*", "ws://localhost:*"] : ["wss:"]),
      ],
      // Upgrade insecure requests in production with HTTPS
      upgradeInsecureRequests: isSecure ? [] : null,
    },
  },

  // Disable DNS prefetching
  dnsPrefetchControl: { allow: false },

  // Prevent IE from executing downloads in site's context
  ieNoOpen: true,
});
