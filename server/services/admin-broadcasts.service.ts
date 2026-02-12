/**
 * Admin Broadcasts Service
 * 
 * Junior-Friendly Guide:
 * =====================
 * Этот сервис предоставляет функционал для создания и отправки рассылок пользователям.
 * Рассылки отправляются через Telegram бота.
 * 
 * Использование:
 *   import { createBroadcast, sendBroadcast, getBroadcastsList } from './admin-broadcasts.service';
 */

import { db } from '../db';
import { broadcasts, broadcastRecipients, broadcastTemplates, users } from '@shared/schema';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import { logError, logInfo } from '../lib/logger';
import type { InsertBroadcast, Broadcast, InsertBroadcastRecipient } from '@shared/schema';

const PROD_SERVER_URL = process.env.PROD_SERVER_URL;
const PROD_API_SECRET = process.env.PROD_API_SECRET;

/**
 * Broadcast Status
 * 
 * Для джуна: Статусы рассылки:
 * - draft: черновик, еще не отправлена
 * - scheduled: запланирована на определенное время
 * - sending: в процессе отправки
 * - completed: успешно отправлена всем
 * - cancelled: отменена
 */

/**
 * Получить список рассылок
 * 
 * Для джуна: Возвращает все рассылки с пагинацией и фильтрацией по статусу.
 */
export interface BroadcastsListParams {
  page?: number;
  limit?: number;
  status?: 'draft' | 'scheduled' | 'sending' | 'completed' | 'cancelled';
}

export interface BroadcastsListResult {
  broadcasts: Broadcast[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getBroadcastsList(
  params: BroadcastsListParams = {}
): Promise<BroadcastsListResult> {
  try {
    const page = params.page || 1;
    const limit = params.limit || 20;
    const offset = (page - 1) * limit;

    // Строим условие WHERE
    const conditions = [];
    if (params.status) {
      conditions.push(eq(broadcasts.status, params.status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Получаем рассылки
    const broadcastsList = await db
      .select()
      .from(broadcasts)
      .where(whereClause)
      .orderBy(desc(broadcasts.createdAt))
      .limit(limit)
      .offset(offset);

    // Получаем общее количество
    const [totalResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(broadcasts)
      .where(whereClause);

    const total = totalResult?.count || 0;
    const totalPages = Math.ceil(total / limit);

    return {
      broadcasts: broadcastsList,
      total,
      page,
      limit,
      totalPages,
    };
  } catch (error) {
    logError('Failed to get broadcasts list', error as Error);
    throw error;
  }
}

/**
 * Получить детали рассылки
 * 
 * Для джуна: Возвращает информацию о рассылке и статистику отправки.
 */
export interface BroadcastDetails extends Broadcast {
  recipients: {
    total: number;
    sent: number;
    failed: number;
    pending: number;
  };
}

export async function getBroadcastDetails(broadcastId: number): Promise<BroadcastDetails | null> {
  try {
    const [broadcast] = await db
      .select()
      .from(broadcasts)
      .where(eq(broadcasts.id, broadcastId))
      .limit(1);

    if (!broadcast) {
      return null;
    }

    // Получаем статистику получателей
    const recipients = await db
      .select({
        status: broadcastRecipients.status,
        count: sql<number>`count(*)`,
      })
      .from(broadcastRecipients)
      .where(eq(broadcastRecipients.broadcastId, broadcastId))
      .groupBy(broadcastRecipients.status);

    const stats = {
      total: 0,
      sent: 0,
      failed: 0,
      pending: 0,
    };

    recipients.forEach((r) => {
      const count = Number(r.count);
      stats.total += count;
      if (r.status === 'sent') stats.sent = count;
      else if (r.status === 'failed') stats.failed = count;
      else if (r.status === 'pending') stats.pending = count;
    });

    return {
      ...broadcast,
      recipients: stats,
    };
  } catch (error) {
    logError('Failed to get broadcast details', error as Error);
    throw error;
  }
}

/**
 * Создать новую рассылку
 * 
 * Для джуна: Создает рассылку в статусе 'draft'.
 * Для отправки нужно вызвать sendBroadcast().
 */
export async function createBroadcast(
  data: Omit<InsertBroadcast, 'status' | 'totalRecipients' | 'sentCount' | 'failedCount'>,
  adminId: number
): Promise<Broadcast> {
  try {
    const [broadcast] = await db
      .insert(broadcasts)
      .values({
        title: data.title,
        message: data.message,
        templateId: data.templateId || null,
        targetSegment: data.targetSegment || null,
        targetUserIds: data.targetUserIds || null,
        scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
        status: 'draft',
        createdBy: adminId,
        totalRecipients: 0,
        sentCount: 0,
        failedCount: 0,
      })
      .returning();

    logInfo('Broadcast created', { broadcastId: broadcast.id, adminId });
    return broadcast;
  } catch (error) {
    logError('Failed to create broadcast', error as Error);
    throw error;
  }
}

/**
 * Отправить рассылку
 *
 * Для джуна: Отправляет запрос на прод-сервер, который рассылает через Telegram бота.
 * Админка НЕ использует Telegram Bot API напрямую.
 */
export async function sendBroadcast(broadcastId: number): Promise<{
  success: boolean;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
}> {
  if (!PROD_SERVER_URL || !PROD_API_SECRET) {
    throw new Error('PROD_SERVER_URL and PROD_API_SECRET must be configured');
  }

  try {
    const response = await fetch(`${PROD_SERVER_URL}/api/admin-bridge/broadcasts/${broadcastId}/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-API-Secret': PROD_API_SECRET,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `Prod server returned ${response.status}`);
    }

    logInfo('Broadcast sent via prod server', {
      broadcastId,
      totalRecipients: data.totalRecipients,
      sentCount: data.sentCount,
      failedCount: data.failedCount,
    });

    return {
      success: data.success,
      totalRecipients: data.totalRecipients,
      sentCount: data.sentCount,
      failedCount: data.failedCount,
    };
  } catch (error) {
    logError('Failed to send broadcast via prod server', error as Error, { broadcastId });
    throw error;
  }
}

/**
 * Получить список шаблонов рассылок
 * 
 * Для джуна: Возвращает все сохраненные шаблоны для быстрого создания рассылок.
 */
export async function getBroadcastTemplates(): Promise<typeof broadcastTemplates.$inferSelect[]> {
  try {
    return await db.select().from(broadcastTemplates).orderBy(desc(broadcastTemplates.createdAt));
  } catch (error) {
    logError('Failed to get broadcast templates', error as Error);
    throw error;
  }
}

/**
 * Создать шаблон рассылки
 * 
 * Для джуна: Создает новый шаблон для повторного использования.
 */
export async function createBroadcastTemplate(
  data: Omit<typeof broadcastTemplates.$inferInsert, 'id' | 'createdAt' | 'updatedAt'>,
  adminId: number
): Promise<typeof broadcastTemplates.$inferSelect> {
  try {
    const [template] = await db
      .insert(broadcastTemplates)
      .values({
        ...data,
        createdBy: adminId,
      })
      .returning();

    logInfo('Broadcast template created', { templateId: template.id, adminId });
    return template;
  } catch (error) {
    logError('Failed to create broadcast template', error as Error);
    throw error;
  }
}

