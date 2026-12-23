import { describe, expect, it } from 'vitest';

import { coaYear } from './coaBudgetVsActual';
import localFigures from './full-disclosure/local_figures.json';
import reportsFile from './full-disclosure/reports.json';
import {
  FundUtilizationForm,
  centavos,
  cityForms,
  formProblems,
  pesos,
} from './fundForms';

describe('centavos and pesos', () => {
  it('round-trips exact amounts', () => {
    expect(centavos('790099797.83')).toBe(79009979783n);
    expect(pesos(79009979783n)).toBe('790099797.83');
    expect(pesos(5n)).toBe('0.05');
    expect(pesos(-150n)).toBe('-1.50');
  });

  it('refuses anything that is not pesos to the centavo', () => {
    expect(() => centavos('1,000.00')).toThrow();
    expect(() => centavos('1000')).toThrow();
    expect(() => centavos('-')).toThrow();
  });
});

describe('formProblems', () => {
  const ldrrmf = cityForms.find(
    f => f.id === 'ldrrmf-2025-Q4'
  ) as FundUtilizationForm;

  it('catches a one-centavo typo in a line', () => {
    const typo: FundUtilizationForm = structuredClone(ldrrmf);
    typo.utilization[0].amounts = {
      mitigation: '12883296.48',
      total: '12883296.48',
    };
    expect(formProblems(typo)).toEqual([
      'Total utilization, mitigation: form prints 363078527.02, lines add up to 363078527.03',
      'Total utilization, total: form prints 548133512.82, lines add up to 548133512.83',
    ]);
  });

  it('catches a line whose Total disagrees with its columns', () => {
    const typo: FundUtilizationForm = structuredClone(ldrrmf);
    typo.sources[0].amounts.total = '617100000.01';
    expect(formProblems(typo)).toContain(
      'Current Appropriations (row total): form prints 617100000.01, lines add up to 617100000.00'
    );
  });

  it('catches an unknown group and a malformed amount', () => {
    const typo: FundUtilizationForm = structuredClone(ldrrmf);
    typo.utilization[0].group = 'misc';
    expect(formProblems(typo)).toContain(
      'Training Expense: unknown group "misc"'
    );
    typo.utilization[1].amounts.total = '1,720,000.00';
    expect(formProblems(typo)).toEqual([
      'Food Supplies Expenses: "1,720,000.00" in total is not an amount',
    ]);
  });
});

describe('the transcribed forms', () => {
  const reports = (
    reportsFile as unknown as {
      reports: { id: string; assets: { sha256: string }[] }[];
    }
  ).reports;

  it.each(cityForms.map(f => [f.id, f] as const))('%s adds up', (_, form) => {
    expect(formProblems(form)).toEqual([]);
  });

  it.each(cityForms.map(f => [f.id, f] as const))(
    '%s is a file the city posted',
    (_, form) => {
      const report = reports.find(r => r.id === form.source.report_id);
      expect(report, 'report id not in reports.json').toBeDefined();
      for (const sha of [
        form.source.sha256,
        ...(form.source.more_pages_sha256 ?? []),
      ]) {
        expect(report!.assets.map(a => a.sha256)).toContain(sha);
      }
    }
  );

  it('has unique ids', () => {
    const ids = cityForms.map(f => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("agrees with the archive's totals for the same form", () => {
    const rows = (
      localFigures as {
        rows: {
          source_sha256: string;
          available: string | null;
          utilized: string | null;
          balance: string | null;
        }[];
      }
    ).rows;
    for (const form of cityForms) {
      if (form.kind !== 'fund_utilization') continue;
      const row = rows.find(r => r.source_sha256 === form.source.sha256);
      if (!row) continue;
      expect(form.totals.available.total, form.id).toBe(row.available);
      expect(form.totals.utilized.total, form.id).toBe(row.utilized);
      expect(form.totals.balance.total, form.id).toBe(row.balance);
    }
  });

  it('matches COA where they measure the same thing', () => {
    // The 2026 budget form's 2024 actuals are COA's 2024 obligations, and its
    // 2025 totals are COA's 2025 budget, for the funds set aside by law.
    const budget = cityForms.find(f => f.id === 'budget-2026-proposed')!;
    if (budget.kind !== 'budget_summary') throw new Error('wrong kind');
    const coa = (year: number, sector: string, field: 'final' | 'actual') =>
      pesos(
        coaYear(year)!
          .appropriations.current.lines.filter(l => l.sector === sector)
          .reduce((sum, l) => sum + BigInt(Math.round(l[field] * 100)), 0n)
      );
    for (const sector of ['ldrrmf', 'development_fund']) {
      const line = budget.lines.find(l => l.group === sector)!.amounts;
      expect(line.past_year_actual, sector).toBe(coa(2024, sector, 'actual'));
      expect(line.current_year_total, sector).toBe(coa(2025, sector, 'final'));
    }
  });
});
