/**
 * Admin Users Service
 * 
 * Junior-Friendly Guide:
 * =====================
 * Этот сервис предоставляет функции для работы с пользователями в админ-панели.
 * Админы могут просматривать список пользователей, их детали, транзакции и т.д.
 * 
 * Использование:
 *   import { getUsersList, getUserDetails } from './admin-users.service';
 *   const users = await getUsersList({ page: 1, limit: 20 });
 */

import { db } from '../db';
import { users, transactions, wallets, categories, budgets } from '@shared/schema';
import { sql, eq, and, or, like, ilike, count, desc, asc } from 'drizzle-orm';
import { logError } from '../lib/logger';
import { getCreditBalance } from './credits.service';

/**
 * Параметры для получения списка пользователей
 */
export interface GetUsersListParams {
  page?: number;
  limit?: number;
  search?: string; // Поиск по имени или email
  sortBy?: 'created_at' | 'name' | 'email';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Результат получения списка пользователей
 */
export interface UsersListResult {
  users: Array<{
    id: number;
    email: string | null;
    name: string;
    telegramId: string | null;
    telegramUsername: string | null;
    createdAt: Date;
    lastActiveAt: Date | null;
    transactionsCount: number;
    walletsCount: number;
    totalIncome: number;
    totalExpenses: number;
  }>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Получает список пользователей с фильтрами и пагинацией
 * 
 * Для джуна: Этот метод делает сложный SQL-запрос с JOIN'ами,
 * чтобы получить пользователей вместе со статистикой (количество транзакций,
 * доходы, расходы). Все это в одном запросе для производительности.
 */
export async function getUsersList(params: GetUsersListParams = {}): Promise<UsersListResult> {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      sortBy = 'created_at',
      sortOrder = 'desc',
    } = params;

    // Валидация параметров
    const pageNum = Math.max(1, page);
    const limitNum = Math.min(100, Math.max(1, limit)); // Максимум 100 на страницу
    const offset = (pageNum - 1) * limitNum;

    // Строим условия WHERE
    const conditions = [];

    // Поиск по имени или email
    if (search) {
      conditions.push(
        or(
          ilike(users.name, `%${search}%`),
          ilike(users.email, `%${search}%`),
          ilike(users.telegramUsername, `%${search}%`)
        )!
      );
    }

    // Подсчет общего количества (для пагинации)
    const countQuery = db
      .select({ count: count() })
      .from(users)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .$dynamic();

    const [countResult] = await countQuery;
    const total = countResult?.count || 0;
    const totalPages = Math.ceil(total / limitNum);

    // Основной запрос с JOIN'ами для статистики
    let query = db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        telegramId: users.telegramId,
        telegramUsername: users.telegramUsername,
        createdAt: users.createdAt,
        // Статистика через подзапросы
        transactionsCount: sql<number>`(
          SELECT COUNT(*)::int
          FROM ${transactions}
          WHERE ${transactions.userId} = ${users.id}
        )`,
        walletsCount: sql<number>`(
          SELECT COUNT(*)::int
          FROM ${wallets}
          WHERE ${wallets.userId} = ${users.id}
        )`,
        totalIncome: sql<number>`COALESCE((
          SELECT SUM(${transactions.amountUsd})::numeric
          FROM ${transactions}
          WHERE ${transactions.userId} = ${users.id}
          AND ${transactions.type} = 'income'
        ), 0)`,
        totalExpenses: sql<number>`COALESCE((
          SELECT SUM(${transactions.amountUsd})::numeric
          FROM ${transactions}
          WHERE ${transactions.userId} = ${users.id}
          AND ${transactions.type} = 'expense'
        ), 0)`,
        lastActiveAt: sql<Date | null>`(
          SELECT MAX(${transactions.date})
          FROM ${transactions}
          WHERE ${transactions.userId} = ${users.id}
        )`,
      })
      .from(users)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .$dynamic();

    // Сортировка
    const sortColumn = {
      created_at: users.createdAt,
      name: users.name,
      email: users.email,
    }[sortBy] || users.createdAt;

    if (sortOrder === 'asc') {
      query = query.orderBy(asc(sortColumn));
    } else {
      query = query.orderBy(desc(sortColumn));
    }

    // Пагинация
    query = query.limit(limitNum).offset(offset);

    const usersList = await query;

    return {
      users: usersList.map(user => ({
        id: user.id,
        email: user.email,
        name: user.name,
        telegramId: user.telegramId,
        telegramUsername: user.telegramUsername,
        createdAt: user.createdAt,
        lastActiveAt: user.lastActiveAt,
        transactionsCount: user.transactionsCount,
        walletsCount: user.walletsCount,
        totalIncome: parseFloat(user.totalIncome.toString()),
        totalExpenses: parseFloat(user.totalExpenses.toString()),
      })),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages,
    };
  } catch (error) {
    logError('Failed to get users list', error as Error, params);
    throw error;
  }
}

