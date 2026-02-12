/**
 * Admin Users Routes
 * 
 * Junior-Friendly Guide:
 * =====================
 * Эти роуты позволяют админам управлять пользователями:
 * просматривать список, детали, транзакции, timeline и выполнять действия.
 * 
 * Endpoints:
 * - GET /api/users - список пользователей с фильтрами
 * - GET /api/users/:id - детали пользователя
 * - GET /api/users/:id/transactions - транзакции пользователя
 * - GET /api/users/:id/timeline - timeline активности
 * - PATCH /api/users/:id - обновление пользователя
 * 
 * Использование:
 *   import usersRouter from './users.routes';
 *   app.use('/api/users', requireAdmin, usersRouter);
 */

import { Router, Request, Response } from 'express';
import { requireAdmin, AdminRequest } from '../middleware/admin-auth.middleware';
import {
  getUsersList,
  getUserDetails,
  getUserTransactions,
  getUserTimeline,
} from '../services/admin-users.service';
import { logAdminAction } from '../services/admin-audit-log.service';
import { userRepository } from '../repositories/user.repository';
import { grantMessages } from '../services/credits.service';
import { getErrorMessage } from '../lib/errors';
import { getAdminT } from '../lib/admin-i18n';
import { AdminAuditAction, AdminAuditEntityType } from '../lib/admin-audit-constants';
import { z } from 'zod';
import type { InsertUser } from '@shared/schema';
import bcrypt from 'bcryptjs';

const router = Router();

/**
 * GET /api/users/export
 *
 * Экспорт списка пользователей в CSV.
 *
 * Для джуна: Этот эндпоинт формирует CSV-файл со всеми пользователями
 * и отдаёт его как скачиваемый файл. Content-Type: text/csv.
 *
 * Response: CSV-файл (скачивается браузером)
 */
