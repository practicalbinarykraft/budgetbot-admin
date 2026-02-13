import { db } from "../db";
import { userCredits, creditTransactions, aiUsageLog } from "../../shared/schema";
import { eq, sql } from "drizzle-orm";

/**
 * AI Credits Service
 * Manages free message quota (50 messages per user)
 */

const FREE_MESSAGES_INITIAL = 50;

export interface CreditBalance {
  messagesRemaining: number;
  totalGranted: number;
  totalUsed: number;
}

export interface UsageLogEntry {
  model: string;
  inputTokens: number;
  outputTokens: number;
  messageCount?: number;
}

/**
 * Grant initial 50 free messages to new user
 * Called during registration
 */
export async function grantWelcomeBonus(userId: number): Promise<void> {
  // Check if user already has credits
  const existing = await db
    .select()
    .from(userCredits)
    .where(eq(userCredits.userId, userId))
    .limit(1);

  if (existing.length > 0) {
    return;
  }

  // Create credits record
  await db.insert(userCredits).values({
    userId,
    messagesRemaining: FREE_MESSAGES_INITIAL,
    totalGranted: FREE_MESSAGES_INITIAL,
    totalUsed: 0
  });

  // Log transaction
  await db.insert(creditTransactions).values({
    userId,
    type: "welcome_bonus",
    messagesChange: FREE_MESSAGES_INITIAL,
    balanceBefore: 0,
    balanceAfter: FREE_MESSAGES_INITIAL,
    description: "Welcome bonus - 50 free AI messages",
    metadata: { source: "registration", autoGranted: true }
  });
}

/**
 * Get user's credit balance
 */
export async function getCreditBalance(userId: number): Promise<CreditBalance> {
  try {
    const credits = await db
      .select()
      .from(userCredits)
      .where(eq(userCredits.userId, userId))
      .limit(1);

    if (credits.length === 0) {
      // Auto-grant welcome bonus if user doesn't have credits yet
      await grantWelcomeBonus(userId);

      // Перезапрашиваем данные из БД после создания записи
      const [newCredits] = await db
        .select()
        .from(userCredits)
        .where(eq(userCredits.userId, userId))
        .limit(1);

      if (newCredits) {
        return {
          messagesRemaining: newCredits.messagesRemaining,
          totalGranted: newCredits.totalGranted,
          totalUsed: newCredits.totalUsed
        };
      }

      // Fallback если что-то пошло не так
      return {
        messagesRemaining: FREE_MESSAGES_INITIAL,
        totalGranted: FREE_MESSAGES_INITIAL,
        totalUsed: 0
      };
    }

    const record = credits[0];
    return {
      messagesRemaining: record.messagesRemaining,
      totalGranted: record.totalGranted,
      totalUsed: record.totalUsed
    };
  } catch (error) {
    throw error;
  }
}

/**
 * Check if user has enough messages remaining
 * Throws error if insufficient credits
 */
export async function checkCreditsAvailable(userId: number): Promise<void> {
  const balance = await getCreditBalance(userId);

  if (balance.messagesRemaining <= 0) {
    throw new Error(
      "You've used all your free messages. " +
      "Upgrade to continue using AI chat!"
    );
  }
}

/**
 * Deduct one message from user's balance
 * Called after successful AI request
 */
export async function deductMessage(
  userId: number,
  usage: UsageLogEntry
): Promise<CreditBalance> {
  const messageCount = usage.messageCount || 1;

  // Get current balance
  const balance = await getCreditBalance(userId);

  if (balance.messagesRemaining < messageCount) {
    throw new Error("Insufficient messages remaining");
  }

  const balanceBefore = balance.messagesRemaining;
  const balanceAfter = balanceBefore - messageCount;

  // Update credits in a transaction
  await db.transaction(async (tx) => {
    // Deduct messages
    await tx
      .update(userCredits)
      .set({
        messagesRemaining: balanceAfter,
        totalUsed: balance.totalUsed + messageCount,
        updatedAt: sql`NOW()`
      })
      .where(eq(userCredits.userId, userId));

    // Log the usage
    await tx.insert(aiUsageLog).values({
      userId,
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      messageCount,
      wasFree: true
    });

    // Record transaction
    await tx.insert(creditTransactions).values({
      userId,
      type: "usage",
      messagesChange: -messageCount,
      balanceBefore,
      balanceAfter,
      description: `AI chat message (${usage.model})`,
      metadata: {
        model: usage.model,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens
      }
    });
  });

  return {
    messagesRemaining: balanceAfter,
    totalGranted: balance.totalGranted,
    totalUsed: balance.totalUsed + messageCount
  };
}

/**
 * Admin: Grant additional messages to user
 */
export async function grantMessages(
  userId: number,
  amount: number,
  reason: string = "Admin grant"
): Promise<void> {
  await db.transaction(async (tx) => {
    // Получаем текущий баланс внутри транзакции (с блокировкой для предотвращения race conditions)
    const [existing] = await tx
      .select()
      .from(userCredits)
      .where(eq(userCredits.userId, userId))
      .for('update') // Блокируем строку для обновления
      .limit(1);

    let balanceBefore: number;
    let balanceAfter: number;
    let newTotalGranted: number;
    let currentTotalUsed: number;

    if (existing) {
      // Запись существует - обновляем
      balanceBefore = existing.messagesRemaining;
      balanceAfter = balanceBefore + amount;
      newTotalGranted = existing.totalGranted + amount;
      currentTotalUsed = existing.totalUsed;

      const [updated] = await tx
        .update(userCredits)
        .set({
          messagesRemaining: balanceAfter,
          totalGranted: newTotalGranted,
          updatedAt: sql`NOW()`
        })
        .where(eq(userCredits.userId, userId))
        .returning();
      
      if (!updated) {
        throw new Error(`Failed to update credits for user ${userId}`);
      }
    } else {
      // Записи нет - создаем новую
      // Если пользователь новый, даем welcome bonus + admin grant
      balanceBefore = 0;
      balanceAfter = FREE_MESSAGES_INITIAL + amount;
      newTotalGranted = FREE_MESSAGES_INITIAL + amount;
      currentTotalUsed = 0;

      const [created] = await tx.insert(userCredits).values({
        userId,
        messagesRemaining: balanceAfter,
        totalGranted: newTotalGranted,
        totalUsed: currentTotalUsed,
        updatedAt: sql`NOW()`
      }).returning();
      
      if (!created) {
        throw new Error(`Failed to create credits record for user ${userId}`);
      }
    }

    // Логируем транзакцию
    await tx.insert(creditTransactions).values({
      userId,
      type: "admin_grant",
      messagesChange: amount,
      balanceBefore,
      balanceAfter,
      description: reason,
      metadata: { source: "admin" }
    });
  });

}