/**
 * Детальная информация о пользователе
 */
export interface UserDetails {
  id: number;
  email: string | null;
  name: string;
  telegramId: string | null;
  telegramUsername: string | null;
  telegramFirstName: string | null;
  telegramPhotoUrl: string | null;
  createdAt: Date;
  stats: {
    transactionsCount: number;
    walletsCount: number;
    categoriesCount: number;
    budgetsCount: number;
    totalIncome: number;
    totalExpenses: number;
    balance: number;
    lastActiveAt: Date | null;
  };
  credits: {
    totalGranted: number;
    totalUsed: number;
    messagesRemaining: number;
  };
}

/**
 * Получает детальную информацию о пользователе
 */
export async function getUserDetails(userId: number): Promise<UserDetails | null> {
  try {
    // Получаем основную информацию о пользователе
    // Явно указываем поля, чтобы избежать ошибок с отсутствующими столбцами
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        telegramId: users.telegramId,
        telegramUsername: users.telegramUsername,
        telegramFirstName: users.telegramFirstName,
        telegramPhotoUrl: users.telegramPhotoUrl,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return null;
    }

    // Получаем статистику
    const [transactionsCountResult] = await db
      .select({ count: count() })
      .from(transactions)
      .where(eq(transactions.userId, userId));

    const [walletsCountResult] = await db
      .select({ count: count() })
      .from(wallets)
      .where(eq(wallets.userId, userId));

    const [categoriesCountResult] = await db
      .select({ count: count() })
      .from(categories)
      .where(eq(categories.userId, userId));

    const [budgetsCountResult] = await db
      .select({ count: count() })
      .from(budgets)
      .where(eq(budgets.userId, userId));

    const [incomeResult] = await db
      .select({
        total: sql<number>`COALESCE(SUM(${transactions.amountUsd})::numeric, 0)`,
      })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.type, 'income')));

    const [expensesResult] = await db
      .select({
        total: sql<number>`COALESCE(SUM(${transactions.amountUsd})::numeric, 0)`,
      })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.type, 'expense')));

    const [lastActiveResult] = await db
      .select({
        lastActive: sql<Date | null>`MAX(${transactions.date})`,
      })
      .from(transactions)
      .where(eq(transactions.userId, userId));

    // Получаем информацию о кредитах с обработкой ошибок
    let creditsBalance: { totalGranted: number; totalUsed: number; messagesRemaining: number };
    try {
      const balanceResult = await getCreditBalance(userId);
      
      // Убеждаемся что результат валидный
      if (balanceResult && typeof balanceResult === 'object' && 'messagesRemaining' in balanceResult) {
        creditsBalance = {
          totalGranted: Number(balanceResult.totalGranted) || 0,
          totalUsed: Number(balanceResult.totalUsed) || 0,
          messagesRemaining: Number(balanceResult.messagesRemaining) || 0,
        };
      } else {
        creditsBalance = {
          totalGranted: 0,
          totalUsed: 0,
          messagesRemaining: 0,
        };
      }
    } catch (error) {
      // Если не удалось получить кредиты, используем значения по умолчанию
      creditsBalance = {
        totalGranted: 0,
        totalUsed: 0,
        messagesRemaining: 0,
      };
    }

    // Получаем admin_notes (колонка может не существовать в некоторых окружениях)
    let adminNotes = '';
    try {
      const notesResult = await db.execute(
        sql`SELECT admin_notes FROM users WHERE id = ${userId}`
      );
      if (notesResult.rows?.[0]?.admin_notes) {
        adminNotes = String(notesResult.rows[0].admin_notes);
      }
    } catch {
      // Колонка admin_notes может отсутствовать — пропускаем
    }

    const result = {
      id: user.id,
      email: user.email,
      name: user.name,
      telegramId: user.telegramId,
      telegramUsername: user.telegramUsername,
      telegramFirstName: user.telegramFirstName,
      telegramPhotoUrl: user.telegramPhotoUrl,
      createdAt: user.createdAt,
      adminNotes,
      stats: {
        transactionsCount: transactionsCountResult?.count || 0,
        walletsCount: walletsCountResult?.count || 0,
        categoriesCount: categoriesCountResult?.count || 0,
        budgetsCount: budgetsCountResult?.count || 0,
        totalIncome: parseFloat(incomeResult?.total?.toString() || '0'),
        totalExpenses: parseFloat(expensesResult?.total?.toString() || '0'),
        balance: parseFloat(incomeResult?.total?.toString() || '0') - parseFloat(expensesResult?.total?.toString() || '0'),
        lastActiveAt: lastActiveResult?.lastActive || null,
      },
      credits: {
        totalGranted: creditsBalance.totalGranted,
        totalUsed: creditsBalance.totalUsed,
        messagesRemaining: creditsBalance.messagesRemaining,
      },
    };
    return result;
  } catch (error) {
    logError('Failed to get user details', error as Error, { userId });
    throw error;
  }
}

