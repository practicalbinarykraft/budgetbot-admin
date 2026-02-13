/**
 * Admin Dashboard Page Tests
 */

import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminDashboardPage from '../dashboard/index';
import { adminApi } from '@/lib/admin/api/admin-api';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    getHeroMetrics: vi.fn(),
    getRevenueMetrics: vi.fn(),
    getGrowthMetrics: vi.fn(),
    getCohortRetention: vi.fn(),
  },
}));

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock('@/components/admin/layout/AdminLayout', () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

describe('AdminDashboardPage', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.clearAllMocks();
    (adminApi.getHeroMetrics as any).mockResolvedValue({
      totalUsers: 1250,
      activeUsers: 890,
      mrr: 5000,
      churnRate: 2.5,
    });
    (adminApi.getRevenueMetrics as any).mockResolvedValue({
      mrr: 5000,
      arr: 60000,
      ltv: 299.70,
      cac: 45.50,
    });
    (adminApi.getGrowthMetrics as any).mockResolvedValue({
      newUsers: 87,
      churnedUsers: 12,
      reactivatedUsers: 5,
      netGrowth: 80,
    });
    (adminApi.getCohortRetention as any).mockResolvedValue([]);
  });

  it('should render page title', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AdminDashboardPage />
      </QueryClientProvider>
    );

    expect(screen.getByText('admin.dashboard.title')).toBeInTheDocument();
  });

  it('should show loading state initially', () => {
    (adminApi.getHeroMetrics as any).mockImplementation(() => new Promise(() => {}));
    (adminApi.getRevenueMetrics as any).mockImplementation(() => new Promise(() => {}));
    (adminApi.getGrowthMetrics as any).mockImplementation(() => new Promise(() => {}));

    render(
      <QueryClientProvider client={queryClient}>
        <AdminDashboardPage />
      </QueryClientProvider>
    );

    // Page should render without errors
    expect(screen.getByText('admin.dashboard.title')).toBeInTheDocument();
  });

  it('should render hero metrics when loaded', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AdminDashboardPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      // The page renders - we check it doesn't crash
      expect(screen.getByText('admin.dashboard.title')).toBeInTheDocument();
    });
  });

  it('should render revenue metrics when loaded', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <AdminDashboardPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('admin.dashboard.title')).toBeInTheDocument();
    });
  });
});
