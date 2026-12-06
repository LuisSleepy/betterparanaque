/**
 * Cash figures from BLGF's Statement of Receipts and Expenditures, reshaped
 * for the Budget vs Actual page: spending per quarter, the Treasury Balance
 * step by step, and cash paid against what COA says was committed.
 *
 * BLGF publishes year-to-date figures in millions of pesos; everything here
 * is in pesos, like the COA figures it sits beside.
 */
import budgetData from './budgetData';
import { CoaYear, spendingByType } from './coaBudgetVsActual';

import { FinancialQuarter } from '@/types/budgetTypes';

const MILLION = 1_000_000;

const yearOf = (period: string) => Number(period.slice(3));
const quarterOf = (period: string) => Number(period.slice(1, 2));

const MONTH_FROM = ['', 'January', 'April', 'July', 'October'];
const MONTH_TO = ['', 'March', 'June', 'September', 'December'];

export interface CashSpending {
  /** Current operating expenditures: salaries, running costs, interest. */
  operating: number;
  /** Capital investment: buildings, roads, equipment. */
  capital: number;
}

const yearToDate = (q: FinancialQuarter): CashSpending => ({
  operating:
    q.current_operating_expenditures.total_current_operating_expenditures *
    MILLION,
  capital:
    q.non_operating_expenditures.capital_investment_expenditures
      .total_capital_investment_expenditures * MILLION,
});

export interface SpendingPeriod extends CashSpending {
  fromQuarter: number;
  toQuarter: number;
  /** "Q2", or "Q3–Q4" when a quarter had to be merged into the next. */
  label: string;
  /** "April to June" */
  months: string;
}

export interface QuarterlySpending {
  year: number;
  periods: SpendingPeriod[];
  total: CashSpending;
  /** True when the figures reach December. */
  fullYear: boolean;
  /** Quarters left out because BLGF's figures for them carry a note. */
  skipped: { period: string; note: string }[];
}

/**
 * Cash spent in each quarter of a year, worked out from BLGF's year-to-date
 * figures (each quarter less the one before). A quarter with a note (such as
 * Q3 2018 or Q3 2022) can't be trusted on its own, so it is merged into the
 * next quarter; so is a quarter BLGF hasn't published.
 */
export function quarterlySpending(
  year: number,
  quarters: FinancialQuarter[] = budgetData
): QuarterlySpending | null {
  const inYear = quarters
    .filter(q => yearOf(q.period) === year)
    .sort((a, b) => quarterOf(a.period) - quarterOf(b.period));
  const usable = inYear.filter(q => !q.note);
  if (usable.length === 0) return null;

  const periods: SpendingPeriod[] = [];
  let previous: CashSpending = { operating: 0, capital: 0 };
  let previousQuarter = 0;
  for (const q of usable) {
    const toQuarter = quarterOf(q.period);
    const fromQuarter = previousQuarter + 1;
    const current = yearToDate(q);
    periods.push({
      fromQuarter,
      toQuarter,
      label:
        fromQuarter === toQuarter
          ? `Q${toQuarter}`
          : `Q${fromQuarter}–Q${toQuarter}`,
      months: `${MONTH_FROM[fromQuarter]} to ${MONTH_TO[toQuarter]}`,
      operating: current.operating - previous.operating,
      capital: current.capital - previous.capital,
    });
    previous = current;
    previousQuarter = toQuarter;
  }
  return {
    year,
    periods,
    total: previous,
    fullYear: previousQuarter === 4,
    skipped: inYear
      .filter(q => q.note)
      .map(q => ({ period: q.period, note: q.note! })),
  };
}

const cash = (s: CashSpending) => s.operating + s.capital;

/**
 * Share of a year's cash spending that went out in October to December, or
 * null when Q4 can't be told apart (the year isn't complete, or Q3 had to be
 * merged into it).
 */
export function fourthQuarterShare(spending: QuarterlySpending): number | null {
  const last = spending.periods[spending.periods.length - 1];
  if (!spending.fullYear || last.fromQuarter !== 4) return null;
  const total = cash(spending.total);
  return total === 0 ? null : cash(last) / total;
}

export interface FourthQuarterShare {
  year: number;
  share: number | null;
}

/**
 * The fourth-quarter share for every complete year BLGF has quarters for,
 * oldest first. A year whose Q3 carries a note has a null share.
 */
export function fourthQuarterShares(
  quarters: FinancialQuarter[] = budgetData
): FourthQuarterShare[] {
  const years = [...new Set(quarters.map(q => yearOf(q.period)))].sort(
    (a, b) => a - b
  );
  return (
    years
      .map(year => quarterlySpending(year, quarters))
      // A year with no quarter before Q4 (2009) has nothing to split.
      .filter(
        (s): s is QuarterlySpending =>
          s !== null && s.fullYear && s.periods.length > 1
      )
      .map(s => ({ year: s.year, share: fourthQuarterShare(s) }))
  );
}

const yearEnd = (year: number, quarters: FinancialQuarter[]) =>
  quarters.find(q => q.period === `Q4-${year}`)?.fund_summary;

/** The latest quarter of a year that has a fund summary. */
const latestFundSummary = (year: number, quarters: FinancialQuarter[]) =>
  quarters
    .filter(q => yearOf(q.period) === year && q.fund_summary)
    .sort((a, b) => quarterOf(b.period) - quarterOf(a.period))[0]?.fund_summary;

