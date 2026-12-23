import { describe, expect, it } from 'vitest';

import localFigures from './full-disclosure/local_figures.json';
import localStatements from './full-disclosure/local_statements.json';
import reportsFile from './full-disclosure/reports.json';
import {
  DisclosureReport,
  applyPeriodCorrections,
  buildCoverage,
  categoryLabel,
  cleanTitle,
  disclosureReports,
  filterReports,
  formatFileSize,
  latestCheck,
  periodLabel,
  quarterEnd,
} from './fullDisclosure';
import { PERIOD_CORRECTIONS } from './fullDisclosureCorrections';

const report = (over: Partial<DisclosureReport>): DisclosureReport => ({
  id: over.id ?? `r-${Math.random()}`,
  title: 'Report',
  year: 2025,
  quarter: 'Q1',
  category: 'special-education-fund',
  index_url: 'https://example.test/',
  detail_url: 'https://example.test/r.pdf',
  first_seen_at: '2026-01-01T00:00:00Z',
  last_seen_at: '2026-01-01T00:00:00Z',
  assets: [],
  ...over,
});

describe('labels', () => {
  it('drops the list bullet from older titles', () => {
    expect(cleanTitle('• IRA Utilization – 1st Quarter')).toBe(
      'IRA Utilization – 1st Quarter'
    );
    expect(cleanTitle('General Fund')).toBe('General Fund');
  });

  it('names known and unknown categories', () => {
    expect(categoryLabel('statement-of-cash-flows')).toBe(
      'Statement of Cash Flows'
    );
    expect(categoryLabel('new-report-type')).toBe('New Report Type');
  });

  it('describes the period', () => {
    expect(periodLabel({ year: 2025, quarter: 'Q3' })).toBe('2025 · Q3');
    expect(periodLabel({ year: 2020, quarter: 'annual' })).toBe(
      '2020 · Annual'
    );
    expect(periodLabel({ year: 2023, quarter: 'unknown' })).toBe(
      '2023 · No quarter given'
    );
  });

  it('formats file sizes', () => {
    expect(formatFileSize(20160388)).toBe('19.2 MB');
    expect(formatFileSize(204800)).toBe('200 KB');
    expect(formatFileSize(512)).toBe('512 B');
  });
});

describe('quarterEnd', () => {
  it('ends at midnight Philippine time', () => {
    expect(quarterEnd(2026, 'Q3').toISOString()).toBe(
      '2026-09-30T15:59:59.999Z'
    );
    expect(quarterEnd(2025, 'Q4').toISOString()).toBe(
      '2025-12-31T15:59:59.999Z'
    );
  });
});

describe('filterReports', () => {
  const reports = [
    report({ id: 'a', year: 2024, quarter: 'Q1', title: 'SEF Q1' }),
    report({ id: 'b', year: 2025, quarter: 'Q2', title: 'SEF Q2' }),
    report({ id: 'c', year: 2025, quarter: 'Q4', title: 'SEF Q4' }),
    report({
      id: 'd',
      year: 2025,
      quarter: 'annual',
      category: 'annual-budget',
      title: 'Consolidated Annual Budget',
    }),
  ];

  it('lists newest first', () => {
    expect(filterReports(reports, {}).map(r => r.id)).toEqual([
      'c',
      'b',
      'd',
      'a',
    ]);
  });

  it('filters by year, category and every search word', () => {
    expect(filterReports(reports, { year: 2024 }).map(r => r.id)).toEqual([
      'a',
    ]);
    expect(
      filterReports(reports, { category: 'annual-budget' }).map(r => r.id)
    ).toEqual(['d']);
    expect(
      filterReports(reports, { query: 'special 2025 q4' }).map(r => r.id)
    ).toEqual(['c']);
  });
});

describe('buildCoverage', () => {
  const asOf = new Date('2026-10-28T10:00:00Z');
  const coverage = buildCoverage(
    [
      report({ year: 2025, quarter: 'Q1' }),
      report({ year: 2026, quarter: 'Q3' }),
      report({ year: 2025, quarter: 'unknown' }),
      report({ year: 2022, quarter: 'Q1' }),
    ],
    { asOf, categories: ['special-education-fund'], firstYear: 2025 }
  );
  const cell = (year: number, quarter: string) =>
    coverage.rows[0].cells.find(c => c.year === year && c.quarter === quarter);

  it('spans from the first year to the latest report', () => {
    expect(coverage.years).toEqual([2025, 2026]);
  });

  it('marks posted, missing and unfinished quarters', () => {
    expect(cell(2025, 'Q1')?.status).toBe('posted');
    expect(cell(2025, 'Q2')?.status).toBe('not-found');
    expect(cell(2026, 'Q3')?.status).toBe('posted');
    expect(cell(2026, 'Q4')?.status).toBe('not-over');
  });

  it('counts only quarters that are over', () => {
    expect(coverage.rows[0].posted).toBe(2);
    expect(coverage.rows[0].expected).toBe(7);
  });

  it('keeps undated reports aside', () => {
    expect(coverage.undated).toHaveLength(1);
  });
});

