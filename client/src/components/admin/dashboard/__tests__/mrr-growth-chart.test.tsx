/**
 * MRR Growth Chart Component Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MRRGrowthChart } from '../mrr-growth-chart';
import { adminApi } from '@/lib/admin/api/admin-api';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    getHeroMetrics: vi.fn(),
  },
}));

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe('MRRGrowthChart', () => {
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
    (adminApi.getHeroMetrics as any).mockResolvedValue({
      mrr: { total: 5000, trend: [3000, 3500, 4000, 4500, 5000] },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MRRGrowthChart />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('admin.dashboard.mrr_growth')).toBeInTheDocument();
    });
  });
});
