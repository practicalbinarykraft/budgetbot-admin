/**
 * Admin Server Routes Registration
 * 
 * Junior-Friendly Guide:
 * =====================
 * Этот файл регистрирует все роуты для админ-сервера.
 * В отличие от основного проекта, здесь НЕТ префикса /api/admin,
 * роуты идут напрямую /api/auth, /api/users и т.д.
 * 
 * Структура:
 * - /api/auth - авторизация админов
 * - /api/users - управление пользователями
 * - /api/metrics - метрики системы
 * - /api/analytics - аналитика
 * - /api/system - системная информация
 * - /api/broadcasts - рассылки
 * - /api/support - поддержка
 * - /api/audit-logs - логи аудита
 * - /api/migration - миграции
 */

import type { Express } from "express";
import authRouter from "./auth.routes";
import usersRouter from "./users.routes";
import analyticsRouter from "./analytics.routes";
import systemRouter from "./system.routes";
import broadcastsRouter from "./broadcasts.routes";
import supportRouter from "./support.routes";
import metricsRouter from "./metrics.routes";
import auditLogRouter from "./audit-log.routes";
import migrationRouter from "./migration.routes";

export function registerRoutes(app: Express) {
  // Админ-аутентификация
  app.use("/api/auth", authRouter);
  
  // Админ-роуты (требуют аутентификации через requireAdmin middleware)
  app.use("/api/users", usersRouter);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/system", systemRouter);
  app.use("/api/broadcasts", broadcastsRouter);
  app.use("/api/support", supportRouter);
  app.use("/api/metrics", metricsRouter);
  app.use("/api/audit-logs", auditLogRouter);
  app.use("/api/migration", migrationRouter);
}
