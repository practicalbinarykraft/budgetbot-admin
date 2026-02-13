/**
 * Feature Adoption Chart Component
 *
 * Shows feature usage and adoption metrics
 * Junior-Friendly: Simple BarChart, clear metrics
 *
 * API возвращает: { features: [...], totalUsers: number }
 * Каждая feature: { feature, usersCount, adoptionRate, totalUsage, avgUsagePerUser }
 */

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { CardHeaderWithHelp } from "@/components/admin/shared/card-header-with-help";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/admin/api/admin-api";
import { adminQueryKeys } from "@/lib/admin/api/admin-query-keys";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/i18n/context";
import { useMemo } from "react";

/** Формат одной фичи из реального API */
interface APIFeature {
  feature: string;
  usersCount: number;
  adoptionRate: number;
  totalUsage: number;
  avgUsagePerUser: number;
}

/** Формат ответа API */
interface APIFeatureAdoptionResponse {
  features: APIFeature[];
  totalUsers: number;
}

// Цвета для баров
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#6366f1'];

export function FeatureAdoptionChart() {
  const { t } = useTranslation();
  const { data: rawData, isLoading, error } = useQuery<APIFeatureAdoptionResponse>({
    queryKey: adminQueryKeys.featureAdoption,
    queryFn: () => adminApi.getFeatureAdoption(),
  });

  // Извлекаем массив features из ответа API
  const features = useMemo(() => {
    if (!rawData) return [];
    // API: объект { features: [...], totalUsers }
    if ('features' in rawData && Array.isArray(rawData.features)) {
      return rawData.features;
    }
    // Fallback: если вдруг массив напрямую (моки)
    if (Array.isArray(rawData)) {
      return rawData as unknown as APIFeature[];
    }
    return [];
  }, [rawData]);

  // Данные для графика
  const chartData = useMemo(() => {
    return features.map(f => ({
      name: f.feature,
      adoptionRate: Math.round(f.adoptionRate * 10) / 10,
      avgUsagePerUser: Math.round(f.avgUsagePerUser * 10) / 10,
    }));
  }, [features]);

  if (isLoading) {
    return (
      <Card>
        <CardHeaderWithHelp
          title={t('admin.analytics.feature_adoption.title')}
          description={t('admin.analytics.feature_adoption.description')}
          helpKey="admin.analytics.feature_adoption.help"
        />
        <CardContent>
          <Skeleton className="h-[400px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeaderWithHelp
          title={t('admin.analytics.feature_adoption.title')}
          description={t('admin.analytics.feature_adoption.description')}
          helpKey="admin.analytics.feature_adoption.help"
        />
        <CardContent>
          <div className="text-center py-12 text-red-600">
            {t('admin.common.error')}: {error?.message || String(error)}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (features.length === 0) {
    return (
      <Card>
        <CardHeaderWithHelp
          title={t('admin.analytics.feature_adoption.title')}
          description={t('admin.analytics.feature_adoption.description')}
          helpKey="admin.analytics.feature_adoption.help"
        />
        <CardContent>
          <div className="text-center py-12 text-gray-400">
            {t('admin.common.no_data')}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeaderWithHelp
        title={t('admin.analytics.feature_adoption.title')}
        description={t('admin.analytics.feature_adoption.description')}
        helpKey="admin.analytics.feature_adoption.help"
      />
      <CardContent>
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis
              dataKey="name"
              stroke="#6b7280"
              fontSize={12}
              angle={-45}
              textAnchor="end"
              height={100}
            />
            <YAxis
              stroke="#6b7280"
              fontSize={12}
              tickFormatter={(value) => `${value}%`}
            />
            <Tooltip
              formatter={(value: number, name: string) => {
                if (name === 'avgUsagePerUser') return [`${value.toFixed(1)}x`, 'Avg Usage/User'];
                return [`${value.toFixed(1)}%`, 'Adoption Rate'];
              }}
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid #e5e7eb',
                borderRadius: '0.5rem',
                padding: '0.5rem',
              }}
            />
            <Bar dataKey="adoptionRate" fill="#3b82f6" name="Adoption Rate" radius={[4, 4, 0, 0]}>
              {chartData.map((_, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        {/* Feature Details Table */}
        <div className="mt-6 space-y-4">
          <h3 className="text-sm font-semibold">Feature Details</h3>
          <div className="space-y-3">
            {features.map((feature) => (
              <div key={feature.feature} className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium capitalize">{feature.feature}</h4>
                  <Badge variant="outline">
                    {feature.adoptionRate.toFixed(1)}% adoption
                  </Badge>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="text-gray-600">Users</div>
                    <div className="font-medium">{feature.usersCount.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-gray-600">Total Usage</div>
                    <div className="font-medium">{feature.totalUsage.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-gray-600">Avg Usage/User</div>
                    <div className="font-medium">{feature.avgUsagePerUser.toFixed(1)}</div>
                  </div>
                  <div>
                    <div className="text-gray-600">Adoption</div>
                    <div className="font-medium">{feature.adoptionRate.toFixed(1)}%</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
