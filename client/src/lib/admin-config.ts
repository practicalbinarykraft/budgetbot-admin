/**
 * Admin API Configuration
 *
 * VITE_ADMIN_API_URL must be set at build time.
 * In development: VITE_ADMIN_API_URL=http://localhost:3001
 * In production: VITE_ADMIN_API_URL=https://admin-api.yourdomain.com
 */

function getApiUrl(): string {
  const url = import.meta.env.VITE_ADMIN_API_URL;
  if (!url) {
    if (import.meta.env.PROD) {
      throw new Error('VITE_ADMIN_API_URL is not set. Build-time configuration required.');
    }
    // Only allow localhost fallback in development
    return 'http://localhost:3001';
  }
  return url;
}

export const ADMIN_API_URL = getApiUrl();
