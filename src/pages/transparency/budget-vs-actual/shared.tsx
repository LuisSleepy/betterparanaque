import { ReactNode } from 'react';

import { HelpCircle, Landmark } from 'lucide-react';

import { TD_NUM, TH_ROW, peso, percent } from './utils';

import {
  BudgetAmounts,
  utilization,
} from '@/data/transparency/coaBudgetVsActual';

/**
 * A limitation stated where the reader meets it: what the figures beside it
 * can't answer, and what it would take to answer it.
 */
export function CantTell({ children }: { children: ReactNode }) {
  return (
    <div
      role='note'
      className='border-kapwa-border-weak bg-kapwa-bg-surface-raised text-kapwa-text-support flex gap-3 rounded-xl border px-4 py-3 text-xs leading-relaxed'
    >
      <HelpCircle
        className='text-kapwa-text-brand mt-0.5 h-4 w-4 shrink-0'
        aria-hidden='true'
      />
      <p>
        <span className='text-kapwa-text-strong font-semibold'>
          What these figures can&apos;t tell us:
        </span>{' '}
        {children}
      </p>
    </div>
  );
}

/**
 * One row's meter: the fill is the actual amount, the tick is the target
 * (the final budget, or what was committed). Each row has its own scale (the
 * larger of the two), so the bar reads as "how much of the target", and a
 * fill past the tick means the actual went over.
 */
export function Meter({
  final,
  actual,
}: Pick<BudgetAmounts, 'final' | 'actual'>) {
  const max = Math.max(final, actual);
  if (max <= 0) return null;
  const fill = (Math.max(actual, 0) / max) * 100;
  const tick = (final / max) * 100;
  return (
    <div
      aria-hidden='true'
      className='bg-kapwa-bg-surface-raised relative mt-1.5 h-2 w-full rounded-full'
    >
      <div
        className='bg-kapwa-bg-brand-default absolute inset-y-0 left-0 rounded-full'
        style={{ width: `${fill}%` }}
      />
      <div
        className='bg-kapwa-text-strong absolute -top-1 -bottom-1 w-0.5 rounded-full'
        style={{ left: `calc(${tick}% - 1px)` }}
      />
    </div>
  );
}

export interface Row extends BudgetAmounts {
  key: string;
  label: string;
}

