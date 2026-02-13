/**
 * Admin Layout Component
 *
 * Главный layout админ-панели с sidebar и header.
 * Оборачивает содержимое в AdminAuthProvider — если админ не авторизован,
 * перенаправляет на /login. Пока идёт проверка — показывает загрузку.
 *
 * Junior-Friendly: Простая структура, понятный flow авторизации.
 */

import { useEffect } from "react";
import { AdminSidebar } from "./admin-sidebar";
import { AdminHeader } from "./admin-header";
import { useToast } from "@/hooks/use-toast";
import { setAdminToastHandler } from "@/lib/admin/api/admin-query-client";
import { AdminAuthProvider, useAdmin } from "@/lib/admin-auth-context";
import { Loader2 } from "lucide-react";

interface AdminLayoutProps {
  children: React.ReactNode;
}

/**
 * Внутренний компонент, который проверяет авторизацию.
 * Если загрузка — показывает спиннер.
 * Если не авторизован — перенаправляет на /login.
 * Если авторизован — рендерит layout.
 */
function AdminLayoutInner({ children }: AdminLayoutProps) {
  const { toast } = useToast();
  const { admin, isLoading } = useAdmin();

  // Устанавливаем обработчик toast для глобальной обработки ошибок
  useEffect(() => {
    setAdminToastHandler((options) => {
      toast(options);
    });
  }, [toast]);

  // Пока проверяем авторизацию — показываем спиннер на весь экран
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
          <p className="text-sm text-gray-500">Проверка авторизации...</p>
        </div>
      </div>
    );
  }

  // Если не авторизован — перенаправляем на /login
  if (!admin) {
    window.location.href = '/login';
    return null;
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <AdminSidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <AdminHeader />

        {/* Page Content */}
        <main className="flex-1 overflow-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

/**
 * Основной компонент layout.
 * Оборачивает AdminLayoutInner в AdminAuthProvider.
 */
export function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <AdminAuthProvider>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </AdminAuthProvider>
  );
}
