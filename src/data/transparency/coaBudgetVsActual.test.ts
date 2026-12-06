import { describe, expect, it } from 'vitest';

import {
  BudgetAmounts,
  coaYear,
  coaYears,
  compareNta,
  revenueLabel,
  revenueShortfalls,
  sectorByClass,
  sectorSummary,
  spendingByType,
  spendingChange,
  sumAmounts,
  unusedBudget,
  utilization,
} from './coaBudgetVsActual';

const COLUMNS = ['original', 'final', 'actual'] as const;

/** Columns where the parts don't add up to COA's printed total. */
const mismatches = (printed: BudgetAmounts, parts: BudgetAmounts[]) => {
  const sum = sumAmounts(parts);
  return COLUMNS.filter(col => Math.abs(sum[col] - printed[col]) > 0.05);
};

describe('COA budget and actual amounts', () => {
  it('has the audited years in order', () => {
    const years = coaYears.map(y => y.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    expect(years).toEqual(expect.arrayContaining([2022, 2023, 2024, 2025]));
  });

  it('adds up to COA’s totals, or lists the difference in checks', () => {
    for (const y of coaYears) {
      const groups: [string, BudgetAmounts, BudgetAmounts[]][] = [
        ['Total Revenue and Receipts', y.revenue.totals.all, y.revenue.lines],
        [
          'Total Current Appropriations',
          y.appropriations.current.total,
          y.appropriations.current.lines,
        ],
        [
          'Total Continuing Appropriations',
          y.appropriations.continuing.total,
          y.appropriations.continuing.lines,
        ],
        [
          'Total Appropriations',
          y.appropriations.total,
          [y.appropriations.current.total, y.appropriations.continuing.total],
        ],
      ];
      for (const [where, printed, parts] of groups) {
        if (mismatches(printed, parts).length) {
          expect(y.checks.map(c => c.where)).toContain(where);
        }
      }
    }
  });

  it('keeps each sector and expense class once per section', () => {
    for (const y of coaYears) {
      for (const section of ['current', 'continuing'] as const) {
        const keys = y.appropriations[section].lines.map(
          l => `${l.sector}/${l.class}`
        );
        expect(new Set(keys).size).toBe(keys.length);
      }
    }
  });

  it('records where each statement came from', () => {
    for (const y of coaYears) {
      expect(y.source.zip_url).toMatch(/^https:\/\/www\.coa\.gov\.ph\//);
      expect(y.source.zip_sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(y.source.statement_sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});

describe('sectorSummary', () => {
  const y2024 = coaYear(2024)!;

  it('adds each sector’s classes together, in the statement’s order', () => {
    const rows = sectorSummary(y2024);
    expect(rows[0].sector).toBe('general_public_services');
    expect(rows[0].label).toBe('General Public Services');
    const gps = y2024.appropriations.current.lines.filter(
      l => l.sector === 'general_public_services'
    );
    expect(rows[0].actual).toBeCloseTo(sumAmounts(gps).actual, 2);
    expect(sumAmounts(rows).final).toBeCloseTo(
      y2024.appropriations.current.total.final,
      2
    );
  });

  it('marks the funds set aside under Other Purposes', () => {
    const ldrrmf = sectorSummary(y2024).find(r => r.sector === 'ldrrmf')!;
    expect(ldrrmf.group).toBe('other_purposes');
    expect(ldrrmf.label).toMatch(/LDRRMF/);
  });
});

describe('revenueShortfalls', () => {
  it('flags property taxes, short in every audited year', () => {
    const y2024 = coaYear(2024)!;
    const [property, ...rest] = revenueShortfalls(y2024);
    expect(rest).toEqual([]);
    expect(property.line.id).toBe('tax_property');
    expect(property.share).toBeGreaterThan(0.5);
    expect(property.share).toBeLessThan(0.6);
    expect(property.yearsShort).toEqual(coaYears.map(y => y.year));
  });

  it('ignores small lines and lines near their budget', () => {
    const y2024 = coaYear(2024)!;
    expect(revenueShortfalls(y2024, { below: 0.5 })).toEqual([]);
    expect(revenueShortfalls(y2024, { minBudget: 10_000_000_000 })).toEqual([]);
  });
});

describe('compareNta', () => {
  it('agrees when BLGF matches to its precision, and gives the gap when not', () => {
    const rows = compareNta({ 2024: 1943.61, 2025: 2305.73 });
    const by = Object.fromEntries(rows.map(r => [r.year, r]));
    expect(by[2024].agrees).toBe(true);
    expect(by[2025].agrees).toBe(false);
    // COA P2,324,665,545.01 less BLGF P2,305.73M
    expect(by[2025].difference).toBeCloseTo(18_935_545.01, 2);
  });

  it('leaves years BLGF has no figure for unanswered', () => {
    const [first] = compareNta({});
    expect(first.blgfMillions).toBeNull();
    expect(first.agrees).toBeNull();
  });
});

describe('revenueLabel', () => {
  it('uses a plain name, or COA’s label for a line it doesn’t know', () => {
    const line = coaYear(2024)!.revenue.lines[0];
    expect(revenueLabel(line)).toBe('Property taxes');
    expect(revenueLabel({ ...line, id: 'new_line', label: 'New Line' })).toBe(
      'New Line'
    );
  });
});

describe('utilization', () => {
  it('is actual over the final budget', () => {
    expect(utilization({ original: 10, final: 8, actual: 6 })).toBe(0.75);
  });

  it('is null when nothing was budgeted', () => {
    expect(utilization({ original: 0, final: 0, actual: 5 })).toBeNull();
  });
});

const inMillions = (pesos: number) => Math.round(pesos / 100_000) / 10;

describe('spending by type', () => {
  it('adds up to the year’s total appropriations', () => {
    for (const y of coaYears) {
      expect(mismatches(y.appropriations.total, spendingByType(y))).toEqual([]);
    }
  });

  it('keeps carried-over capital apart from this year’s', () => {
    const types = spendingByType(coaYear(2025)!).map(r => r.type);
    expect(types).toContain('capital_outlay');
    expect(types).toContain('capital_outlay_continuing');
  });
});

describe('spending change from the year before', () => {
  it('is null for the first audited year', () => {
    expect(spendingChange(coaYears[0])).toBeNull();
  });

  it('puts 2024 to 2025’s growth in running costs, not projects', () => {
    const change = spendingChange(coaYear(2025)!)!;
    expect(change.from).toBe(2024);
    expect(change.largest.type).toBe('mooe');
    // MOOE: about P5,225M to P6,226M.
    expect(inMillions(change.largest.change)).toBe(1000.2);
    const carried = change.rows.find(
      r => r.type === 'capital_outlay_continuing'
    )!;
    expect(carried.change).toBeLessThan(0);
    // Total obligations: about P9,919.6M to P10,839.5M.
    expect(inMillions(change.total.change)).toBe(919.9);
  });

  it('has rows that add up to the totals', () => {
    for (const y of coaYears.slice(1)) {
      const change = spendingChange(y)!;
      const sum = change.rows.reduce((s, r) => s + r.change, 0);
      expect(sum).toBeCloseTo(change.total.change, 2);
      expect(change.total.after).toBeCloseTo(y.appropriations.total.actual, 2);
    }
  });
});

describe('a sector by expense class', () => {
  it('splits General Public Services and adds up to its sector total', () => {
    for (const y of coaYears) {
      const rows = sectorByClass(y, 'general_public_services');
      expect(rows.map(r => r.class)).toEqual([
        'personnel_services',
        'mooe',
        'capital_outlay',
      ]);
      const total = sectorSummary(y).find(
        s => s.sector === 'general_public_services'
      )!;
      expect(mismatches(total, rows)).toEqual([]);
    }
  });

  it('is empty for a sector that isn’t there', () => {
    expect(sectorByClass(coaYears[0], 'no_such_sector')).toEqual([]);
  });
});

describe('unused budget', () => {
  it('matches the checklist’s 2025 figures', () => {
    const unused = unusedBudget(coaYear(2025)!);
    // P2.95B of this year's budget unused; carried-over capital 3% used.
    expect(Math.round(unused.current / 10_000_000) / 100).toBe(2.95);
    expect(Math.round((1 - unused.continuingShare!) * 100)).toBe(3);
  });
});
