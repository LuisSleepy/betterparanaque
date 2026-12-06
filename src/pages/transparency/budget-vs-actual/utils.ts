/** Formatting, colours and pure helpers shared by the Budget vs Actual page. */
import { formatPesoAdaptive } from '@/lib/format';

import { TreasuryBridge } from '@/data/transparency/blgfCash';

// Centavos only matter in the millions and billions, where they set the
// second decimal; below P1M they just widen the column.
export const peso = (amount: number) =>
  formatPesoAdaptive(amount, Math.abs(amount) < 1_000_000 ? 0 : 2).fullString;

export const signedPeso = (amount: number) =>
  `${amount >= 0 ? '+' : '−'}${peso(Math.abs(amount))}`;

export const percent = (share: number | null) =>
  share === null ? '–' : `${Math.round(share * 100)}%`;

/**
 * Round axis ticks from zero to just past `max`: steps of 1, 2, 2.5 or 5
 * times a power of ten, about four of them.
 */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0];
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map(m => m * power).find(s => s >= rough) ?? 10 * power;
  const ticks = [];
  for (let v = 0; v < max + step; v += step) ticks.push(v);
  return ticks;
}

/** Billions with one decimal, for chart axes. */
export const axisBillions = (amount: number) =>
  `₱${+(amount / 1_000_000_000).toFixed(1)} B`;

export const yearList = (years: number[]) => {
  if (years.length < 3) return years.join(' and ');
  const consecutive = years.every((y, i) => i === 0 || y === years[i - 1] + 1);
  return consecutive
    ? `${years[0]} to ${years[years.length - 1]}`
    : `${years.slice(0, -1).join(', ')} and ${years[years.length - 1]}`;
};

/**
 * Chart colors, from Kapwa's ramps. Blue and orange pass the colour-blind
 * checks as a pair; orange is under 3:1 against the surface, so every chart
 * that uses it labels its values and has a table view.
 */
export const COLORS = {
  primary: 'var(--color-kapwa-blue-600)',
  secondary: 'var(--color-kapwa-orange-600)',
  muted: 'var(--color-kapwa-gray-300)',
  total: 'var(--color-kapwa-gray-600)',
  reference: 'var(--color-kapwa-gray-700)',
};

/** Table header row and number cell styles. */
export const TH_ROW =
  'text-kapwa-text-disabled border-kapwa-border-weak border-b text-[10px] font-bold tracking-wider uppercase';
export const TD_NUM =
  'text-kapwa-text-strong px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums';

// --- Treasury Balance, step by step ----------------------------------------

export type StepKind = 'total' | 'up' | 'down';

export interface Step {
  label: string;
  long: string;
  amount: number;
  kind: StepKind;
  base: number;
  size: number;
}

export const STEP_COLOR: Record<StepKind, string> = {
  total: COLORS.total,
  up: COLORS.primary,
  down: COLORS.secondary,
};

export function bridgeSteps(b: TreasuryBridge): Step[] {
  const moves: [string, string, number][] = [
    [
      'Year-start gap',
      `Start of ${b.year} less end of ${b.year - 1} (not explained)`,
      b.yearStartGap,
    ],
    ['Cash in less out', 'Cash in less cash out during the year', b.netChange],
    ['Earlier bills', "Paid on earlier years' bills", b.earlierBills],
    [
      'Kept for carry-overs',
      'Kept back for carried-over (continuing) budgets',
      b.carriedOver,
    ],
  ];
  const steps: Step[] = [
    {
      label: `End of ${b.year - 1}`,
      long: `Treasury Balance, end of ${b.year - 1}`,
      amount: b.previousEnd,
      kind: 'total',
      base: 0,
      size: b.previousEnd,
    },
  ];
  let running = b.previousEnd;
  for (const [label, long, amount] of moves) {
    const next = running + amount;
    steps.push({
      label,
      long,
      amount,
      kind: amount >= 0 ? 'up' : 'down',
      base: Math.min(running, next),
      size: Math.abs(amount),
    });
    running = next;
  }
  steps.push({
    label: `End of ${b.year}`,
    long: `Treasury Balance, end of ${b.year}`,
    amount: b.end,
    kind: 'total',
    base: 0,
    size: b.end,
  });
  return steps;
}