/**
 * Получает транзакции пользователя с фильтрами
 */
export interface GetUserTransactionsParams {
  userId: number;
  page?: number;
  limit?: number;
  type?: 'income' | 'expense';
  sortBy?: 'date' | 'amount';
  sortOrder?: 'asc' | 'desc';
}

export interface UserTransactionsResult {
  transactions: Array<{
    id: number;
    date: string;
    type: string;
    amount: string;
    amountUsd: string;
    description: string;
    currency: string;
    category: string | null;
    createdAt: Date;
  }>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getUserTransactions(params: GetUserTransactionsParams): Promise<UserTransactionsResult> {
  try {
    const {
      userId,
      page = 1,
      limit = 50,
      type,
      sortBy = 'date',
      sortOrder = 'desc',
    } = params;

    const pageNum = Math.max(1, page);
    const limitNum = Math.min(100, Math.max(1, limit));
    const offset = (pageNum - 1) * limitNum;

    // Условия WHERE
    const conditions = [eq(transactions.userId, userId)];
    if (type) {
      conditions.push(eq(transactions.type, type));
    }

    // Подсчет общего количества
    const [countResult] = await db
      .select({ count: count() })
      .from(transactions)
      .where(and(...conditions));

    const total = countResult?.count || 0;
    const totalPages = Math.ceil(total / limitNum);

    // Основной запрос
    let query = db
      .select({
        id: transactions.id,
        date: transactions.date,
        type: transactions.type,
        amount: transactions.amount,
        amountUsd: transactions.amountUsd,
        description: transactions.description,
        currency: transactions.currency,
        category: transactions.category,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .where(and(...conditions))
      .$dynamic();

    // Сортировка
    const sortColumn = sortBy === 'amount' ? transactions.amountUsd : transactions.date;
    if (sortOrder === 'asc') {
      query = query.orderBy(asc(sortColumn));
    } else {
      query = query.orderBy(desc(sortColumn));
    }

    // Пагинация
    query = query.limit(limitNum).offset(offset);

    const transactionsList = await query;

    return {
      transactions: transactionsList.map(t => ({
        id: t.id,
        date: t.date,
        type: t.type,
        amount: t.amount,
        amountUsd: t.amountUsd,
        description: t.description,
        currency: t.currency || 'USD',
        category: t.category,
        createdAt: t.createdAt,
      })),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages,
    };
  } catch (error) {
    logError('Failed to get user transactions', error as Error, params);
    throw error;
  }
}

/**
 * Timeline событий пользователя
 *
 * Джуниор-гайд:
 * Собирает события из разных таблиц (users, transactions, wallets, categories,
 * budgets, admin_audit_log), объединяет в один массив и сортирует по дате.
 * Каждый тип события имеет свой type для иконки на фронтенде.
 */
export interface UserTimelineEvent {
  id: number;
  type: 'signup' | 'transaction' | 'wallet' | 'budget' | 'category' | 'admin_action' | 'credit';
  action: string;
  description: string;
  date: Date;
  metadata?: Record<string, any>;
}

export async function getUserTimeline(userId: number, limit: number = 50): Promise<UserTimelineEvent[]> {
  try {
    const events: UserTimelineEvent[] = [];

    // 1. Событие регистрации
    const [user] = await db
      .select({ createdAt: users.createdAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (user) {
      events.push({
        id: 0,
        type: 'signup',
        action: 'signup',
        description: 'Регистрация пользователя',
        date: user.createdAt,
      });
    }

    // 2. Последние транзакции
    const recentTransactions = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.date))
      .limit(limit);

    for (const t of recentTransactions) {
      events.push({
        id: t.id,
        type: 'transaction',
        action: 'transaction_created',
        description: `${t.type}: ${t.description || 'Без описания'}`,
        date: new Date(t.date),
        metadata: {
          amount: t.amountUsd,
          type: t.type,
          category: t.category,
        },
      });
    }

    // 3. Создание кошельков (если таблица существует)
    try {
      const userWallets = await db
        .select({ id: wallets.id, name: wallets.name, createdAt: wallets.createdAt })
        .from(wallets)
        .where(eq(wallets.userId, userId))
        .orderBy(desc(wallets.createdAt))
        .limit(10);

      for (const w of userWallets) {
        events.push({
          id: w.id,
          type: 'wallet',
          action: 'wallet_created',
          description: `Создан кошелёк: ${w.name}`,
          date: w.createdAt,
        });
      }
    } catch {
      // Таблица wallets может не существовать — пропускаем
    }

    // 4. Создание категорий (если таблица существует)
    try {
      const userCategories = await db
        .select({ id: categories.id, name: categories.name, createdAt: categories.createdAt })
        .from(categories)
        .where(eq(categories.userId, userId))
        .orderBy(desc(categories.createdAt))
        .limit(10);

      for (const c of userCategories) {
        events.push({
          id: c.id,
          type: 'category',
          action: 'category_created',
          description: `Создана категория: ${c.name}`,
          date: c.createdAt,
        });
      }
    } catch {
      // Таблица categories может не существовать — пропускаем
    }

    // 5. Создание бюджетов (если таблица существует)
    try {
      const userBudgets = await db
        .select({ id: budgets.id, createdAt: budgets.createdAt })
        .from(budgets)
        .where(eq(budgets.userId, userId))
        .orderBy(desc(budgets.createdAt))
        .limit(10);

      for (const b of userBudgets) {
        events.push({
          id: b.id,
          type: 'budget',
          action: 'budget_created',
          description: 'Создан бюджет',
          date: b.createdAt,
        });
      }
    } catch {
      // Таблица budgets может не существовать — пропускаем
    }

    // 6. Действия админов над этим пользователем (из audit log)
    try {
      const adminActions = await db.execute(sql`
        SELECT id, action, changes, created_at
        FROM admin_audit_log
        WHERE entity_type = 'user' AND entity_id = ${String(userId)}
        ORDER BY created_at DESC
        LIMIT 20
      `);

      for (const row of (adminActions.rows || [])) {
        events.push({
          id: Number(row.id),
          type: 'admin_action',
          action: String(row.action),
          description: `Действие админа: ${String(row.action)}`,
          date: new Date(String(row.created_at)),
          metadata: row.changes ? (typeof row.changes === 'string' ? JSON.parse(row.changes) : row.changes) : undefined,
        });
      }
    } catch {
      // Таблица admin_audit_log может не существовать — пропускаем
    }

    // 7. Кредитные операции
    try {
      const creditOps = await db.execute(sql`
        SELECT id, type, amount, description, created_at
        FROM credit_transactions
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT 20
      `);

      for (const row of (creditOps.rows || [])) {
        events.push({
          id: Number(row.id),
          type: 'credit',
          action: String(row.type),
          description: `Кредиты: ${row.description || row.type} (${row.amount})`,
          date: new Date(String(row.created_at)),
          metadata: { amount: row.amount, type: row.type },
        });
      }
    } catch {
      // Таблица credit_transactions может не существовать — пропускаем
    }

    // Сортируем по дате (новые сначала) и обрезаем до limit
    events.sort((a, b) => b.date.getTime() - a.date.getTime());

    return events.slice(0, limit);
  } catch (error) {
    logError('Failed to get user timeline', error as Error, { userId });
    throw error;
  }
}

