/**
 * Admin API Client
 *
 * Клиент для взаимодействия с API админ-панели.
 * Все методы используют adminApiFetch — обёртку над fetch
 * с автоматической подстановкой base URL и credentials.
 */

import { adminApiFetch } from './admin-error-handler';

// Re-export типа MockUser для компонентов, которые его используют
export type { MockUser } from './admin/mock-data/users.mock';

// ========================================
// METRICS API
// ========================================

export const adminApi = {
  /**
   * Получить основные метрики дашборда (MRR, Users, LTV, CAC)
   */
  async getHeroMetrics() {
    const response = await adminApiFetch('/api/metrics/hero');
    return response.json();
  },

  /**
   * Получить метрики дохода (MRR breakdown, churn, NRR)
   */
  async getRevenueMetrics() {
    const response = await adminApiFetch('/api/metrics/revenue');
    return response.json();
  },

  /**
   * Получить метрики роста (рост пользователей, активация, retention)
   */
  async getGrowthMetrics() {
    const response = await adminApiFetch('/api/metrics/growth');
    return response.json();
  },

  /**
   * Получить данные когортного retention для heatmap
   */
  async getCohortRetention() {
    const response = await adminApiFetch('/api/metrics/cohort-retention');
    return response.json();
  },

  // ========================================
  // USERS API
  // ========================================

  /**
   * Получить список пользователей с пагинацией и фильтрами
   */
  async getUsers(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    plan?: string;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.set('page', String(params.page));
    if (params.limit) queryParams.set('limit', String(params.limit));
    if (params.search) queryParams.set('search', params.search);
    if (params.status) queryParams.set('status', params.status);
    if (params.plan) queryParams.set('plan', params.plan);

    const response = await adminApiFetch(`/api/users?${queryParams}`);
    return response.json();
  },

  /**
   * Получить пользователя по ID
   */
  async getUserById(id: number) {
    const response = await adminApiFetch(`/api/users/${id}`);
    return response.json();
  },

  /**
   * Получить детали пользователя (алиас для getUserById)
   */
  async getUserDetail(id: string | number) {
    return this.getUserById(typeof id === 'string' ? parseInt(id, 10) : id);
  },

  /**
   * Получить транзакции пользователя
   */
  async getUserTransactions(userId: number, params: {
    page?: number;
    limit?: number;
    type?: string;
    all?: boolean;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.set('page', String(params.page));
    if (params.limit) queryParams.set('limit', String(params.limit));

    const response = await adminApiFetch(`/api/users/${userId}/transactions?${queryParams}`);
    return response.json();
  },

  /**
   * Изменить план (tier) пользователя
   */
  async updateUserPlan(userId: number, plan: string) {
    const response = await adminApiFetch(`/api/users/${userId}/plan`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
    });
    return response.json();
  },

  /**
   * Отправить Telegram-сообщение пользователю
   */
  async sendTelegramMessage(userId: number, message: string) {
    const response = await adminApiFetch(`/api/users/${userId}/send-telegram`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    return response.json();
  },

  /**
   * Сохранить заметки админа о пользователе
   */
  async saveUserNotes(userId: number, notes: string) {
    const response = await adminApiFetch(`/api/users/${userId}/notes`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes }),
    });
    return response.json();
  },

  /**
   * Получить таймлайн событий пользователя
   */
  async getUserTimeline(userId: number, limit: number = 50) {
    const response = await adminApiFetch(`/api/users/${userId}/timeline?limit=${limit}`);
    return response.json();
  },

  // ========================================
  // SYSTEM API
  // ========================================

  /**
   * Получить состояние системы
   */
  async getSystemHealth() {
    const response = await adminApiFetch('/api/system/health');
    return response.json();
  },

  // ========================================
  // ANALYTICS API
  // ========================================

  /**
   * Получить данные воронки конверсии
   */
  async getFunnelAnalysis() {
    const response = await adminApiFetch('/api/analytics/funnel');
    return response.json();
  },

  /**
   * Получить данные adoption фич
   */
  async getFeatureAdoption() {
    const response = await adminApiFetch('/api/analytics/feature-adoption');
    return response.json();
  },

  /**
   * Получить сегменты пользователей
   */
  async getUserSegments() {
    const response = await adminApiFetch('/api/analytics/user-segments');
    return response.json();
  },

  // ========================================
  // AUDIT LOG API
  // ========================================

  /**
   * Получить журнал аудита
   */
  async getAuditLogs(params: {
    limit?: number;
    offset?: number;
    userId?: number;
    action?: string;
    entityType?: string;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (params.limit) queryParams.set('limit', String(params.limit));
    if (params.offset) queryParams.set('offset', String(params.offset));
    if (params.userId) queryParams.set('userId', String(params.userId));
    if (params.action) queryParams.set('action', params.action);
    if (params.entityType) queryParams.set('entityType', params.entityType);

    const response = await adminApiFetch(`/api/audit-logs?${queryParams.toString()}`);
    return response.json();
  },

  // ========================================
  // BROADCASTS API
  // ========================================

  /**
   * Получить шаблоны рассылок
   */
  async getBroadcastTemplates() {
    const response = await adminApiFetch('/api/broadcasts/templates');
    return response.json();
  },

  /**
   * Получить историю рассылок
   */
  async getBroadcasts(params: {
    page?: number;
    limit?: number;
    status?: string;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.set('page', String(params.page));
    if (params.limit) queryParams.set('limit', String(params.limit));
    if (params.status) queryParams.set('status', params.status);

    const response = await adminApiFetch(`/api/broadcasts?${queryParams.toString()}`);
    return response.json();
  },

  /**
   * Отправить рассылку
   */
  async sendBroadcast(broadcast: {
    title: string;
    message: string;
    targetSegment?: string;
    targetUserIds?: number[];
    scheduledAt?: Date;
  }) {
    const createResponse = await adminApiFetch('/api/broadcasts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: broadcast.title,
        message: broadcast.message,
        targetSegment: broadcast.targetSegment,
        targetUserIds: broadcast.targetUserIds,
        scheduledAt: broadcast.scheduledAt?.toISOString(),
      }),
    });
    const created = await createResponse.json();

    const sendResponse = await adminApiFetch(`/api/broadcasts/${created.id}/send`, {
      method: 'POST',
    });
    return sendResponse.json();
  },

  // ========================================
  // SUPPORT API
  // ========================================

  /**
   * Получить список чатов поддержки
   */
  async getSupportChats(params: {
    page?: number;
    limit?: number;
    status?: string;
    priority?: string;
    unreadOnly?: boolean;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.set('page', String(params.page));
    if (params.limit) queryParams.set('limit', String(params.limit));
    if (params.status) queryParams.set('status', params.status);
    if (params.priority) queryParams.set('priority', params.priority);
    if (params.unreadOnly) queryParams.set('unreadOnly', 'true');

    const response = await adminApiFetch(`/api/support/chats?${queryParams.toString()}`);
    return response.json();
  },

  /**
   * Получить сообщения чата
   */
  async getChatMessages(chatId: number, limit: number = 100) {
    const response = await adminApiFetch(`/api/support/chats/${chatId}/messages?limit=${limit}`);
    return response.json();
  },

  /**
   * Отправить сообщение в чат поддержки
   */
  async sendSupportMessage(chatId: number, message: string) {
    const response = await adminApiFetch(`/api/support/chats/${chatId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    return response.json();
  },

  /**
   * Обновить статус чата поддержки
   */
  async updateSupportChat(chatId: number, status: 'open' | 'closed' | 'pending' | 'resolved') {
    const response = await adminApiFetch(`/api/support/chats/${chatId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    return response.json();
  },

  /**
   * Пометить сообщения чата как прочитанные
   */
  async markChatAsRead(chatId: number) {
    const response = await adminApiFetch(`/api/support/chats/${chatId}/read`, {
      method: 'POST',
    });
    return response.json();
  },

  // ========================================
  // USER MANAGEMENT API
  // ========================================

  /**
   * Обновить данные пользователя
   */
  async updateUser(userId: number, data: {
    name?: string;
    email?: string;
    password?: string;
    isBlocked?: boolean;
  }) {
    const response = await adminApiFetch(`/api/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return response.json();
  },

  /**
   * Заблокировать пользователя
   */
  async blockUser(userId: number) {
    const response = await adminApiFetch(`/api/users/${userId}/block`, {
      method: 'POST',
    });
    return response.json();
  },

  /**
   * Разблокировать пользователя
   */
  async unblockUser(userId: number) {
    const response = await adminApiFetch(`/api/users/${userId}/unblock`, {
      method: 'POST',
    });
    return response.json();
  },

  /**
   * Начислить кредиты пользователю
   */
  async grantCredits(userId: number, amount: number) {
    const response = await adminApiFetch(`/api/users/${userId}/grant-credits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount }),
    });
    return response.json();
  },
};
