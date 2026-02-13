/**
 * Admin System Monitoring Page Tests
 */

import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminSystemMonitoringPage from '../system/monitoring';
import { adminApi } from '@/lib/admin/api/admin-api';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    getSystemHealth: vi.fn(),
  },
}));

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, any>) => {
      if (params) {
        let result = key;
        Object.entries(params).forEach(([k, v]) => {
          result = result.replace(`{${k}}`, String(v));
        });
        return result;
      }
      return key;
    },
  }),
}));

vi.mock('@/components/admin/layout/AdminLayout', () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const fullMockHealth = {
  api: {
    uptime: 86400,
    uptimePercent: 99.9,
    avgResponseTime: 120,
    errorRate: 0.1,
    requests24h: 45000,
  },
  database: {
    connections: 10,
    maxConnections: 100,
    slowQueries: 2,
    size: 2.5,
  },
  external: {
    telegram: { status: 'healthy', latency: 50, lastCheck: new Date().toISOString() },
    openai: { status: 'healthy', latency: 200, lastCheck: new Date().toISOString() },
  },
  jobs: {
    dailyDigest: {
      status: 'success',
      lastRun: new Date().toISOString(),
      sent: 100,
    },
    cleanupJob: {
      status: 'success',
      lastRun: new Date().toISOString(),
      deleted: 50,
    },
  },
};

describe('AdminSystemMonitoringPage', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.clearAllMocks();
  });

  it('should render page title', () => {
    (adminApi.getSystemHealth as any).mockResolvedValue(fullMockHealth);

    render(
      <QueryClientProvider client={queryClient}>
        <AdminSystemMonitoringPage />
      </QueryClientProvider>
    );

    expect(screen.getByText('admin.system.title')).toBeInTheDocument();
  });

  it('should render system health data', async () => {
    (adminApi.getSystemHealth as any).mockResolvedValue(fullMockHealth);

    render(
      <QueryClientProvider client={queryClient}>
        <AdminSystemMonitoringPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      // uptimePercent.toFixed(2) = "99.90" rendered as "99.90%"
      expect(screen.getByText('99.90%')).toBeInTheDocument();
    });
  });
});
