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

function App() {
  return (
    <TooltipProvider delayDuration={300}>
      <AdminQueryClientProvider>
        <I18nProvider>
          <Suspense fallback={<PageLoading />}>
            <Switch>
              {/* Public routes */}
              <Route path="/login" component={AdminLoginPage} />
              
              {/* Protected admin routes */}
              <Route path="/dashboard" component={AdminDashboardPage} />
              <Route path="/users/:id" component={AdminUserDetailPage} />
              <Route path="/users" component={AdminUsersListPage} />
              <Route path="/analytics" component={AdminAnalyticsPage} />
              <Route path="/broadcasts" component={AdminBroadcastsPage} />
              <Route path="/support" component={AdminSupportPage} />
              <Route path="/system" component={AdminSystemMonitoringPage} />
              <Route path="/audit-log" component={AdminAuditLogPage} />
              
              {/* Default redirect */}
              <Route path="/" component={() => <Redirect to="/dashboard" />} />
              
              {/* 404 redirect */}
              <Route>
                <Redirect to="/dashboard" />
              </Route>
            </Switch>
          </Suspense>
          <Toaster />
        </I18nProvider>
      </AdminQueryClientProvider>
    </TooltipProvider>
  );
}

export default App;
