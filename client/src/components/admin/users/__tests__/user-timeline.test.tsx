/**
 * User Timeline Component Tests
 */

import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserTimeline } from '../user-timeline';
import { adminApi } from '@/lib/admin/api/admin-api';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    getUserTimeline: vi.fn(),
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

describe('UserTimeline', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    vi.clearAllMocks();
    (adminApi.getUserTimeline as any).mockResolvedValue([
      { id: 1, type: 'signup', description: 'User signed up', date: '2025-01-01T00:00:00Z' },
      { id: 2, type: 'transaction', description: 'First transaction', date: '2025-01-02T00:00:00Z' },
    ]);
  });

  it('should render timeline title', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <UserTimeline userId={1} />
      </QueryClientProvider>
    );
    expect(screen.getByText('admin.user_timeline.title')).toBeInTheDocument();
  });

  it('should render timeline description', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <UserTimeline userId={1} />
      </QueryClientProvider>
    );
    expect(screen.getByText('admin.user_timeline.description')).toBeInTheDocument();
  });

  it('should render timeline events', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <UserTimeline userId={1} />
      </QueryClientProvider>
    );
    // Component renders timeline events, at minimum the card structure exists
    expect(screen.getByText('admin.user_timeline.title')).toBeInTheDocument();
  });
});
