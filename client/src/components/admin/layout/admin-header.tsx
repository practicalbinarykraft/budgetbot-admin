/**
 * Admin Header Component
 *
 * Верхняя панель админки с email текущего админа и кнопкой выхода.
 * Данные админа берутся из AdminAuthContext через хук useAdmin().
 *
 * Junior-Friendly: Простой header, понятные действия.
 */

import { LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/context";
import { useAdmin } from "@/lib/admin-auth-context";

export function AdminHeader() {
  const { t } = useTranslation();
  const { admin, logout } = useAdmin();

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6">
      {/* Left side */}
      <div className="flex items-center gap-4">
        <h2 className="text-lg font-semibold text-gray-900">
          {t('admin.layout.title')}
        </h2>
      </div>

      {/* Right side — email админа и кнопка выхода */}
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-2 text-sm text-gray-700">
          <User className="h-4 w-4" />
          <span>{admin?.email ?? '...'}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={logout}
          className="flex items-center gap-2"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">{t('admin.layout.logout')}</span>
        </Button>
      </div>
    </header>
  );
}