router.get('/export', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const { db } = await import('../db');
    const { sql } = await import('drizzle-orm');

    const result = await db.execute(sql`
      SELECT id, email, name, telegram_id, telegram_username, created_at
      FROM users
      ORDER BY id
    `);

    const rows = result.rows || [];
    const today = new Date().toISOString().slice(0, 10);

    // Формируем CSV
    const header = 'id,email,name,telegram_id,telegram_username,created_at';
    const csvRows = rows.map((row: any) => {
      const escape = (v: any) => {
        if (v === null || v === undefined) return '';
        const s = String(v);
        // Экранируем кавычки и оборачиваем если есть запятые/кавычки/переносы
        if (s.includes(',') || s.includes('"') || s.includes('\n')) {
          return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
      };
      return [row.id, row.email, row.name, row.telegram_id, row.telegram_username, row.created_at]
        .map(escape)
        .join(',');
    });

    const csv = [header, ...csvRows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="users-${today}.csv"`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * GET /api/admin/users
 *
 * Получает список пользователей с фильтрами и пагинацией
 * 
 * Query params:
 * - page: номер страницы (default: 1)
 * - limit: количество на странице (default: 20, max: 100)
 * - search: поиск по имени или email
 * - sortBy: поле для сортировки (created_at, name, email)
 * - sortOrder: порядок сортировки (asc, desc)
 * 
 * Response:
 * {
 *   users: [...],
 *   total: 150,
 *   page: 1,
 *   limit: 20,
 *   totalPages: 8
 * }
 */
const usersQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).optional(),
  search: z.string().optional(),
  status: z.enum(['active', 'inactive']).optional(),
  plan: z.enum(['free', 'starter', 'pro']).optional(),
  sortBy: z.enum(['created_at', 'name', 'email']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

router.get('/', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const t = getAdminT(req);
    const validationResult = usersQuerySchema.safeParse(req.query);
    
    if (!validationResult.success) {
      return res.status(400).json({
        error: t('admin.errors.invalid_query_parameters'),
        details: validationResult.error.errors,
      });
    }

    const params = validationResult.data;

    const result = await getUsersList(params);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * GET /api/admin/users/:id
 * 
 * Получает детальную информацию о пользователе
 * 
 * Response:
 * {
 *   id: number,
 *   email: string,
 *   name: string,
 *   stats: { ... }
 * }
 */
router.get('/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      const t = getAdminT(req);
      return res.status(400).json({ error: t('admin.errors.validation_failed') });
    }

    const userDetails = await getUserDetails(userId);
    if (!userDetails) {
      const t = getAdminT(req);
      return res.status(404).json({ error: t('admin.errors.user_not_found') });
    }

    // Убеждаемся что credits всегда присутствует
    if (!userDetails.credits || typeof userDetails.credits !== 'object') {
      userDetails.credits = {
        totalGranted: 0,
        totalUsed: 0,
        messagesRemaining: 0,
      };
    }

    res.json(userDetails);
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * GET /api/admin/users/:id/transactions
 * 
 * Получает транзакции пользователя с фильтрами
 * 
 * Query params:
 * - page: номер страницы (default: 1)
 * - limit: количество на странице (default: 50, max: 100)
 * - type: фильтр по типу (income, expense)
 * - sortBy: поле для сортировки (date, amount)
 * - sortOrder: порядок сортировки (asc, desc)
 */
router.get('/:id/transactions', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      const t = getAdminT(req);
      return res.status(400).json({ error: t('admin.errors.validation_failed') });
    }

    const { page, limit, type, sortBy, sortOrder } = req.query;

    const params = {
      userId,
      page: page ? parseInt(String(page)) : undefined,
      limit: limit ? parseInt(String(limit)) : undefined,
      type: type as 'income' | 'expense' | undefined,
      sortBy: sortBy as 'date' | 'amount' | undefined,
      sortOrder: sortOrder as 'asc' | 'desc' | undefined,
    };

    const result = await getUserTransactions(params);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * GET /api/admin/users/:id/timeline
 * 
 * Получает timeline активности пользователя
 * 
 * Query params:
 * - limit: количество событий (default: 50)
 */
router.get('/:id/timeline', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      const t = getAdminT(req);
      return res.status(400).json({ error: t('admin.errors.validation_failed') });
    }

    const limit = req.query.limit ? parseInt(String(req.query.limit)) : 50;
    const timeline = await getUserTimeline(userId, limit);
    res.json({ events: timeline });
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * PATCH /api/admin/users/:id
 * 
 * Обновляет информацию о пользователе
 * 
 * Body:
 * {
 *   name?: string,
 *   email?: string
 * }
 */
router.patch('/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      const t = getAdminT(req);
      return res.status(400).json({ error: t('admin.errors.validation_failed') });
    }

    // Валидация входных данных
    const updateSchema = z.object({
      name: z.string().min(1).optional(),
      email: z.string().email().optional(),
      password: z.string().min(6).optional(), // Новый пароль (будет захеширован)
      isBlocked: z.boolean().optional(),
    });

    const validationResult = updateSchema.safeParse(req.body);
    const t = getAdminT(req);
    if (!validationResult.success) {
      return res.status(400).json({
        error: t('admin.errors.validation_failed'),
        details: validationResult.error.errors,
      });
    }

    const { name, email, password, isBlocked } = validationResult.data;

    // Проверяем что пользователь существует
    const user = await userRepository.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: t('admin.errors.user_not_found') });
    }

    // Обновляем пользователя
    const updateData: Partial<InsertUser> = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (isBlocked !== undefined) updateData.isBlocked = isBlocked;
    
    // Хешируем пароль, если он указан
    if (password !== undefined) {
      const saltRounds = 10;
      updateData.password = await bcrypt.hash(password, saltRounds);
    }

    const updatedUser = await userRepository.updateUser(userId, updateData);

    // Логируем действие
    const changes: any = {
      before: { name: user.name, email: user.email, isBlocked: user.isBlocked || false },
      after: { name: updatedUser.name, email: updatedUser.email, isBlocked: updatedUser.isBlocked || false },
    };
    
    // Добавляем информацию о смене пароля (без самого пароля)
    if (password !== undefined) {
      changes.passwordChanged = true;
    }
    
    await logAdminAction({
      adminId: req.admin?.id,
      action: AdminAuditAction.USER_UPDATE,
      entityType: AdminAuditEntityType.USER,
      entityId: userId.toString(),
      changes,
      req,
    });

    res.json({ success: true, message: 'User updated successfully', user: updatedUser });
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * POST /api/admin/users/:id/grant-credits
 * 
 * Начисляет кредиты пользователю
 * 
 * Body:
 * {
 *   amount: number - количество кредитов для начисления
 * }
 */
router.post('/:id/grant-credits', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      const t = getAdminT(req);
      return res.status(400).json({ error: t('admin.errors.validation_failed') });
    }

    // Валидация
    const grantSchema = z.object({
      amount: z.number().int().positive().max(10000),
    });

    const validationResult = grantSchema.safeParse(req.body);
    const t = getAdminT(req);
    if (!validationResult.success) {
      return res.status(400).json({
        error: t('admin.errors.validation_failed'),
        details: validationResult.error.errors,
      });
    }

    const { amount } = validationResult.data;

    // Проверяем что пользователь существует
    const user = await userRepository.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: t('admin.errors.user_not_found') });
    }

    // Начисляем кредиты
    const reason = `Admin granted ${amount} credits (Admin ID: ${req.admin?.id})`;
    await grantMessages(userId, amount, reason);

    // Небольшая задержка чтобы убедиться что транзакция завершилась
    await new Promise(resolve => setTimeout(resolve, 100));

    // Проверяем что кредиты действительно сохранились
    const { getCreditBalance } = await import('../services/credits.service');
    let balanceAfter;
    try {
      balanceAfter = await getCreditBalance(userId);

      if (!balanceAfter || typeof balanceAfter !== 'object') {
        balanceAfter = { messagesRemaining: 0, totalGranted: 0, totalUsed: 0 };
      }
    } catch (error) {
      balanceAfter = { messagesRemaining: 0, totalGranted: 0, totalUsed: 0 };
    }

    // Логируем действие
    await logAdminAction({
      adminId: req.admin?.id,
      action: AdminAuditAction.USER_GRANT_CREDITS,
      entityType: AdminAuditEntityType.USER,
      entityId: userId.toString(),
      changes: {
        amount,
        reason: 'Admin granted credits',
      },
      req,
    });

    res.json({ 
      success: true, 
      message: `Granted ${amount} credits to user`,
      balance: balanceAfter // Добавляем баланс в ответ для отладки
    });
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * POST /api/admin/users/:id/block
 * 
 * Блокирует пользователя
 * 
 * Для джуна: В текущей схеме БД нет поля для блокировки.
 * Это заглушка для будущей реализации. Можно добавить поле
 * isBlocked в таблицу users или создать отдельную таблицу.
 */
router.post('/:id/block', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      const t = getAdminT(req);
      return res.status(400).json({ error: t('admin.errors.validation_failed') });
    }

    const user = await userRepository.getUserById(userId);
    if (!user) {
      const t = getAdminT(req);
      return res.status(404).json({ error: t('admin.errors.user_not_found') });
    }

    // Обновляем пользователя - блокируем
    const updatedUser = await userRepository.updateUser(userId, { isBlocked: true });

    // Логируем действие
    await logAdminAction({
      adminId: req.admin?.id,
      action: AdminAuditAction.USER_BLOCK,
      entityType: AdminAuditEntityType.USER,
      entityId: userId.toString(),
      changes: {
        before: { isBlocked: user.isBlocked || false },
        after: { isBlocked: true },
        reason: 'User blocked by admin',
      },
      req,
    });

    res.json({ success: true, message: 'User blocked successfully', user: updatedUser });
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * POST /api/admin/users/:id/unblock
 * 
 * Разблокирует пользователя
 */
router.post('/:id/unblock', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      const t = getAdminT(req);
      return res.status(400).json({ error: t('admin.errors.validation_failed') });
    }

    const user = await userRepository.getUserById(userId);
    if (!user) {
      const t = getAdminT(req);
      return res.status(404).json({ error: t('admin.errors.user_not_found') });
    }

    // Обновляем пользователя - разблокируем
    const updatedUser = await userRepository.updateUser(userId, { isBlocked: false });

    // Логируем действие
    await logAdminAction({
      adminId: req.admin?.id,
      action: AdminAuditAction.USER_UNBLOCK,
      entityType: AdminAuditEntityType.USER,
      entityId: userId.toString(),
      changes: {
        before: { isBlocked: user.isBlocked || false },
        after: { isBlocked: false },
        reason: 'User unblocked by admin',
      },
      req,
    });

    res.json({ success: true, message: 'User unblocked successfully', user: updatedUser });
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * PATCH /api/users/:id/plan
 *
 * Изменяет план (tier) пользователя.
 *
 * Для джуна: Админ может менять тарифный план пользователя.
 * Допустимые значения: free, basic, pro, mega, myself.
 * Старый и новый план логируются в audit log.
 *
 * Body: { plan: string }
 * Response: { success: true, oldPlan: string, newPlan: string }
 */
router.patch('/:id/plan', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const planSchema = z.object({
      plan: z.enum(['free', 'basic', 'pro', 'mega', 'myself']),
    });

    const validationResult = planSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid plan',
        details: validationResult.error.errors,
      });
    }

    const { plan } = validationResult.data;

    // Получаем текущий план
    const { db } = await import('../db');
    const { sql } = await import('drizzle-orm');

    const currentResult = await db.execute(
      sql`SELECT tier FROM users WHERE id = ${userId}`
    );
    if (!currentResult.rows?.length) {
      return res.status(404).json({ error: 'User not found' });
    }

    const oldPlan = String(currentResult.rows[0].tier);

    // Обновляем план
    await db.execute(
      sql`UPDATE users SET tier = ${plan} WHERE id = ${userId}`
    );

    // Логируем
    await logAdminAction({
      adminId: req.admin?.id,
      action: AdminAuditAction.USER_UPDATE,
      entityType: AdminAuditEntityType.USER,
      entityId: userId.toString(),
      changes: { oldPlan, newPlan: plan },
      req,
    });

    res.json({ success: true, oldPlan, newPlan: plan });
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * POST /api/users/:id/send-telegram
 *
 * Отправляет Telegram-сообщение пользователю.
 *
 * Для джуна: Отправляет сообщение через прод-сервер (admin-bridge).
 * Работает только если у пользователя есть telegram_id и
 * настроены PROD_SERVER_URL и PROD_API_SECRET.
 *
 * Body: { message: string }
 * Response: { success: true } или ошибка
 */
router.post('/:id/send-telegram', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    // Валидация тела запроса
    const messageSchema = z.object({
      message: z.string().min(1, 'Message is required').max(4096, 'Message too long'),
    });

    const validationResult = messageSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validationResult.error.errors,
      });
    }

    const { message } = validationResult.data;

    // Проверяем настройки прод-сервера
    const prodServerUrl = process.env.PROD_SERVER_URL;
    const prodApiSecret = process.env.PROD_API_SECRET;
    if (!prodServerUrl || !prodApiSecret) {
      return res.status(503).json({
        error: 'PROD_SERVER_URL и PROD_API_SECRET не настроены. Telegram-сообщения недоступны.',
      });
    }

    // Получаем пользователя для проверки
    const user = await userRepository.getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.telegramId) {
      return res.status(400).json({
        error: 'У пользователя нет привязанного Telegram аккаунта.',
      });
    }

    // Отправляем сообщение через прод-сервер
    const response = await fetch(`${prodServerUrl}/api/admin-bridge/send-message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-API-Secret': prodApiSecret,
      },
      body: JSON.stringify({ userId, message }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ error: data.error || 'Failed to send message' });
    }

    // Логируем действие
    await logAdminAction({
      adminId: req.admin?.id,
      action: 'user.send_telegram',
      entityType: AdminAuditEntityType.USER,
      entityId: userId.toString(),
      changes: { message: message.substring(0, 200) },
      req,
    });

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

