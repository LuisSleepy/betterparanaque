/**
 * Full Disclosure reports: the documents the city posts on paranaque.gov.ph
 * under the Full Disclosure Policy, as listed in the generated
 * `full-disclosure/reports.json` (see the README in that folder).
 *
 * Only what the city posted is described here: titles, periods, links to the
 * official files and their checksums. No amounts are read from the documents.
 */
import reportsFile from './full-disclosure/reports.json';
import {
  PERIOD_CORRECTIONS,
  PeriodCorrection,
} from './fullDisclosureCorrections';

export type DisclosureQuarter = 'Q1' | 'Q2' | 'Q3' | 'Q4';
export type ReportPeriod = DisclosureQuarter | 'annual' | 'unknown';

export interface DisclosureAsset {
  source_url: string;
  sha256: string;
  media_type: string;
  size_bytes: number;
  page_count?: number | null;
  current: boolean;
}

export interface DisclosureReport {
  id: string;
  title: string;
  year: number;
  quarter: ReportPeriod;
  category: string;
  index_url: string;
  detail_url: string;
  first_seen_at: string;
  last_seen_at: string;
  assets: DisclosureAsset[];
  /** Set when the document prints a different period than the city lists. */
  correction?: { listedAs: ReportPeriod; note: string };
}

export const QUARTERS: DisclosureQuarter[] = ['Q1', 'Q2', 'Q3', 'Q4'];

/**
 * The reports the city posts every quarter. The coverage tracker follows
 * these, in this order.
 */
export const QUARTERLY_CATEGORIES = [
  'special-education-fund',
  'disaster-risk-reduction-fund',
  'national-tax-allotment',
  'government-projects-programs-activities',
  'statement-of-cash-flows',
  'unliquidated-cash-advances',
] as const;

/**
 * The tracker starts in 2023, the first year the city's site posts the
 * quarterly reports under these names. Earlier pages use other names (such as
 * "IRA Utilization") and are listed in the library only.
 */
export const TRACKER_FIRST_YEAR = 2023;

const CATEGORY_LABELS: Record<string, string> = {
  'annual-budget': 'Annual Budget',
  'annual-procurement-plan': 'Annual Procurement Plan',
  'appropriation-and-obligation': 'Appropriations & Obligations',
  'disaster-risk-reduction-fund': 'Disaster Risk Reduction Fund',
  'government-projects-programs-activities': 'Projects, Programs & Activities',
  'national-tax-allotment': 'National Tax Allotment (20%)',
  'public-private-partnership': 'Public-Private Partnership',
  'special-education-fund': 'Special Education Fund',
  'statement-of-cash-flows': 'Statement of Cash Flows',
  'unliquidated-cash-advances': 'Unliquidated Cash Advances',
  other: 'Other Reports',
};

export function categoryLabel(category: string): string {
  return (
    CATEGORY_LABELS[category] ??
    category
      .split('-')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
  );
}

/** The title as posted, without the list bullet some 2021–2022 titles carry. */
export function cleanTitle(title: string): string {
  return title.replace(/^[\s•·\-–]+/, '').trim();
}

export function periodLabel(
  report: Pick<DisclosureReport, 'year' | 'quarter'>
) {
  if (report.quarter === 'annual') return `${report.year} · Annual`;
  if (report.quarter === 'unknown') return `${report.year} · No quarter given`;
  return `${report.year} · ${report.quarter}`;
}

