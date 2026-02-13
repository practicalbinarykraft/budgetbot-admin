/**
 * FunnelChart Component Tests
 */

import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FunnelChart } from '../funnel-chart';
import { adminApi } from '@/lib/admin/api/admin-api';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    getFunnelAnalysis: vi.fn(),
  },
}));

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

const mockFunnelData = [
  {
    step: 'Landed on page',
    users: 10000,
    conversionRate: 100,
    dropoffRate: 0,
    avgTimeToNext: 0,
  },
  {
    step: 'Started signup',
    users: 5000,
    conversionRate: 50,
    dropoffRate: 50,
    avgTimeToNext: 0.1,
  },
  {
    step: 'Completed signup',
    users: 4000,
    conversionRate: 80,
    dropoffRate: 20,
    avgTimeToNext: 0.5,
  },
];

describe('FunnelChart Component', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    vi.clearAllMocks();
  });

  it('should render chart title and description', () => {
    (adminApi.getFunnelAnalysis as any).mockResolvedValue(mockFunnelData);

    render(
      <QueryClientProvider client={queryClient}>
        <FunnelChart />
      </QueryClientProvider>
    );

    expect(screen.getByText('admin.analytics.funnel.title')).toBeInTheDocument();
    expect(screen.getByText('admin.analytics.funnel.description')).toBeInTheDocument();
  });

  it('should render conversion rates section', async () => {
    (adminApi.getFunnelAnalysis as any).mockResolvedValue(mockFunnelData);

    render(
      <QueryClientProvider client={queryClient}>
        <FunnelChart />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Conversion Rates')).toBeInTheDocument();
    });
  });

  it('should render conversion rate for each step transition', async () => {
    (adminApi.getFunnelAnalysis as any).mockResolvedValue(mockFunnelData);

    render(
      <QueryClientProvider client={queryClient}>
        <FunnelChart />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Landed on page → Started signup/)).toBeInTheDocument();
    });
  });

  it('should render average time to next step', async () => {
    (adminApi.getFunnelAnalysis as any).mockResolvedValue(mockFunnelData);

    render(
      <QueryClientProvider client={queryClient}>
        <FunnelChart />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('0.1h avg')).toBeInTheDocument();
    });
  });

  it('should handle empty data gracefully', () => {
    (adminApi.getFunnelAnalysis as any).mockResolvedValue([]);

    render(
      <QueryClientProvider client={queryClient}>
        <FunnelChart />
      </QueryClientProvider>
    );

    expect(screen.getByText('admin.analytics.funnel.title')).toBeInTheDocument();
  });

  it('should render ResponsiveContainer for chart', async () => {
    (adminApi.getFunnelAnalysis as any).mockResolvedValue(mockFunnelData);

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <FunnelChart />
      </QueryClientProvider>
    );

    await waitFor(() => {
      const chartContainer = container.querySelector('.recharts-responsive-container');
      expect(chartContainer).toBeInTheDocument();
    });
  });
});
