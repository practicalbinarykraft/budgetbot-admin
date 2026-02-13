/**
 * MetricCard Component Tests
 */

import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MetricCard } from '../dashboard/metric-card';

vi.mock('@/i18n/context', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe('MetricCard Component', () => {
  it('should render metric title and value', () => {
    render(<MetricCard title="Total Users" value={1250} />);

    expect(screen.getByText('Total Users')).toBeInTheDocument();
    expect(screen.getByText('1,250')).toBeInTheDocument();
  });

  it('should render description when provided', () => {
    render(
      <MetricCard
        title="MRR"
        value={5000}
        format="currency"
        description="Monthly recurring revenue"
      />
    );

    expect(screen.getByText('Monthly recurring revenue')).toBeInTheDocument();
  });

  it('should format currency values', () => {
    render(<MetricCard title="MRR" value={5000} format="currency" />);

    // toLocaleString('en-US') formatting
    expect(screen.getByText('$5,000.00')).toBeInTheDocument();
  });

  it('should format percentage values', () => {
    render(<MetricCard title="Growth" value={12.5} format="percentage" />);

    expect(screen.getByText('12.5%')).toBeInTheDocument();
  });

  it('should render trend up with positive change', () => {
    render(<MetricCard title="Growth" value={1250} change={12.5} />);

    expect(screen.getByText('+12.5% from last month')).toBeInTheDocument();
  });

  it('should render trend down with negative change', () => {
    render(<MetricCard title="Churn" value={50} change={-5.2} />);

    expect(screen.getByText('-5.2% from last month')).toBeInTheDocument();
  });

  it('should render without trend when change not provided', () => {
    render(<MetricCard title="Total" value={100} />);

    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.queryByText(/from last month/)).not.toBeInTheDocument();
  });

  it('should render sparkline when trend data provided', () => {
    const trendData = [100, 120, 110, 130, 125];
    render(<MetricCard title="Trend" value={125} trend={trendData} />);

    // Sparkline bars have title attributes with formatted values
    const sparkline = screen.getByTitle('125');
    expect(sparkline).toBeInTheDocument();
  });
});