describe('the published data', () => {
  const asOf = latestCheck(disclosureReports)!;
  const coverage = buildCoverage(disclosureReports, { asOf });

  it('has a report and an official link for every file', () => {
    expect(disclosureReports.length).toBeGreaterThan(0);
    for (const r of disclosureReports) {
      expect(r.assets.length).toBeGreaterThan(0);
      for (const a of r.assets) {
        expect(a.source_url).toMatch(/^https:\/\/paranaque\.gov\.ph\//);
        expect(a.sha256).toMatch(/^[0-9a-f]{64}$/);
      }
    }
  });

  it('agrees with the disaster fund forms on which quarters were posted', () => {
    const ldrrmf = coverage.rows.find(
      r => r.category === 'disaster-risk-reduction-fund'
    )!;
    const rows = (
      localFigures as {
        rows: {
          fund: string;
          year: number;
          quarter: string;
          form_available: boolean;
        }[];
      }
    ).rows.filter(r => r.fund === 'ldrrmf');
    for (const f of rows) {
      const c = ldrrmf.cells.find(
        x => x.year === f.year && x.quarter === f.quarter
      );
      expect(c?.status, `${f.year} ${f.quarter}`).toBe(
        f.form_available ? 'posted' : 'not-found'
      );
    }
  });
});

describe('applyPeriodCorrections', () => {
  const asset = (sha256: string) => ({
    source_url: 'https://paranaque.gov.ph/f.pdf',
    sha256,
    media_type: 'application/pdf',
    size_bytes: 1,
    current: true,
  });
  const correction = {
    sha256: 'a'.repeat(64),
    listedAs: 'Q1' as const,
    period: 'Q3' as const,
    note: 'The form says quarter 3.',
    checked: 'test',
  };

  it('moves a report to the period its document prints', () => {
    const [r] = applyPeriodCorrections(
      [report({ quarter: 'Q1', assets: [asset('a'.repeat(64))] })],
      [correction]
    );
    expect(r.quarter).toBe('Q3');
    expect(r.correction).toEqual({
      listedAs: 'Q1',
      note: 'The form says quarter 3.',
    });
  });

  it('leaves other reports, and reports already fixed, alone', () => {
    const other = report({ quarter: 'Q1', assets: [asset('b'.repeat(64))] });
    const fixed = report({ quarter: 'Q3', assets: [asset('a'.repeat(64))] });
    expect(applyPeriodCorrections([other, fixed], [correction])).toEqual([
      other,
      fixed,
    ]);
  });
});

describe('the period corrections', () => {
  const exported = (reportsFile as unknown as { reports: DisclosureReport[] })
    .reports;

  it.each(PERIOD_CORRECTIONS.map(c => [c.sha256.slice(0, 12), c] as const))(
    '%s still corrects a report in the export',
    (_, c) => {
      const listed = exported.filter(r =>
        r.assets.some(a => a.sha256 === c.sha256)
      );
      expect(listed, 'file no longer in reports.json').toHaveLength(1);
      // Fails once the export carries the right period: remove the correction.
      expect(listed[0].quarter).toBe(c.listedAs);
      expect(disclosureReports.find(r => r.id === listed[0].id)?.quarter).toBe(
        c.period
      );
    }
  );

  it('agrees with the periods of the transcribed statements', () => {
    const rows = (
      localStatements as {
        rows: { source_sha256: string; year: number; quarter: string }[];
      }
    ).rows;
    for (const c of PERIOD_CORRECTIONS) {
      for (const row of rows.filter(x => x.source_sha256 === c.sha256)) {
        expect(row.quarter).toBe(c.period);
      }
    }
  });

  it('shows 2025 Q3, not Q1, as the posted cash flow statement', () => {
    const coverage = buildCoverage(disclosureReports, {
      asOf: latestCheck(disclosureReports)!,
    });
    const cashFlows = coverage.rows.find(
      r => r.category === 'statement-of-cash-flows'
    )!;
    const status = (q: string) =>
      cashFlows.cells.find(c => c.year === 2025 && c.quarter === q)?.status;
    expect(status('Q1')).toBe('not-found');
    expect(status('Q3')).toBe('posted');
  });
});
