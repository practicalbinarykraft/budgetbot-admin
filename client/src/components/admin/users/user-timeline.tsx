/**
 * User Timeline Component
 *
 * Показывает хронологию событий пользователя.
 * Данные загружаются из реального API: GET /api/users/:id/timeline
 *
 * Junior-Friendly: Простой список событий с иконками по типу.
 */

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  UserPlus,
  DollarSign,
  Wallet,
  Target,
  FolderPlus,
  Shield,
  Coins,
  AlertCircle,
} from "lucide-react";
import { useTranslation } from "@/i18n/context";
import { adminApi } from "@/lib/admin/api/admin-api";
import { adminQueryKeys } from "@/lib/admin/api/admin-query-keys";

interface UserTimelineProps {
  userId: number;
}

/** Событие из API */
interface TimelineEvent {
  id: number;
  type: string;
  action: string;
  description: string;
  date: string;
  metadata?: Record<string, any>;
}

/**
 * Иконка для каждого типа события.
 * Если тип неизвестен — показываем AlertCircle.
 */
function getEventIcon(type: string) {
  switch (type) {
    case 'signup':
      return <UserPlus className="h-4 w-4" />;
    case 'transaction':
      return <DollarSign className="h-4 w-4" />;
    case 'wallet':
      return <Wallet className="h-4 w-4" />;
    case 'budget':
      return <Target className="h-4 w-4" />;
    case 'category':
      return <FolderPlus className="h-4 w-4" />;
    case 'admin_action':
      return <Shield className="h-4 w-4" />;
    case 'credit':
      return <Coins className="h-4 w-4" />;
    default:
      return <AlertCircle className="h-4 w-4" />;
  }
}

/**
 * Цвет фона и текста для каждого типа события.
 */
function getEventColor(type: string): string {
  const colors: Record<string, string> = {
    signup: 'text-blue-600 bg-blue-50',
    transaction: 'text-purple-600 bg-purple-50',
    wallet: 'text-indigo-600 bg-indigo-50',
    budget: 'text-green-600 bg-green-50',
    category: 'text-teal-600 bg-teal-50',
    admin_action: 'text-red-600 bg-red-50',
    credit: 'text-yellow-600 bg-yellow-50',
  };
  return colors[type] || 'text-gray-600 bg-gray-50';
}

export function UserTimeline({ userId }: UserTimelineProps) {
  const { t } = useTranslation();

  // Загрузка таймлайна из реального API
  const { data, isLoading, isError } = useQuery({
    queryKey: adminQueryKeys.userTimeline(userId),
    queryFn: () => adminApi.getUserTimeline(userId),
  });

  // Состояние загрузки
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.user_timeline.title')}</CardTitle>
          <CardDescription>{t('admin.user_timeline.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="w-10 h-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Состояние ошибки
  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.user_timeline.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-red-500">Не удалось загрузить таймлайн</p>
        </CardContent>
      </Card>
    );
  }

  const events: TimelineEvent[] = data?.events || [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('admin.user_timeline.title')}</CardTitle>
        <CardDescription>{t('admin.user_timeline.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-sm text-gray-500">Нет событий</p>
        ) : (
          <div className="space-y-4">
            {events.map((event) => {
              const eventDate = new Date(event.date);
              return (
                <div key={`${event.type}-${event.id}`} className="flex gap-4">
                  {/* Иконка */}
                  <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${getEventColor(event.type)}`}>
                    {getEventIcon(event.type)}
                  </div>

                  {/* Контент */}
                  <div className="flex-1 pb-4 border-b border-gray-200 last:border-0">
                    <div className="flex items-center justify-between">
                      <div className="font-medium">{event.description}</div>
                      <div className="text-sm text-gray-500">
                        {eventDate.toLocaleDateString()} {eventDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    {/* Метаданные (сумма транзакции и т.д.) */}
                    {event.metadata?.amount && (
                      <div className="text-xs text-gray-400 mt-1">
                        Сумма: ${event.metadata.amount}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