/**
 * PATCH /api/users/:id/notes
 *
 * Сохраняет админские заметки о пользователе.
 *
 * Для джуна: Админ может писать заметки к пользователю (например,
 * "VIP-клиент, не блокировать"). Заметки хранятся в поле admin_notes таблицы users.
 *
 * Body: { notes: string }
 * Response: { success: true, notes: string }
 */
router.patch('/:id/notes', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      const t = getAdminT(req);
      return res.status(400).json({ error: t('admin.errors.validation_failed') });
    }

    // Валидация
    const notesSchema = z.object({
      notes: z.string().max(5000),
    });

    const validationResult = notesSchema.safeParse(req.body);
    if (!validationResult.success) {
      const t = getAdminT(req);
      return res.status(400).json({
        error: t('admin.errors.validation_failed'),
        details: validationResult.error.errors,
      });
    }

    const { notes } = validationResult.data;

    // Проверяем что пользователь существует
    const user = await userRepository.getUserById(userId);
    if (!user) {
      const t = getAdminT(req);
      return res.status(404).json({ error: t('admin.errors.user_not_found') });
    }

    // Обновляем заметки через raw SQL (колонка admin_notes)
    const { db } = await import('../db');
    const { sql } = await import('drizzle-orm');
    await db.execute(sql`UPDATE users SET admin_notes = ${notes} WHERE id = ${userId}`);

    // Логируем действие
    await logAdminAction({
      adminId: req.admin?.id,
      action: AdminAuditAction.USER_NOTES_UPDATE,
      entityType: AdminAuditEntityType.USER,
      entityId: userId.toString(),
      changes: { notes },
      req,
    });

    res.json({ success: true, notes });
  } catch (error) {
    res.status(500).json({ error: getErrorMessage(error) });
  }
});

export default router;

