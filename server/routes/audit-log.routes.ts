/**
 * Admin Audit Log Routes
 *
 * API endpoints for admins to view audit logs
 */

import { Router, Request, Response } from "express";
import { requireAdmin, AdminRequest } from "../middleware/admin-auth.middleware";
import { getRecentAuditLogs, getUserAuditLogs } from "../services/audit-log.service";
import { getAdminT } from "../lib/admin-i18n";
import { z } from "zod";
import { BadRequestError } from "../lib/errors";

const router = Router();

/**
 * GET /api/audit-logs/export
 *
 * Экспорт аудит-лога в CSV.
 *
 * Для джуна: Формирует CSV-файл с последними 1000 записями аудит-лога.
 * Файл скачивается браузером.
 *
 * Response: CSV-файл
 */
router.get("/export", requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const { db } = await import('../db');
    const { sql } = await import('drizzle-orm');

    const result = await db.execute(sql`
      SELECT id, admin_id, action, entity_type, entity_id, ip_address, created_at
      FROM admin_audit_log
      ORDER BY created_at DESC
      LIMIT 1000
    `);

    const rows = result.rows || [];
    const today = new Date().toISOString().slice(0, 10);

    const header = 'id,admin_id,action,entity_type,entity_id,ip_address,created_at';
    const csvRows = rows.map((row: any) => {
      const escape = (v: any) => {
        if (v === null || v === undefined) return '';
        const s = String(v);
        if (s.includes(',') || s.includes('"') || s.includes('\n')) {
          return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
      };
      return [row.id, row.admin_id, row.action, row.entity_type, row.entity_id, row.ip_address, row.created_at]
        .map(escape)
        .join(',');
    });

    const csv = [header, ...csvRows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="audit-log-${today}.csv"`);
    res.send(csv);
  } catch (error: unknown) {
    res.status(500).json({ error: 'Failed to export audit log' });
  }
});

/**
 * GET /api/admin/audit-logs
 * Get all audit logs (admin only)
 * Query params: limit, offset, userId, action, entityType, fromDate, toDate
 */
router.get("/", requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const { limit, offset, userId, action, entityType, fromDate, toDate } = req.query;

    // If userId is provided, get logs for that user
    if (userId) {
      const validated = z.object({
        userId: z.string().regex(/^\d+$/),
        limit: z.string().regex(/^\d+$/).optional(),
        offset: z.string().regex(/^\d+$/).optional(),
        fromDate: z.string().datetime().optional(),
        toDate: z.string().datetime().optional(),
        action: z.string().optional(),
        entityType: z.string().optional(),
      }).safeParse({
        userId,
        limit,
        offset,
        fromDate,
        toDate,
        action,
        entityType,
      });

      if (!validated.success) {
        const t = getAdminT(req);
        throw new BadRequestError(t('admin.errors.invalid_query_parameters'), validated.error.errors);
      }

      const logs = await getUserAuditLogs({
        userId: parseInt(validated.data.userId),
        limit: validated.data.limit ? parseInt(validated.data.limit) : undefined,
        offset: validated.data.offset ? parseInt(validated.data.offset) : undefined,
        fromDate: validated.data.fromDate ? new Date(validated.data.fromDate) : undefined,
        toDate: validated.data.toDate ? new Date(validated.data.toDate) : undefined,
        action: validated.data.action,
        entityType: validated.data.entityType,
      });

      return res.json(logs);
    }

    // Otherwise, get recent logs for all users
    const validated = z.object({
      limit: z.string().regex(/^\d+$/).optional(),
      offset: z.string().regex(/^\d+$/).optional(),
    }).safeParse({ limit, offset });

    if (!validated.success) {
      const t = getAdminT(req);
      throw new BadRequestError(t('admin.errors.invalid_query_parameters'), validated.error.errors);
    }

    const logs = await getRecentAuditLogs({
      limit: validated.data.limit ? parseInt(validated.data.limit) : undefined,
      offset: validated.data.offset ? parseInt(validated.data.offset) : undefined,
    });

    res.json(logs);
  } catch (error: unknown) {
    if (error instanceof BadRequestError) {
      return res.status(400).json({ error: error.message, details: error.details });
    }
    throw error;
  }
});

export default router;

