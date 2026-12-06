import { HTMLAttributes, ReactNode } from 'react';

import { ArrowDownRight, ArrowUpRight, LucideIcon } from 'lucide-react';

import { Card, CardContent } from './Card';

import { cn } from '@/lib/utils';

/**
 * Props for the StatCard component.
 *
 * Extends Card for displaying statistical data with trend indicators.
 */
export interface StatCardProps extends HTMLAttributes<HTMLElement> {
  /** Label for the statistic (e.g., "Total Population") */
  label: string;
  /** Value to display (string or number) */
  value: string | number;
  /** Supporting text below the value */
  subtext?: string;
  /** Trend indicator with percentage change */
  trend?: {
    value: number; // percentage
    positive: boolean;
  };
  /** Variant prop reserved for future use (not currently applied to styling) */
  variant?: 'primary' | 'secondary' | 'slate';
  /** Optional icon to display */
  icon?: LucideIcon;
  /** Optional icon background styling */
  iconBg?: string;
  /** Optional custom content (e.g., badges) */
  children?: ReactNode;
  /** Enable hover effect */
  hover?: boolean;
}

/**
 * StatCard - Data Display Card
 *
 * A specialized card component for displaying statistical KPIs with trend indicators.
 * Extends the standard Card component with data visualization features.
 *
 * @remarks
 * - Uses brand color hover effect on border
 * - variant prop reserved for future extensibility
 */
export function StatCard(props: StatCardProps) {
  const {
    label,
    value,
    subtext,
    trend,
    icon: Icon,
    iconBg,
    children,
    hover = true,
    className,
    // variant is reserved for future use, extracted to avoid unused warning
  } = props;
  const trendColor = trend?.positive
    ? 'text-kapwa-text-success'
    : 'text-kapwa-text-danger';
  const TrendIcon = trend?.positive ? ArrowUpRight : ArrowDownRight;

  return (
    <Card
      variant='default'
      hover={hover}
      className={cn('overflow-hidden', className)}
    >
      <CardContent className='flex h-full flex-col gap-1'>
        {/* Label row: the icon (or custom badge) sits beside the label, so
            the value below gets the card's full width. */}
        <div className='flex items-start justify-between gap-2'>
          <p className='text-kapwa-text-disabled pt-1 text-[10px] font-bold tracking-widest uppercase'>
            {label}
          </p>
          {(Icon || children) && (
            <div
              className={cn(
                'flex shrink-0 items-center justify-center rounded-xl',
                iconBg || 'bg-kapwa-bg-surface-raised text-kapwa-text-strong',
                children ? 'h-auto p-1' : 'h-9 w-9 p-2'
              )}
            >
              <span role='presentation'>
                {Icon ? <Icon className='h-5 w-5' /> : children}
              </span>
            </div>
          )}
        </div>
        {/* Values are never cut off: a long one wraps instead. */}
        <div className='text-kapwa-text-strong flex flex-wrap items-baseline gap-x-2 text-2xl font-black [overflow-wrap:anywhere] sm:text-3xl'>
          <span>
            {typeof value === 'number' ? value.toLocaleString() : value}
          </span>
          {trend && (
            <span
              className={cn(
                'inline-flex items-center text-base font-semibold whitespace-nowrap',
                trendColor
              )}
            >
              <span role='presentation'>
                <TrendIcon className='h-4 w-4' />
              </span>
              <span className='ml-0.5'>
                {/* Trend values arrive as unrounded floats (YoY deltas):
                    show one decimal, trimmed of a trailing .0 */}
                {Math.abs(trend.value).toFixed(1).replace(/\.0$/, '')}%
              </span>
            </span>
          )}
        </div>
        {subtext && (
          <span className='text-kapwa-text-disabled text-xs font-medium'>
            {subtext}
          </span>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Props for the StatGrid component.
 */
export interface StatGridProps {
  /** Array of stat card props */
  stats: Omit<StatCardProps, 'className'>[];
  /** Number of columns in the grid */
  columns?: 2 | 3 | 4;
}

/**
 * StatGrid - Responsive Grid for StatCards
 *
 * Creates a responsive grid layout for multiple StatCard components.
 *
 * @example
 * ```tsx
 * <StatGrid
 *   columns={3}
 *   stats={[
 *     { label: 'Population', value: 123456, variant: 'primary' },
 *     { label: 'Growth', value: '2.5%', variant: 'secondary' },
 *     { label: 'Barangays', value: 18, variant: 'slate' },
 *   ]}
 * />
 * ```
 */
export function StatGrid({ stats, columns = 4 }: StatGridProps) {
  const gridCols = {
    2: 'lg:grid-cols-2',
    3: 'lg:grid-cols-3',
    4: 'lg:grid-cols-4',
  };

  return (
    <div
      className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2', gridCols[columns])}
    >
      {stats.map((s, i) => (
        <StatCard key={i} {...s} />
      ))}
    </div>
  );
}
