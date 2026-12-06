import { describe, expect, it } from 'vitest';

import {
  balanceGrowth,
  committedVsPaid,
  fourthQuarterShare,
  fourthQuarterShares,
  quarterlySpending,
  treasuryBridge,
  yearStartGap,
  yearStartGaps,
} from './blgfCash';
import { coaYear, coaYears } from './coaBudgetVsActual';

const inMillions = (pesos: number) => Math.round(pesos / 10_000) / 100;
const cash = (s: { operating: number; capital: number }) =>
  s.operating + s.capital;

describe('quarterly spending', () => {
  it('splits a complete year into four quarters that add up', () => {
    const s = quarterlySpending(2024)!;
    expect(s.periods.map(p => p.label)).toEqual(['Q1', 'Q2', 'Q3', 'Q4']);
    expect(s.periods[3].months).toBe('October to December');
    expect(s.fullYear).toBe(true);
    const sum = s.periods.reduce((t, p) => t + cash(p), 0);
    expect(sum).toBeCloseTo(cash(s.total), 2);
  });

  it('merges a quarter with a note into the next one', () => {
    for (const year of [2018, 2022]) {
      const s = quarterlySpending(year)!;
      expect(s.periods.map(p => p.label)).toEqual(['Q1', 'Q2', 'Q3–Q4']);
      expect(s.periods[2].months).toBe('July to December');
      expect(s.skipped.map(k => k.period)).toEqual([`Q3-${year}`]);
      // Merged, no quarter can go negative.
      for (const p of s.periods) {
        expect(p.operating).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('covers a year BLGF has only in part', () => {
    const s = quarterlySpending(2026)!;
    expect(s.periods.map(p => p.label)).toEqual(['Q1–Q3']);
    expect(s.periods[0].months).toBe('January to September');
    expect(s.fullYear).toBe(false);
  });

  it('is null for a year BLGF doesn’t have', () => {
    expect(quarterlySpending(2001)).toBeNull();
  });
});

describe('fourth-quarter share', () => {
  it('measures how much went out in October to December', () => {
    expect(
      Math.round(fourthQuarterShare(quarterlySpending(2024)!)! * 100)
    ).toBe(49);
    expect(
      Math.round(fourthQuarterShare(quarterlySpending(2025)!)! * 100)
    ).toBe(24);
  });

  it('has no share when Q4 can’t be told apart or the year isn’t over', () => {
    expect(fourthQuarterShare(quarterlySpending(2022)!)).toBeNull();
    const shares = fourthQuarterShares();
    expect(shares.find(s => s.year === 2018)?.share).toBeNull();
    expect(shares.some(s => s.year === 2026)).toBe(false);
  });
});

describe('year-start gap', () => {
  it('is zero while BLGF carried the balance over (to 2013)', () => {
    const early = yearStartGaps().filter(g => g.year <= 2013);
    expect(early.length).toBeGreaterThan(0);
    for (const g of early) expect(g.gap).toBe(0);
  });

  it('is positive in every year from 2014', () => {
    const late = yearStartGaps().filter(g => g.year >= 2014);
    for (const g of late) expect(g.gap).toBeGreaterThan(0);
  });

  it('matches the checklist’s 2025 figures', () => {
    const g = yearStartGap(2025)!;
    expect(inMillions(g.beginning)).toBe(8882.03);
    expect(inMillions(g.previousEnd)).toBe(7855.22);
    expect(inMillions(g.gap)).toBe(1026.81);
  });
});

describe('Treasury Balance bridge', () => {
  it('adds up to BLGF’s year-end balance, to its rounding', () => {
    for (const y of coaYears) {
      const b = treasuryBridge(y.year)!;
      const sum =
        b.previousEnd +
        b.yearStartGap +
        b.netChange +
        b.earlierBills +
        b.carriedOver;
      expect(Math.abs(sum - b.end)).toBeLessThan(20_000);
    }
  });

  it('is null without the year before', () => {
    expect(treasuryBridge(2009)).toBeNull();
  });
});

describe('balance growth', () => {
  it('puts most of 2021 to 2025’s growth on year-start gaps', () => {
    const g = balanceGrowth(2021, 2025)!;
    expect(inMillions(g.change)).toBe(7938.83);
    expect(inMillions(g.fromGaps)).toBe(6328.63);
  });

  it('is null for an empty or unknown range', () => {
    expect(balanceGrowth(2025, 2025)).toBeNull();
    expect(balanceGrowth(2001, 2005)).toBeNull();
  });
});

describe('committed vs paid', () => {
  it('splits COA’s obligations into operating and capital that add up', () => {
    for (const y of coaYears) {
      const c = committedVsPaid(y)!;
      expect(cash(c.committed)).toBeCloseTo(y.appropriations.total.actual, 2);
    }
  });

  it('matches BLGF’s 2025 cash figures', () => {
    const c = committedVsPaid(coaYear(2025)!)!;
    expect(inMillions(c.paid.operating)).toBe(5385.7);
    expect(inMillions(c.paid.capital)).toBe(927.84);
    expect(inMillions(c.earlierBills)).toBe(2134.39);
  });
});
