/**
 * UserSegments Component Tests
 */

import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserSegments } from '../user-segments';
import { adminApi } from '@/lib/admin/api/admin-api';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    getUserSegments: vi.fn(),
  },
}));

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

const mockSegments = [
  {
    name: 'New Users',
    description: 'Signed up in last 7 days',
    count: 87,
    criteria: 'signupDays <= 7',
  },
  {
    name: 'Activated',
    description: 'Created at least one transaction',
    count: 890,
    criteria: 'transactionsCount > 0',
  },
  {
    name: 'Power Users',
    description: 'High engagement, many transactions',
    count: 234,
    criteria: 'transactionsCount > 50 AND dau > 20',
  },
];

describe('UserSegments Component', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    vi.clearAllMocks();
  });

  it('should render title and description', async () => {
    (adminApi.getUserSegments as any).mockResolvedValue(mockSegments);

    render(
      <QueryClientProvider client={queryClient}>
        <UserSegments />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('admin.analytics.user_segments.title')).toBeInTheDocument();
      expect(screen.getByText('admin.analytics.user_segments.description')).toBeInTheDocument();
    });
  });

  it('should render "Create Custom" button', async () => {
    (adminApi.getUserSegments as any).mockResolvedValue(mockSegments);

    render(
      <QueryClientProvider client={queryClient}>
        <UserSegments />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('admin.analytics.user_segments.create_custom')).toBeInTheDocument();
    });
  });

  it('should render all segments', async () => {
    (adminApi.getUserSegments as any).mockResolvedValue(mockSegments);

    render(
      <QueryClientProvider client={queryClient}>
        <UserSegments />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('New Users')).toBeInTheDocument();
      expect(screen.getByText('Activated')).toBeInTheDocument();
      expect(screen.getByText('Power Users')).toBeInTheDocument();
    });
  });

  it('should render segment descriptions', async () => {
    (adminApi.getUserSegments as any).mockResolvedValue(mockSegments);

    render(
      <QueryClientProvider client={queryClient}>
        <UserSegments />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Signed up in last 7 days')).toBeInTheDocument();
      expect(screen.getByText('Created at least one transaction')).toBeInTheDocument();
    });
  });

  it('should render segment counts', async () => {
    (adminApi.getUserSegments as any).mockResolvedValue(mockSegments);

    render(
      <QueryClientProvider client={queryClient}>
        <UserSegments />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('87')).toBeInTheDocument();
      expect(screen.getByText('890')).toBeInTheDocument();
      expect(screen.getByText('234')).toBeInTheDocument();
    });
  });

  it('should render segment criteria', async () => {
    (adminApi.getUserSegments as any).mockResolvedValue(mockSegments);

    render(
      <QueryClientProvider client={queryClient}>
        <UserSegments />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('signupDays <= 7')).toBeInTheDocument();
      expect(screen.getByText('transactionsCount > 0')).toBeInTheDocument();
    });
  });

  it('should handle empty segments array', async () => {
    (adminApi.getUserSegments as any).mockResolvedValue([]);

    render(
      <QueryClientProvider client={queryClient}>
        <UserSegments />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('admin.analytics.user_segments.title')).toBeInTheDocument();
    });
  });
});