export function AmountTable({
  caption,
  rows,
  actualHeading,
  budgetHeading = 'Budget',
}: {
  caption: string;
  rows: Row[];
  actualHeading: string;
  budgetHeading?: string;
}) {
  return (
    <div className='overflow-x-auto'>
      <table className='w-full border-collapse text-sm'>
        <caption className='sr-only'>{caption}</caption>
        <thead>
          <tr className={TH_ROW}>
            <th scope='col' className='py-2 pr-3 text-left'>
              Item
            </th>
            <th
              scope='col'
              className='hidden px-3 py-2 text-right sm:table-cell'
            >
              {budgetHeading}
            </th>
            <th scope='col' className='px-3 py-2 text-right'>
              {actualHeading}
            </th>
            <th scope='col' className='py-2 pl-3 text-right'>
              Of {budgetHeading.toLowerCase()}
            </th>
          </tr>
        </thead>
        <tbody className='divide-kapwa-border-weak divide-y'>
          {rows.map(row => {
            const share = utilization(row);
            const description = `${row.label}: ${peso(row.actual)} of ${peso(row.final)} (${percent(share)})`;
            return (
              <tr key={row.key} title={description}>
                <th
                  scope='row'
                  className='text-kapwa-text-strong py-2.5 pr-3 text-left font-medium'
                >
                  {row.label}
                  <Meter final={row.final} actual={row.actual} />
                </th>
                <td className='text-kapwa-text-support hidden px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums sm:table-cell'>
                  {peso(row.final)}
                </td>
                <td className={`${TD_NUM} font-semibold`}>
                  {peso(row.actual)}
                </td>
                <td className='text-kapwa-text-strong py-2.5 pl-3 text-right font-mono text-xs font-bold whitespace-nowrap tabular-nums'>
                  {percent(share)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** A card within a section. */
export function Panel({
  id,
  title,
  icon: Icon,
  intro,
  children,
  className = '',
}: {
  id?: string;
  title: string;
  icon: typeof Landmark;
  intro?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      id={id}
      className={`border-kapwa-border-weak bg-kapwa-bg-surface min-w-0 scroll-mt-24 space-y-3 rounded-2xl border p-5 ${className}`}
    >
      <h3 className='text-kapwa-text-strong flex items-center gap-2 text-base font-bold'>
        <Icon className='text-kapwa-text-brand h-5 w-5' aria-hidden='true' />
        {title}
      </h3>
      {intro && (
        <p className='text-kapwa-text-support text-xs leading-relaxed'>
          {intro}
        </p>
      )}
      {children}
    </div>
  );
}

/**
 * One of the page's questions: money in, money out, money left. The lead
 * answers it in a sentence; the panels below show the working.
 */
export function Section({
  id,
  step,
  title,
  lead,
  children,
}: {
  id: string;
  step: string;
  title: string;
  lead: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className='scroll-mt-24 space-y-4 pt-4'
    >
      <div className='border-kapwa-border-weak space-y-1.5 border-t pt-6'>
        <p className='text-kapwa-text-brand text-xs font-bold tracking-wider uppercase'>
          {step}
        </p>
        <h2
          id={`${id}-heading`}
          className='text-kapwa-text-strong kapwa-heading-lg font-extrabold'
        >
          {title}
        </h2>
        <p className='text-kapwa-text-support max-w-3xl text-sm leading-relaxed'>
          {lead}
        </p>
      </div>
      {children}
    </section>
  );
}

/** The table behind a chart, for readers who can't or won't use the chart. */
export function TableView({
  label = 'Show the figures as a table',
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <details className='group'>
      <summary className='text-kapwa-text-brand cursor-pointer text-xs font-semibold'>
        {label}
      </summary>
      <div className='pt-3'>{children}</div>
    </details>
  );
}

/** Tooltip box for the page's charts: the value leads, the label follows. */
export function TooltipBox({
  title,
  rows,
  footer,
}: {
  title: string;
  rows: { key: string; label: string; value: string; color?: string }[];
  footer?: { label: string; value: string };
}) {
  return (
    <div className='border-kapwa-border-weak bg-kapwa-bg-surface min-w-[200px] rounded-xl border p-3 text-xs shadow-xl'>
      <p className='text-kapwa-text-strong border-kapwa-border-weak mb-2 border-b pb-1 font-bold'>
        {title}
      </p>
      <dl className='space-y-1'>
        {rows.map(r => (
          <div key={r.key} className='flex justify-between gap-4'>
            <dt className='text-kapwa-text-support flex items-center gap-1.5'>
              {r.color && (
                <span
                  aria-hidden='true'
                  className='h-0.5 w-3 rounded-full'
                  style={{ backgroundColor: r.color }}
                />
              )}
              {r.label}
            </dt>
            <dd className='text-kapwa-text-strong font-semibold tabular-nums'>
              {r.value}
            </dd>
          </div>
        ))}
        {footer && (
          <div className='text-kapwa-text-strong border-kapwa-border-weak flex justify-between gap-4 border-t pt-1 font-bold'>
            <dt>{footer.label}</dt>
            <dd className='tabular-nums'>{footer.value}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/** A small legend: a swatch beside each name, text in text colours. */
export function Legend({
  items,
}: {
  items: { key: string; label: string; color: string; line?: boolean }[];
}) {
  return (
    <ul className='text-kapwa-text-support flex flex-wrap gap-x-4 gap-y-1 text-xs'>
      {items.map(i => (
        <li key={i.key} className='flex items-center gap-1.5'>
          <span
            aria-hidden='true'
            className={i.line ? 'h-px w-3.5' : 'h-2.5 w-2.5 rounded-sm'}
            style={{ backgroundColor: i.color }}
          />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
