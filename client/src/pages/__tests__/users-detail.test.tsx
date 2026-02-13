/**
 * Admin User Detail Page Tests
 */

import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AdminUserDetailPage from '../users/[id]';
import { adminApi } from '@/lib/admin/api/admin-api';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    getUserDetail: vi.fn(),
    getUserTimeline: vi.fn(),
    getUserTransactions: vi.fn(),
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

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock('wouter', () => ({
  useRoute: (pattern: string) => {
    return [true, { id: '1' }];
  },
  Redirect: ({ to }: { to: string }) => <div>Redirect to {to}</div>,
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('AdminUserDetailPage', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.clearAllMocks();
    (adminApi.getUserTimeline as any).mockResolvedValue([]);
    (adminApi.getUserTransactions as any).mockResolvedValue({ transactions: [], total: 0 });
  });

  it('should render user details when loaded', async () => {
    (adminApi.getUserDetail as any).mockResolvedValue({
      id: 1,
      name: 'Test User',
      email: 'test@example.com',
      status: 'active',
      plan: 'free',
      stage: 'activated',
      createdAt: '2025-01-01T00:00:00Z',
      daysSinceSignup: 45,
      transactionsCount: 10,
      lastActiveAt: '2025-12-15T00:00:00Z',
      mrr: 0,
      ltv: 0,
      totalSpent: 0,
      telegram: null,
      referralCode: null,
      referredBy: null,
      referralsCount: 0,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AdminUserDetailPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Test User')).toBeInTheDocument();
    });
  });

  it('should show loading state', () => {
    (adminApi.getUserDetail as any).mockImplementation(() => new Promise(() => {}));

    render(
      <QueryClientProvider client={queryClient}>
        <AdminUserDetailPage />
      </QueryClientProvider>
    );

    // Skeleton component uses animate-pulse class
    const skeletons = document.querySelectorAll('[class*="animate-pulse"]');
    expect(skeletons.length).toBeGreaterThan(0);
  });
});
