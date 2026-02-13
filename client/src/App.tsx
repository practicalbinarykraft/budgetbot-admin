/**
 * Admin Panel App
 * 
 * Junior-Friendly Guide:
 * =====================
 * Главный файл React-приложения для админ-панели.
 * Настраивает роутинг и провайдеры для админ-панели.
 * 
 * Структура:
 * - /login - страница входа
 * - /dashboard - главная страница с метриками
 * - /users - список пользователей
 * - /users/:id - детали пользователя
 * - /analytics - аналитика
 * - /broadcasts - рассылки
 * - /support - поддержка
 * - /system - мониторинг системы
 * - /audit-log - логи аудита
 */

import React, { Suspense, lazy } from "react";
import { Switch, Route, Redirect } from "wouter";
import { AdminQueryClientProvider } from "@/components/admin/AdminQueryClientProvider";
import { PageLoading } from "@/components/loading-spinner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/i18n";
import { AdminAuthProvider, useAdmin } from "@/lib/admin-auth-context";
import { Loader2 } from "lucide-react";

// Lazy load pages
const AdminLoginPage = lazy(() => import("@/pages/auth/login"));
const AdminDashboardPage = lazy(() => import("@/pages/dashboard/index"));
const AdminUsersListPage = lazy(() => import("@/pages/users/list"));
const AdminUserDetailPage = lazy(() => import("@/pages/users/[id]"));
const AdminAnalyticsPage = lazy(() => import("@/pages/analytics/index"));
const AdminSystemMonitoringPage = lazy(() => import("@/pages/system/monitoring"));
const AdminAuditLogPage = lazy(() => import("@/pages/audit-log/index"));
const AdminBroadcastsPage = lazy(() => import("@/pages/broadcasts/index"));
const AdminSupportPage = lazy(() => import("@/pages/support/index"));

/**
 * Route guard — checks auth before rendering protected routes.
 * Shows spinner while auth is loading, redirects to /login if not authenticated.
 */
function ProtectedRoutes() {
  const { admin, isLoading } = useAdmin();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!admin) {
    return <Redirect to="/login" />;
  }

  return (
    <Switch>
      <Route path="/dashboard" component={AdminDashboardPage} />
      <Route path="/users/:id" component={AdminUserDetailPage} />
      <Route path="/users" component={AdminUsersListPage} />
      <Route path="/analytics" component={AdminAnalyticsPage} />
      <Route path="/broadcasts" component={AdminBroadcastsPage} />
      <Route path="/support" component={AdminSupportPage} />
      <Route path="/system" component={AdminSystemMonitoringPage} />
      <Route path="/audit-log" component={AdminAuditLogPage} />
      <Route path="/">
        <Redirect to="/dashboard" />
      </Route>
      <Route>
        <Redirect to="/dashboard" />
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <TooltipProvider delayDuration={300}>
      <AdminQueryClientProvider>
        <I18nProvider>
          <AdminAuthProvider>
            <Suspense fallback={<PageLoading />}>
              <Switch>
                {/* Public route */}
                <Route path="/login" component={AdminLoginPage} />

                {/* All other routes require auth */}
                <Route>
                  <ProtectedRoutes />
                </Route>
              </Switch>
            </Suspense>
            <Toaster />
          </AdminAuthProvider>
        </I18nProvider>
      </AdminQueryClientProvider>
    </TooltipProvider>
  );
}

export default App;