export function fileTypeLabel(mediaType: string): string {
  if (mediaType === 'application/pdf') return 'PDF';
  if (mediaType === 'image/jpeg') return 'JPG';
  if (mediaType === 'image/png') return 'PNG';
  return mediaType.split('/').pop()?.toUpperCase() ?? 'File';
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/** The last moment of a quarter, in Philippine time (UTC+8). */
export function quarterEnd(year: number, quarter: DisclosureQuarter): Date {
  const nextQuarterMonth = QUARTERS.indexOf(quarter) * 3 + 3; // 3, 6, 9, 12
  // Midnight PHT on the first day of the next quarter, less one millisecond.
  // Date.UTC rolls month 12 over into January of the next year.
  const PHT_OFFSET_MS = 8 * 3600 * 1000;
  return new Date(Date.UTC(year, nextQuarterMonth, 1) - PHT_OFFSET_MS - 1);
}

/** The most recent time the archive saw any report on the city's site. */
export function latestCheck(reports: DisclosureReport[]): Date | null {
  const times = reports.map(r => Date.parse(r.last_seen_at)).filter(Boolean);
  return times.length ? new Date(Math.max(...times)) : null;
}

const PERIOD_ORDER: Record<ReportPeriod, number> = {
  Q4: 0,
  Q3: 1,
  Q2: 2,
  Q1: 3,
  annual: 4,
  unknown: 5,
};

/** Newest first: by year, then latest quarter, then title. */
export function sortReports(reports: DisclosureReport[]): DisclosureReport[] {
  return [...reports].sort(
    (a, b) =>
      b.year - a.year ||
      PERIOD_ORDER[a.quarter] - PERIOD_ORDER[b.quarter] ||
      cleanTitle(a.title).localeCompare(cleanTitle(b.title))
  );
}

export interface ReportFilter {
  query?: string;
  year?: number | null;
  category?: string | null;
}

export function filterReports(
  reports: DisclosureReport[],
  { query = '', year = null, category = null }: ReportFilter
): DisclosureReport[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return sortReports(
    reports.filter(r => {
      if (year !== null && r.year !== year) return false;
      if (category !== null && r.category !== category) return false;
      if (!words.length) return true;
      const haystack = [
        cleanTitle(r.title),
        categoryLabel(r.category),
        periodLabel(r),
      ]
        .join(' ')
        .toLowerCase();
      return words.every(w => haystack.includes(w));
    })
  );
}

export type CoverageStatus = 'posted' | 'not-found' | 'not-over';

export interface CoverageCell {
  year: number;
  quarter: DisclosureQuarter;
  status: CoverageStatus;
  reports: DisclosureReport[];
}

export interface CoverageRow {
  category: string;
  label: string;
  cells: CoverageCell[];
  posted: number;
  expected: number;
}

export interface Coverage {
  years: number[];
  rows: CoverageRow[];
  /** Tracked reports the city posted without saying which quarter. */
  undated: DisclosureReport[];
}

/**
 * Which quarterly reports were found on the city's site, quarter by quarter.
 * A quarter that had not ended by `asOf` is "not-over" rather than missing.
 */
export function buildCoverage(
  reports: DisclosureReport[],
  {
    asOf,
    categories = QUARTERLY_CATEGORIES,
    firstYear = TRACKER_FIRST_YEAR,
  }: {
    asOf: Date;
    categories?: readonly string[];
    firstYear?: number;
  }
): Coverage {
  const tracked = reports.filter(
    r => categories.includes(r.category) && r.year >= firstYear
  );
  const lastYear = Math.max(firstYear, ...tracked.map(r => r.year));
  const years = Array.from(
    { length: lastYear - firstYear + 1 },
    (_, i) => firstYear + i
  );

  const rows = categories.map(category => {
    const cells = years.flatMap(year =>
      QUARTERS.map(quarter => {
        const found = tracked.filter(
          r =>
            r.category === category && r.year === year && r.quarter === quarter
        );
        const status: CoverageStatus = found.length
          ? 'posted'
          : quarterEnd(year, quarter) > asOf
            ? 'not-over'
            : 'not-found';
        return { year, quarter, status, reports: found };
      })
    );
    return {
      category,
      label: categoryLabel(category),
      cells,
      posted: cells.filter(c => c.status === 'posted').length,
      expected: cells.filter(c => c.status !== 'not-over').length,
    };
  });

  return {
    years,
    rows,
    undated: sortReports(tracked.filter(r => r.quarter === 'unknown')),
  };
}

/**
 * Puts each report in the period its document prints, where a correction says
 * the city listed it under another one. Only a correction whose `listedAs`
 * still matches the report applies, so a fixed export is left alone.
 */
export function applyPeriodCorrections(
  reports: DisclosureReport[],
  corrections: PeriodCorrection[]
): DisclosureReport[] {
  return reports.map(r => {
    const c = corrections.find(
      x => x.listedAs === r.quarter && r.assets.some(a => a.sha256 === x.sha256)
    );
    return c
      ? {
          ...r,
          quarter: c.period,
          correction: { listedAs: r.quarter, note: c.note },
        }
      : r;
  });
}

/**
 * The reports as published, keeping only the files the city still serves,
 * with periods corrected where the document disagrees with the listing.
 */
export const disclosureReports: DisclosureReport[] = applyPeriodCorrections(
  (reportsFile as unknown as { reports: DisclosureReport[] }).reports.map(
    r => ({ ...r, assets: r.assets.filter(a => a.current) })
  ),
  PERIOD_CORRECTIONS
);
