/**
 * Typed access to src/data/statistics/placecheck.json, which is refreshed
 * by scripts/placecheck/sync.mjs (see scripts/README.md).
 */
import placecheckData from '@/data/statistics/placecheck.json';

export interface PopulationFigures {
  total: number;
  male: number;
  female: number;
  age0to14: number;
  age15to64: number;
  age65plus: number;
  medianAge: number;
}

export interface BarangayStats {
  psgc: string;
  slug: string | null;
  name: string;
  population: PopulationFigures;
  rankInCity: number;
}

export const placecheck = placecheckData;
export const cityStats = placecheckData.city;
export const cityPopulation: PopulationFigures & { barangays: number } =
  placecheckData.city.people.municity;
export const censusYear = placecheckData.city.people.year;
export const barangayStats: BarangayStats[] = placecheckData.barangays;

export function getBarangayStats(
  slug: string | undefined
): BarangayStats | undefined {
  return barangayStats.find(b => b.slug === slug);
}

/** Share of `part` in `whole`, as a percentage with one decimal. */
export function pct(part: number, whole: number): number {
  return whole ? Math.round((part / whole) * 1000) / 10 : 0;
}

/** Share of `part` in `whole`, formatted with one decimal: "5.0%" */
export function pctLabel(part: number, whole: number): string {
  return `${pct(part, whole).toFixed(1)}%`;
}

/** 1 → "1st", 2 → "2nd", 13 → "13th" */
export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

export function formatRetrievedAt(): string {
  return new Date(
    `${placecheckData.meta.retrievedAt}T00:00:00+08:00`
  ).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
