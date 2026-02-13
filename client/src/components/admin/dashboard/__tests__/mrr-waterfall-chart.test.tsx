/**
 * MRR Waterfall Chart Component Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MRRWaterfallChart } from '../mrr-waterfall-chart';
import { adminApi } from '@/lib/admin/api/admin-api';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    getRevenueMetrics: vi.fn(),
  },
}));

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe('MRRWaterfallChart', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.clearAllMocks();
  });

  it('should render chart title', async () => {
    (adminApi.getRevenueMetrics as any).mockResolvedValue({
      mrr: {
        total: 5000,
        newMRR: 1500,
        expansionMRR: 500,
        contractionMRR: -200,
        churnedMRR: 300,
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MRRWaterfallChart />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('admin.dashboard.mrr_breakdown')).toBeInTheDocument();
    });
  });
});
