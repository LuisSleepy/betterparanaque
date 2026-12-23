/** Formatting for the City Budget page. Amounts arrive as exact strings. */
import { peso } from '../budget-vs-actual/utils';

import {
  Basis,
  CityBudgetYear,
  Figure,
  cityBudget,
} from '@/data/transparency/cityBudget';

export { peso, percent } from '../budget-vs-actual/utils';

/** A peso string ("548133512.82") for display. */
export const pesoOf = (amount: string | null | undefined): string =>
  amount === null || amount === undefined ? '–' : peso(Number(amount));

export const figurePeso = (figure: Figure | null | undefined): string =>
  figure ? pesoOf(figure.amount) : '–';

/** Share of `of` that `part` is, or null when `of` is zero or missing. */
export const shareOf = (
  part: string | null | undefined,
  of: string | null | undefined
): number | null => {
  if (!part || !of || Number(of) === 0) return null;
  return Number(part) / Number(of);
};

export const BASIS_LABELS: Record<Basis, string> = {
  appropriation: 'budgeted',
  appropriation_proposed: 'proposed budget',
  obligation: 'committed',
  revenue: 'income',
  estimate: 'expected income',
  cash: 'cash',
  city_form: "as the city's form reports it",
};

const QUARTER_END: Record<string, string> = {
  Q1: 'March',
  Q2: 'June',
  Q3: 'September',
  Q4: 'December',
};

/** "January to September 2026" for a so-far year; "2025" for an audited one. */
export const periodLabel = (year: CityBudgetYear): string =>
  year.status === 'so_far'
    ? `January to ${QUARTER_END[year.as_of]} ${year.year}`
    : String(year.year);

/** Short name of a figure's source: "COA", "BLGF" or "City form". */
export const sourceShort = (figure: Pick<Figure, 'source'>): string => {
  const kind = cityBudget.sources[figure.source]?.kind;
  if (kind === 'coa_audit') return 'COA';
  if (kind === 'blgf_sre') return 'BLGF';
  return "City's form";
};

/** Every source a year's figures and breakdowns name, in first-use order. */
export function sourcesOfYear(year: CityBudgetYear): string[] {
  const ids: string[] = [];
  const walk = (value: unknown, key?: string) => {
    if (typeof value === 'string' && key === 'source') {
      if (!ids.includes(value) && cityBudget.sources[value]) ids.push(value);
    } else if (Array.isArray(value)) {
      value.forEach(v => walk(v));
    } else if (value && typeof value === 'object') {
      Object.entries(value).forEach(([k, v]) => walk(v, k));
    }
  };
  walk(year);
  return ids;
}