export interface YearStartGap {
  year: number;
  /** BLGF's cash balance at the start of the year. */
  beginning: number;
  /** BLGF's Treasury Balance at the end of the year before. */
  previousEnd: number;
  /** beginning less previousEnd: zero when BLGF carries the balance over. */
  gap: number;
}

/**
 * BLGF's balance at the start of a year against its balance at the end of
 * the year before. Until 2013 the two match; from 2014 each year starts
 * higher, and BLGF's file doesn't say why.
 */
export function yearStartGap(
  year: number,
  quarters: FinancialQuarter[] = budgetData
): YearStartGap | null {
  const beginning = latestFundSummary(
    year,
    quarters
  )?.add_cash_balance_beginning;
  const previousEnd = yearEnd(year - 1, quarters)?.fund_cash_balance_end;
  if (beginning === undefined || previousEnd === undefined) return null;
  return {
    year,
    beginning: beginning * MILLION,
    previousEnd: previousEnd * MILLION,
    gap: (beginning - previousEnd) * MILLION,
  };
}

/** Every year with a gap figure, oldest first. */
export function yearStartGaps(
  quarters: FinancialQuarter[] = budgetData
): YearStartGap[] {
  const years = [...new Set(quarters.map(q => yearOf(q.period)))].sort(
    (a, b) => a - b
  );
  return years
    .map(year => yearStartGap(year, quarters))
    .filter((g): g is YearStartGap => g !== null);
}

export interface TreasuryBridge {
  year: number;
  /** End of the year before. */
  previousEnd: number;
  /** Start of this year less the end of the year before. */
  yearStartGap: number;
  /** Cash in less cash out during the year. */
  netChange: number;
  /** Paid on bills from earlier years (a negative number). */
  earlierBills: number;
  /** Kept back for carried-over budgets (a negative number). */
  carriedOver: number;
  /** BLGF's Treasury Balance at the end of the year. */
  end: number;
}

/**
 * How BLGF gets from one year's Treasury Balance to the next. The steps add
 * up to BLGF's figure, to its rounding.
 */
export function treasuryBridge(
  year: number,
  quarters: FinancialQuarter[] = budgetData
): TreasuryBridge | null {
  const fund = yearEnd(year, quarters);
  const gap = yearStartGap(year, quarters);
  if (
    !fund ||
    !gap ||
    fund.net_increase_decrease_in_funds === undefined ||
    fund.less_payment_of_prior_years_accounts_payable === undefined ||
    fund.continuing_appropriation === undefined
  ) {
    return null;
  }
  return {
    year,
    previousEnd: gap.previousEnd,
    yearStartGap: gap.gap,
    netChange: fund.net_increase_decrease_in_funds * MILLION,
    earlierBills: -fund.less_payment_of_prior_years_accounts_payable * MILLION,
    carriedOver: -fund.continuing_appropriation * MILLION,
    end: fund.fund_cash_balance_end * MILLION,
  };
}

export interface BalanceGrowth {
  from: number;
  to: number;
  /** Change in the Treasury Balance, end of `from` to end of `to`. */
  change: number;
  /** The part of it that came from year-start gaps. */
  fromGaps: number;
}

/** How much of the balance's growth over a run of years came from year-start gaps. */
export function balanceGrowth(
  from: number,
  to: number,
  quarters: FinancialQuarter[] = budgetData
): BalanceGrowth | null {
  const start = yearEnd(from, quarters)?.fund_cash_balance_end;
  const end = yearEnd(to, quarters)?.fund_cash_balance_end;
  if (start === undefined || end === undefined || to <= from) return null;
  const gaps = [];
  for (let year = from + 1; year <= to; year++) {
    const gap = yearStartGap(year, quarters);
    if (!gap) return null;
    gaps.push(gap.gap);
  }
  return {
    from,
    to,
    change: (end - start) * MILLION,
    fromGaps: gaps.reduce((sum, g) => sum + g, 0),
  };
}

export interface CommittedVsPaid {
  year: number;
  /** COA's obligations: what the city committed against its budgets. */
  committed: CashSpending;
  /** BLGF's cash paid out in the same year. */
  paid: CashSpending;
  /** BLGF's cash paid on bills from earlier years. */
  earlierBills: number;
}

/**
 * What the city committed in a year (COA) against the cash it paid out in
 * that year (BLGF). Compared only as operating and capital spending: COA's
 * special funds (disaster risk reduction, the 20% Development Fund) are
 * spread across BLGF's sectors, so the sectors don't line up.
 */
export function committedVsPaid(
  coa: CoaYear,
  quarters: FinancialQuarter[] = budgetData
): CommittedVsPaid | null {
  const q4 = quarters.find(q => q.period === `Q4-${coa.year}`);
  const bills = q4?.fund_summary?.less_payment_of_prior_years_accounts_payable;
  if (!q4 || bills === undefined) return null;
  const committed = { operating: 0, capital: 0 };
  for (const row of spendingByType(coa)) {
    if (
      row.type === 'capital_outlay' ||
      row.type === 'capital_outlay_continuing'
    ) {
      committed.capital += row.actual;
    } else {
      committed.operating += row.actual;
    }
  }
  return {
    year: coa.year,
    committed,
    paid: yearToDate(q4),
    earlierBills: bills * MILLION,
  };
}
