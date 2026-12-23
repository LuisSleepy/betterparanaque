import { describe, expect, it } from 'vitest';

import {
  AuditedYear,
  CityBudgetYear,
  Figure,
  amountOf,
  cityBudget,
  cityBudgetYear,
  sourceOf,
} from './cityBudget';
import { buildCityBudget } from './cityBudgetBuild';
import { CITY_BUDGET_YEARS, cityBudgetInputs } from './cityBudgetInputs';
import { centavos } from './fundForms';

/** Every figure in a year, with where it sits. */
function figures(y: CityBudgetYear): [string, Figure][] {
  const out: [string, Figure][] = Object.entries(y.summary)
    .filter((e): e is [string, Figure] => e[1] !== null)
    .map(([k, f]) => [`summary.${k}`, f]);
  for (const s of y.services) {
    for (const k of ['budget', 'used', 'paid'] as const) {
      if (s[k]) out.push([`services.${s.id}.${k}`, s[k]!]);
    }
    for (const c of s.classes ?? []) {
      out.push([`services.${s.id}.${c.id}.budget`, c.budget]);
      out.push([`services.${s.id}.${c.id}.used`, c.used]);
    }
  }
  for (const f of y.funds) {
    for (const k of ['budget', 'used', 'available'] as const) {
      if (f[k]) out.push([`funds.${f.id}.${k}`, f[k]!]);
    }
  }
  return out;
}

