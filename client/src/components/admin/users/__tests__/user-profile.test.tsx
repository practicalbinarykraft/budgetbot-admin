/**
 * UserProfile Component Tests
 */

import * as React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserProfile } from '../user-profile';

vi.mock('@/lib/admin/api/admin-api', () => ({
  adminApi: {
    blockUser: vi.fn(),
    unblockUser: vi.fn(),
    grantCredits: vi.fn(),
    updateUser: vi.fn(),
    sendTelegramMessage: vi.fn(),
    saveUserNotes: vi.fn(),
    updateUserPlan: vi.fn(),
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

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

const mockUser = {
  id: 1,
  name: 'John Doe',
  email: 'john@example.com',
  status: 'active' as const,
  plan: 'pro',
  telegram: {
    id: '123456789',
    username: 'johndoe',
  },
  stage: 'activated',
  createdAt: new Date('2025-01-01'),
  daysSinceSignup: 45,
  transactionsCount: 150,
  lastActiveAt: new Date('2025-12-15'),
  mrr: 9.99,
  ltv: 299.70,
  totalSpent: 449.55,
  referralCode: 'JOHN2025',
  referredBy: null,
  referralsCount: 5,
  credits: { total: 1000, used: 250, remaining: 750 },
  acquisition: {
    source: 'organic',
    campaign: null,
    medium: null,
    firstTouchDate: '2025-01-01',
    cac: 0,
  },
  engagement: {
    score: 75,
    dau: 5,
    mau: 20,
    lastFeatureUsed: 'transactions',
  },
  support: {
    ticketsCount: 2,
    lastTicketDate: '2025-06-15',
  },
  tags: ['power-user', 'beta-tester'],
  notes: 'VIP customer',
  paymentHistory: [
    {
      id: 1,
      date: '2025-01-15',
      amount: 19.99,
      type: 'subscription',
      status: 'completed',
      description: 'Monthly subscription',
    },
  ],
  featureUsage: [
    {
      feature: 'transactions',
      usageCount: 200,
      adoptionDate: '2025-01-02',
      lastUsed: '2025-12-15',
    },
  ],
  abTests: [
    {
      testName: 'new_onboarding',
      variant: 'B',
      enrolledAt: '2025-01-01',
    },
  ],
  riskScore: {
    score: 15,
    factors: ['low_engagement_trend'],
  },
  nextBestAction: {
    action: 'Send retention email',
    reason: 'User activity declining',
    priority: 'medium' as const,
  },
};

describe('UserProfile Component', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    vi.clearAllMocks();
  });

  const renderProfile = (user = mockUser) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <UserProfile user={user as any} userId={user.id} />
      </QueryClientProvider>
    );
  };

  it('should render user name and email', () => {
    renderProfile();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('john@example.com')).toBeInTheDocument();
  });

  it('should render user status badge', () => {
    renderProfile();
    expect(screen.getByText('active')).toBeInTheDocument();
  });

  it('should render user plan badge', () => {
    renderProfile();
    expect(screen.getByText('pro')).toBeInTheDocument();
  });

  it('should render telegram information when linked', () => {
    renderProfile();
    expect(screen.getByText(/@johndoe/)).toBeInTheDocument();
    expect(screen.getByText(/123456789/)).toBeInTheDocument();
  });

  it('should show "Not linked" when telegram is null', () => {
    const userWithoutTelegram = { ...mockUser, telegram: null };
    renderProfile(userWithoutTelegram);
    expect(screen.getByText('admin.user_profile.telegram_not_linked')).toBeInTheDocument();
  });

  it('should render transaction count', () => {
    renderProfile();
    expect(screen.getByText('150')).toBeInTheDocument();
  });

  it('should render MRR when greater than 0', () => {
    renderProfile();
    expect(screen.getByText('$9.99')).toBeInTheDocument();
  });

  it('should render LTV', () => {
    renderProfile();
    expect(screen.getByText('$299.70')).toBeInTheDocument();
  });

  it('should render referral information when available', () => {
    renderProfile();
    expect(screen.getByText('JOHN2025')).toBeInTheDocument();
  });

  it('should not render referral section when no referral data', () => {
    const userWithoutReferral = {
      ...mockUser,
      referralCode: null,
      referredBy: null,
      referralsCount: 0,
    };
    renderProfile(userWithoutReferral);
    expect(screen.queryByText('admin.user_profile.lifecycle')).not.toBeInTheDocument();
  });

  it('should render quick actions buttons', () => {
    renderProfile();
    expect(screen.getByText('admin.user_profile.edit_plan')).toBeInTheDocument();
    expect(screen.getByText('admin.user_profile.send_email')).toBeInTheDocument();
    expect(screen.getByText('admin.user_profile.send_telegram')).toBeInTheDocument();
    expect(screen.getByText('admin.user_profile.grant_credits')).toBeInTheDocument();
  });

  it('should show "Block User" when status is not blocked', () => {
    renderProfile();
    expect(screen.getByText('admin.user_profile.block_user')).toBeInTheDocument();
  });

  it('should show "Unblock" when status is blocked', () => {
    const blockedUser = { ...mockUser, status: 'blocked' as const };
    renderProfile(blockedUser);
    expect(screen.getByText('admin.user_profile.unblock')).toBeInTheDocument();
  });
});
