/**
 * Admin API Configuration
 * 
 * Junior-Friendly Guide:
 * =====================
 * Конфигурация для админ-API.
 * Базовый URL админ-сервера берется из переменной окружения VITE_ADMIN_API_URL.
 * 
 * Использование:
 *   import { ADMIN_API_URL } from './admin-config';
 *   fetch(`${ADMIN_API_URL}/api/auth/login`, ...)
 */

export const ADMIN_API_URL = import.meta.env.VITE_ADMIN_API_URL || 'http://localhost:3001';
