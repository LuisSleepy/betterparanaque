import { describe, expect, it } from 'vitest';

import {
  BudgetAmounts,
  coaBudgetVsActual,
  coaYear,
  coaYears,
  compareNta,
  correctFromAnnex,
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
      expect(y.source.annex_sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});

describe('Annex E: the statement by fund', () => {
  const cents = (n: number) => Math.round(n * 100);
  const sum = (xs: BudgetAmounts[], col: keyof BudgetAmounts) =>
    xs.reduce((s, x) => s + cents(x[col]), 0);

  it('splits every year into the General Fund and the SEF, plus the health fund from 2025', () => {
    for (const y of coaYears) {
      expect(y.funds.map(f => f.fund)).toEqual(
        y.year >= 2025
          ? ['general_fund', 'special_education_fund', 'special_health_fund']
          : ['general_fund', 'special_education_fund']
      );
    }
  });

  it('adds up to the statement for the whole city', () => {
    for (const y of coaYears) {
      for (const col of ['original', 'final', 'actual'] as const) {
        expect(
          sum(
            y.funds.map(f => f.appropriations.total),
            col
          ),
          `${y.year} ${col}`
        ).toBe(cents(y.appropriations.total[col]));
        expect(
          sum(
            y.funds.map(f => f.revenue.totals.all),
            col
          ),
          `${y.year} ${col}`
        ).toBe(cents(y.revenue.totals.all[col]));
      }
    }
  });

  it('takes 2023’s misplaced lines from Annex E and records each change', () => {
    // 2023: the statement for the whole city prints ₱72.45M of General Public
    // Services salaries as senior citizens' salaries (₱17.52M) and National
    // Wealth running costs (₱54.93M), and National Wealth's own ₱0.75M a line
    // lower, as capital outlay. Annex E has them where they belong, and the
    // totals agree.
    const y2023 = coaYears.find(y => y.year === 2023)!;
    const line = (sector: string, cls: string) =>
      y2023.appropriations.current.lines.find(
        l => l.sector === sector && l.class === cls
      );
    expect(line('general_public_services', 'personnel_services')?.final).toBe(
      1_131_006_569.14
    );
    expect(
      line('senior_citizens_and_pwd', 'personnel_services')
    ).toBeUndefined();
    expect(line('national_wealth', 'mooe')?.final).toBe(745_924.4);
    expect(line('national_wealth', 'capital_outlay')).toBeUndefined();
    expect(
      y2023.corrections?.map(c => `${c.sector}/${c.class}`).sort()
    ).toEqual([
      'general_public_services/personnel_services',
      'national_wealth/capital_outlay',
      'national_wealth/mooe',
      'senior_citizens_and_pwd/personnel_services',
    ]);
    // The corrections explain every Annex E check, and the totals don't move.
    expect(y2023.checks.filter(c => c.where.startsWith('Annex E:'))).toEqual(
      []
    );
    for (const col of ['original', 'final', 'actual'] as const) {
      expect(sum(y2023.appropriations.current.lines, col), col).toBe(
        cents(y2023.appropriations.current.total[col])
      );
    }
  });

  it('leaves the other years as COA printed them', () => {
    const raw = coaBudgetVsActual.years;
    for (const y of coaYears.filter(y => y.year !== 2023)) {
      expect(y.corrections, String(y.year)).toEqual([]);
      expect(y.appropriations).toEqual(
        raw.find(r => r.year === y.year)!.appropriations
      );
      expect(y.checks.filter(c => c.where.startsWith('Annex E:'))).toEqual([]);
    }
  });

  it('changes nothing when the funds’ totals disagree with the statement', () => {
    const y2023 = coaBudgetVsActual.years.find(y => y.year === 2023)!;
    const off = {
      ...y2023,
      funds: y2023.funds.slice(0, 1), // the SEF left out
    };
    const result = correctFromAnnex(off);
    expect(result.corrections).toEqual([]);
    expect(result.appropriations).toEqual(y2023.appropriations);
  });

  it('gives the SEF the figures the city’s 2025 form also gives', () => {
    const sef = coaYears
      .find(y => y.year === 2025)!
      .funds.find(f => f.fund === 'special_education_fund')!;
    expect(sef.appropriations.current.total.final).toBe(1_331_000_000);
    expect(sef.appropriations.total.actual).toBeCloseTo(1_201_306_338.44, 2);
    expect(sef.revenue.totals.all.actual).toBeCloseTo(1_186_632_608.8, 2);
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
