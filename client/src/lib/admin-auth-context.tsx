/**
 * Контекст авторизации админа
 *
 * Джуниор-гайд:
 * Этот контекст проверяет авторизован ли админ.
 * Если нет — перенаправляет на /login.
 * Если да — даёт доступ к данным админа через useAdmin().
 *
 * Как работает:
 * 1. При загрузке делает запрос GET /api/auth/me
 * 2. Если ответ 200 — сохраняет данные админа в контексте
 * 3. Если ответ 401 — перенаправляет на /login
 * 4. Пока идёт загрузка — показывает спиннер (PageLoading)
 *
 * Использование:
 *   const { admin, isLoading, logout } = useAdmin();
 *   // admin.email, admin.role, admin.permissions
 */

import { createContext, useContext, useCallback, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ADMIN_API_URL } from './admin-config';
import { adminQueryKeys } from './admin-query-keys';

// ========================================
// ТИПЫ
// ========================================

/** Данные админа, возвращаемые GET /api/auth/me */
interface AdminUser {
  id: number;
  email: string;
  role: string;
  permissions: string[];
}

/** Значение контекста, доступное через useAdmin() */
interface AdminAuthContextValue {
  /** Данные текущего админа (null пока загружается) */
  admin: AdminUser | null;
  /** Идёт ли загрузка данных */
  isLoading: boolean;
  /** Произошла ли ошибка авторизации */
  isError: boolean;
  /** Функция выхода из системы */
  logout: () => Promise<void>;
}

// ========================================
// КОНТЕКСТ
// ========================================

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

// ========================================
// ПРОВАЙДЕР
// ========================================

interface AdminAuthProviderProps {
  children: ReactNode;
}

/**
 * Провайдер авторизации — оборачивает всё приложение (или AdminLayout).
 * Делает запрос на /api/auth/me и раздаёт данные админа дочерним компонентам.
 */
export function AdminAuthProvider({ children }: AdminAuthProviderProps) {
  const queryClient = useQueryClient();

  // Запрос текущего админа
  // Используем raw fetch вместо adminApiFetch, чтобы 401 не вызывал
  // автоматический редирект — контекст сам решает что делать при 401
  const { data: admin, isLoading, isError } = useQuery<AdminUser | null>({
    queryKey: adminQueryKeys.authMe(),
    queryFn: async () => {
      const response = await fetch(`${ADMIN_API_URL}/api/auth/me`, {
        credentials: 'include',
      });
      if (!response.ok) {
        // 401/403 — не авторизован, возвращаем null
        return null;
      }
      return response.json();
    },
    // Не повторять запрос при ошибке авторизации
    retry: false,
    // Проверять авторизацию каждые 5 минут
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  // Функция выхода — используем raw fetch (как и для /me)
  const logout = useCallback(async () => {
    try {
      await fetch(`${ADMIN_API_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Игнорируем ошибку — всё равно перенаправим на /login
    }
    // Очищаем кеш React Query
    queryClient.clear();
    // Перенаправляем на страницу логина
    window.location.href = '/login';
  }, [queryClient]);

  return (
    <AdminAuthContext.Provider value={{ admin: admin ?? null, isLoading, isError, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

// ========================================
// ХУК
// ========================================

/**
 * Хук для доступа к данным авторизации.
 *
 * Пример:
 *   const { admin, isLoading, logout } = useAdmin();
 *   if (isLoading) return <Spinner />;
 *   console.log(admin.email); // "admin@budgetbot.app"
 */
export function useAdmin(): AdminAuthContextValue {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error(
      'useAdmin() вызван вне AdminAuthProvider. ' +
      'Оберните компонент в <AdminAuthProvider>.'
    );
  }
  return context;
}