describe('city-budget.json', () => {
  it('is up to date: run `npm run city-budget:build` after changing an input', () => {
    expect(cityBudget).toEqual(
      JSON.parse(JSON.stringify(buildCityBudget(cityBudgetInputs)))
    );
  });

  it('covers 2022 to 2026: audited years from COA, the rest so far', () => {
    expect(cityBudget.years.map(y => [y.year, y.status])).toEqual([
      [2022, 'audited'],
      [2023, 'audited'],
      [2024, 'audited'],
      [2025, 'audited'],
      [2026, 'so_far'],
    ]);
    expect(CITY_BUDGET_YEARS).toEqual([2022, 2023, 2024, 2025, 2026]);
  });

  describe('audited years', () => {
    const audited = cityBudget.years.filter(
      (y): y is AuditedYear => y.status === 'audited'
    );

    it("collected less used, less earlier budgets' spending, is COA's surplus", () => {
      for (const y of audited) {
        const coa = cityBudgetInputs.coaYears.find(c => c.year === y.year)!;
        const { collected, used, used_earlier_budgets } = y.summary;
        expect(
          centavos(collected.amount) -
            centavos(used.amount) -
            centavos(used_earlier_budgets.amount),
          String(y.year)
        ).toBe(BigInt(Math.round(coa.surplus.actual * 100)));
      }
    });

    it('splits each service into kinds of spending that add up to it', () => {
      for (const y of audited) {
        for (const s of y.services) {
          const where = `${y.year} ${s.id}`;
          expect(s.classes?.length, where).toBeGreaterThan(0);
          for (const key of ['budget', 'used'] as const) {
            const sum = s.classes!.reduce(
              (t, c) => t + centavos(c[key].amount),
              0n
            );
            expect(sum, `${where} ${key}`).toBe(centavos(s[key]!.amount));
          }
        }
      }
    });

    it('has the Special Health Fund only where Annex E does (2025), under Health', () => {
      for (const y of audited) {
        const shf = y.funds.find(f => f.id === 'shf');
        if (y.year < 2025) {
          expect(shf, String(y.year)).toBeUndefined();
          continue;
        }
        expect(shf?.included_in_service).toBe('health');
      }
      const shf2025 = cityBudgetYear(2025)!.funds.find(f => f.id === 'shf')!;
      expect(shf2025.budget?.amount).toBe('37221228.00');
      expect(shf2025.used?.amount).toBe('19134860.05');
    });
  });

  it('lists the checks that disagree before the ones that agree', () => {
    for (const y of cityBudget.years) {
      const agrees = y.checks.map(c => c.agrees);
      const firstAgreeing = agrees.indexOf(true);
      if (firstAgreeing === -1) continue;
      expect(agrees.slice(firstAgreeing), String(y.year)).not.toContain(false);
    }
  });

  describe('the SEF: COA against the city form', () => {
    it("splits the form's used into this year's budget and earlier budgets, and calls its available income", () => {
      for (const year of [2024, 2025]) {
        const b = cityBudgetYear(year)!.funds.find(
          f => f.id === 'sef'
        )!.breakdown!;
        expect(b.available_is, String(year)).toBe('income');
        const { this_year, earlier_budgets } = b.used_from!;
        expect(centavos(this_year) + centavos(earlier_budgets)).toBe(
          centavos(b.used)
        );
      }
      const ldrrmf = cityBudgetYear(2025)!.funds.find(f => f.id === 'ldrrmf')!;
      expect(ldrrmf.breakdown!.available_is).toBe('appropriations');
    });

    it("says the 2025 gap is earlier budgets' spending, and the income agrees", () => {
      const checks = cityBudgetYear(2025)!.checks;
      const used = checks.find(c =>
        c.what.startsWith('Special Education Fund used: COA')
      )!;
      expect(used.detail).toContain(
        "it also counts ₱19,338,226.06 spent from earlier years' budgets, which COA reports separately (COA: ₱19,338,226.06). Leave that out and the form's 2025 spending is ₱1,181,968,112.40, ₱0.02 more than COA."
      );
      const income = checks.find(c =>
        c.what.startsWith('Special Education Fund income')
      )!;
      expect(income.agrees).toBe(true);
      expect(income.detail).toContain('₱1,186,632,608.80');
    });
  });

  describe("the disaster fund's sources of money", () => {
    const breakdowns = cityBudget.years.flatMap(y =>
      y.funds
        .filter(f => f.id === 'ldrrmf' && f.breakdown)
        .map(f => [y.year, f.breakdown!] as const)
    );

    it('is on every disaster fund breakdown, adding up to the form', () => {
      expect(breakdowns.map(([y]) => y)).toEqual([2023, 2024, 2025, 2026]);
      for (const [year, b] of breakdowns) {
        const from = b.money_from!;
        expect(from[0].id, String(year)).toBe('current');
        for (const key of ['available', 'used'] as const) {
          const sum = from.reduce((t, m) => t + centavos(m[key]), 0n);
          expect(sum, `${year} ${key}`).toBe(centavos(b[key]));
        }
        for (const m of from.filter(m => m.years)) {
          const sum = m.years!.reduce((t, x) => t + centavos(x.available), 0n);
          expect(sum, `${year} ${m.id} by year`).toBe(centavos(m.available));
        }
      }
    });

    it('shows 2026: the budget plus 2023-2025 trust fund money, all used from the budget', () => {
      const from = breakdowns.find(([y]) => y === 2026)![1].money_from!;
      expect(from.map(m => [m.id, m.available, m.used])).toEqual([
        ['current', '675000000.00', '353188181.37'],
        ['special_trust', '188605614.82', '0.00'],
      ]);
      expect(from[1].years!.map(y => y.year)).toEqual([2023, 2024, 2025]);
    });

    it('explains the 2023 gap with COA from the form', () => {
      const check = cityBudgetYear(2023)!.checks.find(c =>
        c.what.startsWith('Disaster fund (LDRRMF) used: COA')
      )!;
      expect(check.agrees).toBe(false);
      expect(check.detail).toContain(
        'The form charges ₱294,546,709.84 to the 2023 budget (₱2,635,549.24 less than COA) and ₱19,624,945.60 to earlier budgets still open.'
      );
    });
  });

  describe.each(cityBudget.years.map(y => [y.year, y] as const))(
    '%i',
    (_, year) => {
      it('names a known source for every figure', () => {
        for (const [where, f] of figures(year)) {
          expect(() => sourceOf(f), where).not.toThrow();
        }
        for (const fund of year.funds) {
          if (fund.breakdown)
            expect(() => sourceOf(fund.breakdown!)).not.toThrow();
        }
      });

      it('keeps amounts exact, to the centavo', () => {
        for (const [where, f] of figures(year)) {
          expect(() => centavos(f.amount), where).not.toThrow();
        }
      });

      it('never puts committed and cash figures in the same year', () => {
        const keys = figures(year).map(([where]) => where);
        if (year.status === 'audited') {
          expect(keys.filter(k => k.endsWith('.paid'))).toEqual([]);
          for (const [where, f] of figures(year)) {
            if (where.endsWith('.used'))
              expect(f.basis, where).toBe('obligation');
          }
        } else {
          expect(
            keys.filter(k => k.startsWith('services.') && !k.endsWith('.paid'))
          ).toEqual([]);
          for (const [where, f] of figures(year)) {
            if (where.endsWith('.paid')) expect(f.basis, where).toBe('cash');
          }
        }
      });

      it('gives a reason wherever a fund figure is missing', () => {
        for (const fund of year.funds) {
          if (fund.budget === null || fund.used === null) {
            expect(fund.missing, fund.id).toBeTruthy();
          }
          if (!fund.breakdown)
            expect(fund.breakdown_missing, fund.id).toBeTruthy();
        }
      });

      it('marks rounded BLGF figures as rounded', () => {
        for (const [where, f] of figures(year)) {
          const blgf = sourceOf(f).kind === 'blgf_sre';
          expect(f.rounded_to !== undefined, where).toBe(blgf);
        }
      });

      it('explains every disagreement between sources', () => {
        for (const c of year.checks) {
          if (!c.agrees) expect(c.detail.length, c.what).toBeGreaterThan(80);
        }
      });
    }
  );

  it('matches the figures in the approved design', () => {
    const y2025 = cityBudgetYear(2025)!;
    expect(y2025.summary).toMatchObject({
      budget: { amount: '13710221228.00', basis: 'appropriation' },
      used: { amount: '10764756666.67', basis: 'obligation' },
      collected: { amount: '11264477548.42' },
    });
    const ldrrmf = y2025.funds.find(f => f.id === 'ldrrmf')!;
    expect(ldrrmf.used?.amount).toBe('548133512.82');
    expect(ldrrmf.breakdown).toMatchObject({
      available: '790099797.83',
      used: '548133512.82',
      balance: '241966285.01',
    });

    const y2026 = cityBudgetYear(2026)!;
    expect(y2026.status === 'so_far' && y2026.as_of).toBe('Q3');
    expect(y2026.summary).toMatchObject({
      budget: { amount: '13500000000.00', scope: 'general_fund' },
      paid: { amount: '4986110000.00', basis: 'cash', rounded_to: '10000' },
      collected: { amount: '9904720000.00', basis: 'cash' },
    });
  });

  it('breaks a fund down into groups that add up to what was used', () => {
    for (const year of cityBudget.years) {
      for (const fund of year.funds) {
        const b = fund.breakdown;
        if (!b) continue;
        const sum = (xs: { used: string }[]) =>
          xs.reduce((s, x) => s + centavos(x.used), 0n);
        expect(sum(b.groups), `${year.year} ${fund.id}`).toBe(centavos(b.used));
        expect(sum(b.parts), `${year.year} ${fund.id}`).toBe(centavos(b.used));
        expect(centavos(b.available) - centavos(b.used)).toBe(
          centavos(b.balance)
        );
      }
    }
  });

  it("gives the SEF COA's Annex E figures in audited years, as part of Education", () => {
    const expected = {
      2024: { budget: '1287210750.82', used: '963717145.03' },
      2025: { budget: '1331000000.00', used: '1181968112.38' },
    };
    for (const [year, want] of Object.entries(expected)) {
      const y = cityBudgetYear(Number(year))!;
      const sef = y.funds.find(f => f.id === 'sef')!;
      expect(sef.budget?.amount, year).toBe(want.budget);
      expect(sef.used?.amount, year).toBe(want.used);
      expect(sef.missing).toBeUndefined();
      expect(sef.included_in_service).toBe('education');
      expect(y.services.map(s => s.id)).toContain('education');
      const check = y.checks.find(c => c.what.includes('COA (Annex E)'));
      expect(check, year).toBeDefined();
    }
    // 2024's form differs from COA on two subtotals, 2025's by two centavos.
    const detail = (year: number) =>
      cityBudgetYear(year)!.checks.find(c => c.what.includes('COA (Annex E)'))!
        .detail;
    expect(detail(2024)).toContain('₱404,872,846.98');
    expect(detail(2025)).toContain('₱619,158,018.66');
  });

  it("checks the city's two 2026 SEF reports against each other", () => {
    const y2026 = cityBudgetYear(2026)!;
    const sef = y2026.funds.find(f => f.id === 'sef')!;
    // The breakdown comes from the year-to-date form, not a quarter's report.
    expect(sef.breakdown?.form_id).toBe('sef-2026-Q3');
    const check = y2026.checks.find(c =>
      c.what.startsWith('Special Education Fund used')
    );
    expect(check?.agrees).toBe(false);
    expect(check?.detail).toContain('₱787,637,861.17');
    expect(check?.detail).toContain('₱31,311,949.09 more');
  });

  describe("the city's reports linked from each fund", () => {
    const postedFiles = new Set(
      cityBudgetInputs.reports.flatMap(r => r.assets.map(a => a.sha256))
    );

    it('accounts for every quarter, posted or not', () => {
      for (const year of cityBudget.years) {
        const through = year.status === 'so_far' ? year.as_of : 'Q4';
        const quarters = ['Q1', 'Q2', 'Q3', 'Q4'].slice(
          0,
          ['Q1', 'Q2', 'Q3', 'Q4'].indexOf(through) + 1
        );
        for (const fund of year.funds) {
          const reports = fund.city_reports;
          if (fund.id === 'senior_citizens_and_pwd' || fund.id === 'shf') {
            expect(reports).toBeUndefined();
            continue;
          }
          expect(reports, `${year.year} ${fund.id}`).toBeDefined();
          const seen = new Set([
            ...reports!.posted.map(r => r.period),
            ...reports!.not_posted,
          ]);
          expect([...seen].sort(), `${year.year} ${fund.id}`).toEqual(quarters);
          for (const r of reports!.posted) {
            expect(reports!.not_posted).not.toContain(r.period);
          }
        }
      }
    });

    it('links only files the city posted, on its own site', () => {
      for (const year of cityBudget.years) {
        for (const fund of year.funds) {
          for (const r of fund.city_reports?.posted ?? []) {
            expect(r.files.length, r.title).toBeGreaterThan(0);
            for (const f of r.files) {
              expect(postedFiles.has(f.sha256), f.url).toBe(true);
              expect(f.url).toMatch(/^https:\/\/paranaque\.gov\.ph\//);
            }
          }
        }
      }
    });

    it('names the quarters the city never posted', () => {
      const notPosted = (year: number, id: string) =>
        cityBudgetYear(year)!.funds.find(f => f.id === id)!.city_reports!
          .not_posted;
      expect(notPosted(2024, 'ldrrmf')).toEqual(['Q2', 'Q3']);
      expect(notPosted(2024, 'development_fund')).toEqual(['Q4']);
      expect(notPosted(2025, 'development_fund')).toEqual([]);
    });
  });

  it('reads amounts as numbers for display', () => {
    expect(amountOf({ amount: '548133512.82' })).toBe(548133512.82);
  });
});
