/**
 * Builds `city-budget/city-budget.json`, the City Budget page's data, from
 * the sources the site already has: COA's audit reports, BLGF's quarterly
 * cash, the archive's Full Disclosure figures, and the city's forms as
 * transcribed in `fund-forms.json`.
 *
 * Run `npm run city-budget:build` after any input changes; a test fails while
 * the checked-in file is out of date. Rules (from the approved design):
 * every figure carries its basis and source; audited years say `used`
 * (committed) and so-far years `paid` (cash); missing is null with a reason,
 * never 0; amounts are exact strings in pesos.
 */
import type { CoaYear, ExpenseClass } from './coaBudgetVsActual';
import {
  type DisclosureQuarter,
  type DisclosureReport,
  QUARTERS,
  cleanTitle,
} from './fullDisclosure';
import {
  BudgetSummaryForm,
  CityForm,
  FORM_GROUPS,
  type FormLine,
  FundUtilizationForm,
  centavos,
  pesos,
} from './fundForms';

// ---------------------------------------------------------------- types

/**
 * How a peso was counted. `appropriation`: budgeted. `obligation`: committed
 * against the budget (COA). `revenue`: income as COA's budget statement
 * counts it. `estimate`: the income the budget expected. `cash`: paid or
 * received (BLGF). `city_form`: as the city's own fund form reports it.
 */
export type Basis =
  | 'appropriation'
  | 'appropriation_proposed'
  | 'obligation'
  | 'revenue'
  | 'estimate'
  | 'cash'
  | 'city_form';

export interface Figure {
  /** Pesos, to the centavo. */
  amount: string;
  basis: Basis;
  /** A key of `sources`. */
  source: string;
  /** Set when the source publishes rounded figures (BLGF: millions). */
  rounded_to?: string;
  /** Set when the figure covers less than the whole city budget. */
  scope?: 'general_fund';
}

export interface Source {
  kind: 'coa_audit' | 'blgf_sre' | 'city_form';
  publisher: string;
  title: string;
  url: string;
  sha256?: string;
  status: 'audited' | 'reported_by_city';
}

export interface Service {
  id: string;
  label: string;
  budget?: Figure;
  used?: Figure;
  paid?: Figure;
  /**
   * Audited years: the service split by kind of spending (COA's expense
   * classes), adding up to the service's budget and used.
   */
  classes?: ServiceClass[];
}

export interface ServiceClass {
  id: ExpenseClass;
  label: string;
  budget: Figure;
  used: Figure;
}

/**
 * Where a fund's money came from, as the city's form lists it: this year's
 * budget, earlier budgets still open, and earlier years' money moved to the
 * disaster trust fund. `used` is what the form's spending lines charge to it.
 */
export interface MoneyFrom {
  id: 'current' | 'continuing' | 'special_trust' | 'transfers';
  label: string;
  available: string;
  used: string;
  /** The trust fund's money by the year it was budgeted. */
  years?: { year: number; available: string }[];
}

export interface Breakdown {
  source: string;
  form_id: string;
  verification: 'transcribed' | 'verified';
  available: string;
  used: string;
  balance: string;
  /**
   * How the fund splits: by column (the disaster fund's 30% and 70%), or, on
   * one-column forms, by the form's printed subtotals (the SEF's salaries,
   * operating costs and capital outlay). Subtotals have no `available`.
   */
  parts: { id: string; label: string; available?: string; used: string }[];
  groups: { id: string; label: string; used: string }[];
  /** Set for forms that list where the money came from (the disaster fund). */
  money_from?: MoneyFrom[];
  /**
   * What the form's "available" is. `appropriations`: money the fund may
   * spend (this year's budget and money carried over), as on the disaster
   * fund's form. `income`: what the fund took in during the year, as on the
   * SEF's form, whose balance is income less spending, not budget left.
   */
  available_is: 'appropriations' | 'income';
  /**
   * Set where the form prints spending from earlier years' budgets apart
   * (the SEF's continuing capital outlay). COA's "used" counts only
   * `this_year`, so this is what separates the card from the form.
   */
  used_from?: { this_year: string; earlier_budgets: string };
}

export interface Fund {
  id: 'ldrrmf' | 'development_fund' | 'sef' | 'shf' | 'senior_citizens_and_pwd';
  label: string;
  budget: Figure | null;
  /** Committed (audited years) or used as the city reports it (so far). */
  used: Figure | null;
  /** What the city's form says was available, carried-over money included. */
  available?: Figure;
  missing?: string;
  breakdown?: Breakdown;
  breakdown_missing?: string;
  /** The city's own reports on this fund for the year, linked as posted. */
  city_reports?: CityReports;
  /** A service in `services` that already includes this fund's money. */
  included_in_service?: string;
}

/** One report the city posted on a fund, with links to its files. */
export interface CityReport {
  period: DisclosureQuarter;
  title: string;
  /** The city's files on paranaque.gov.ph, in page order. */
  files: { url: string; sha256: string; media_type: string }[];
  /** Set when the document prints a different period than the city lists. */
  correction?: string;
}

export interface CityReports {
  /** What these reports are, in plain words. */
  what: string;
  /** Quarter by quarter, through the year's last quarter shown. */
  posted: CityReport[];
  /** Quarters that had ended with no report found on the city's site. */
  not_posted: DisclosureQuarter[];
}

export interface Check {
  what: string;
  agrees: boolean;
  detail: string;
}

interface YearBase {
  year: number;
  period: { from: string; to: string };
  services: Service[];
  funds: Fund[];
  checks: Check[];
}

export interface AuditedYear extends YearBase {
  status: 'audited';
  summary: {
    budget: Figure;
    used: Figure;
    /**
     * Committed in the year against earlier years' budgets still open
     * (continuing appropriations). Collected less `used` less this is COA's
     * budget surplus.
     */
    used_earlier_budgets: Figure;
    collected: Figure;
    income_target: Figure;
  };
}

export interface SoFarYear extends YearBase {
  status: 'so_far';
  /** The latest quarter the year's figures run to. */
  as_of: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  summary: {
    budget: Figure | null;
    paid: Figure;
    collected: Figure;
  };
}

export type CityBudgetYear = AuditedYear | SoFarYear;

export interface CityBudgetFile {
  schema_version: 1;
  title: string;
  currency: 'PHP';
  built_from: string[];
  sources: Record<string, Source>;
  years: CityBudgetYear[];
}

// ---------------------------------------------------------------- inputs

/** One quarter of BLGF's Statement of Receipts and Expenditures (millions). */
export interface BlgfQuarter {
  period: string;
  basis: string;
  preliminary?: boolean;
  source_file?: string;
  current_operating_income: { total_current_operating_income: number };
  total_current_operating_expenditures: {
    general_public_services: number;
    social_services: {
      education_culture_sports_manpower_development: number;
      health_nutrition_population_control: number;
      labor_and_employment: number;
      housing_and_community_development: number;
      social_services_and_social_welfare: number;
    };
    economic_services: number;
    debt_service_interest_expense: number;
    total_current_operating_expenditures: number;
  };
  non_operating_expenditures: { total_non_operating_expenditures: number };
}

export interface FundFigureRow {
  fund: string;
  year: number;
  quarter: string;
  form_available: boolean;
  available: string | null;
  utilized: string | null;
  source_report_id: string | null;
  source_sha256: string | null;
}

export interface CityBudgetInputs {
  years: number[];
  coaYears: CoaYear[];
  coaSourceUrl: string;
  blgf: BlgfQuarter[];
  fundFigures: FundFigureRow[];
  reports: DisclosureReport[];
  forms: CityForm[];
}

// ---------------------------------------------------------------- helpers

/** COA's amounts are JSON numbers with centavos; make them exact strings. */
const coaPesos = (n: number) => pesos(BigInt(Math.round(n * 100)));

const sumCoa = (ns: number[]) =>
  pesos(ns.reduce((s, n) => s + BigInt(Math.round(n * 100)), 0n));

/** BLGF publishes millions to two decimals: ₱10,000 precision. */
const blgfPesos = (millions: number) =>
  // Hundredths of a million, times 1,000,000 centavos each.
  pesos(BigInt(Math.round(millions * 100)) * 1_000_000n);

const BLGF_ROUNDING = '10000';

const quarterEndDay: Record<string, string> = {
  Q1: '03-31',
  Q2: '06-30',
  Q3: '09-30',
  Q4: '12-31',
};

const ordinal: Record<string, string> = {
  Q1: '1st',
  Q2: '2nd',
  Q3: '3rd',
  Q4: '4th',
};

/** Plain-language names for COA's sectors, as residents would say them. */
const SERVICE_LABELS: Record<string, string> = {
  general_public_services: 'City hall operations',
  health: 'Health',
  education: 'Education',
  economic_services: 'Economic services (roads, markets)',
  social_welfare: 'Social welfare',
  housing_and_community_development: 'Housing and community',
  labor_and_employment: 'Labor and employment',
  others: 'Other purposes',
  national_wealth: 'Share from national wealth',
  debt_service: 'Debt service',
  capital_spending: 'Capital spending',
};

/** COA sectors shown as special funds rather than services. */
const FUND_SECTORS = new Set([
  'ldrrmf',
  'development_fund',
  'senior_citizens_and_pwd',
]);

const FUND_LABELS: Record<Fund['id'], string> = {
  ldrrmf: 'Disaster fund (LDRRMF)',
  development_fund: '20% Development Fund',
  sef: 'Special Education Fund',
  shf: 'Special Health Fund',
  senior_citizens_and_pwd: 'Senior citizens and PWD',
};

/** COA's expense classes, as residents would say them. */
const CLASS_LABELS: Record<ExpenseClass, string> = {
  personnel_services: 'Salaries and benefits',
  mooe: 'Running costs',
  capital_outlay: 'Buildings, equipment and projects',
  financial_expense: 'Interest and bank charges',
  amortization: 'Loan repayments',
};

const PART_LABELS: Record<string, string> = {
  qrf: 'Quick response (30%)',
  mitigation: 'Prevention and mitigation (70%)',
  ps: 'Salaries and benefits',
  mooe: 'Running costs',
  co: 'Buildings and equipment',
  continuing_co: 'Buildings and equipment from earlier budgets',
};

/**
 * Why a fund has no breakdown of what it was used on, whatever the year.
 * Funds not listed here get their breakdown from the city's quarterly form.
 */
const NO_BREAKDOWN: Partial<Record<Fund['id'], string>> = {
  development_fund:
    "The city reports this fund as a list of projects each quarter, with each project's planned cost and progress, not as spending by category. Each report covers only that quarter's projects, so the reports can't be added up into what the fund was used on.",
  shf: 'The city posts no report for this fund.',
  senior_citizens_and_pwd: 'The city posts no report for this fund.',
};

/** Why a so-far year has no "used" figure for a fund. */
const usedMissing = (id: Fund['id'], year: number): string =>
  id === 'development_fund'
    ? `COA hasn't audited ${year} yet, and the city's reports for this fund list projects, not spending.`
    : id === 'senior_citizens_and_pwd'
      ? `COA hasn't audited ${year} yet, and the city posts no report for this fund.`
      : `No ${year} figures from the city's form yet.`;

/**
 * Explanations for known disagreements between sources, keyed by
 * `<check>-<year>`. The build fails if a disagreement has none.
 */
const EXPLANATIONS: Record<string, string> = {
  'ldrrmf-used-2023':
    'COA counts only what was committed against the 2023 budget, so the spending from earlier budgets makes up most of the difference. Neither report explains why the 2023 budget lines differ.',
  'ldrrmf-used-2024':
    "COA counts only what was committed against the 2024 budget; the trust fund holds earlier years' money that COA keeps outside the year's budget (COA's 2024 notes record the transfer). Neither report explains why the 2024 budget lines differ.",
  'sef-coa-2024':
    "Buildings and equipment, and the money from earlier budgets, agree to the centavo. Neither report explains the difference. The card shows COA's audited figures; the breakdown is the city's form.",
  'sef-coa-2025':
    "Everything else agrees to the centavo. The card shows COA's audited figures; the breakdown is the city's form.",
  'sef-income-2024': 'Neither report explains the one centavo.',
  'sef-reports-2026':
    "36 of the reports' 40 lines agree to the centavo. The consolidated reports are higher on four: other supplies and materials (₱12.11M), demolition and relocation (₱11.20M), other machinery and equipment (₱4.99M) and other operating expenses (₱3.02M). The consolidated reports are headed 'Disbursements/ALOBS', and ALOBS are obligation slips, so they may count money committed but not yet paid out; the city doesn't say. The page uses the year-to-date form.",
};

/**
 * Checks where the sources disagree come first, so readers see what needs
 * explaining before what lines up; otherwise the order is kept.
 */
const discrepanciesFirst = (checks: Check[]): Check[] => [
  ...checks.filter(c => !c.agrees),
  ...checks.filter(c => c.agrees),
];

const formatPeso = (amount: string) =>
  `₱${Number(amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

/**
 * The SEF has two city reports: the year-to-date SEF utilization form and,
 * from 2026, a consolidated report per quarter. Where every quarter of the
 * consolidated report is transcribed, its quarters should add up to the
 * year-to-date form's used figure.
 */
function sefReportsCheck(
  inputs: CityBudgetInputs,
  year: number,
  through: DisclosureQuarter,
  funds: Fund[]
): Check[] {
  const used = funds.find(f => f.id === 'sef')?.breakdown?.used;
  const quarters = QUARTERS.slice(0, QUARTERS.indexOf(through) + 1);
  const byQuarter = quarters.map(q =>
    inputs.forms.find(
      (f): f is FundUtilizationForm =>
        f.kind === 'fund_utilization' &&
        f.basis === 'quarter' &&
        f.fund === 'sef' &&
        f.year === year &&
        f.quarter === q
    )
  );
  if (!used || byQuarter.some(f => !f)) return [];
  const total = pesos(
    byQuarter.reduce((s, f) => s + centavos(f!.totals.utilized.total!), 0n)
  );
  const agrees = total === used;
  const key = `sef-reports-${year}`;
  if (!agrees && !EXPLANATIONS[key]) {
    throw new Error(
      `${key}: the city's SEF reports disagree and no explanation is given`
    );
  }
  const range = `${quarters[0]}–${through}`;
  return [
    {
      what: `${FUND_LABELS.sef} used: the city's year-to-date SEF form and its consolidated SEF reports`,
      agrees,
      detail: agrees
        ? `The year-to-date form and the consolidated reports for ${range} both give ${formatPeso(used)}.`
        : `The year-to-date form gives ${formatPeso(used)}; the consolidated reports for ${range} add up to ${formatPeso(total)}, ${formatPeso(pesos(centavos(total) - centavos(used)))} more. ${EXPLANATIONS[key]}`,
    },
  ];
}

// ---------------------------------------------------------------- sources

class SourceRegistry {
  readonly sources: Record<string, Source> = {};
  constructor(private reports: DisclosureReport[]) {}

  coa(year: CoaYear): string {
    const id = `coa-aar-${year.year}`;
    this.sources[id] ??= {
      kind: 'coa_audit',
      publisher: 'Commission on Audit',
      title: `Annual Audit Report on the City of Parañaque, ${year.year}`,
      url: year.source.zip_url,
      sha256: year.source.zip_sha256,
      status: 'audited',
    };
    return id;
  }

  blgf(q: BlgfQuarter): string {
    const [quarter, year] = q.period.split('-');
    const id = `blgf-sre-${year}-${quarter.toLowerCase()}`;
    this.sources[id] ??= {
      kind: 'blgf_sre',
      publisher: 'Bureau of Local Government Finance',
      title: `Statement of Receipts and Expenditures, ${ordinal[quarter]} quarter ${year}`,
      url: 'https://blgf.gov.ph/lgu-fiscal-data/',
      status: 'reported_by_city',
    };
    return id;
  }

  /** A city form, by the checksum of the file. */
  cityForm(id: string, sha256: string): string {
    const report = this.reports.find(r =>
      r.assets.some(a => a.sha256 === sha256)
    );
    if (!report) throw new Error(`${id}: no report has file ${sha256}`);
    const asset = report.assets.find(a => a.sha256 === sha256)!;
    this.sources[id] ??= {
      kind: 'city_form',
      publisher: 'City of Parañaque',
      title: report.title.replace(/^[\s•·\-–]+/, '').trim(),
      url: asset.source_url,
      sha256,
      status: 'reported_by_city',
    };
    return id;
  }
}

// ---------------------------------------------------------------- funds

/** Which of the city's Full Disclosure reports are about each fund. */
const REPORTS_OF: Partial<
  Record<Fund['id'], { what: string; match: (r: DisclosureReport) => boolean }>
> = {
  ldrrmf: {
    what: 'Quarterly report on what the fund was used on (FDP Form 8), year to date.',
    match: r => r.category === 'disaster-risk-reduction-fund',
  },
  sef: {
    what: 'Quarterly report on what the fund was used on (FDP Form 11), year to date; from 2026 also a consolidated SEF report.',
    // The consolidated SEF reports are filed under "other" on the city's site.
    match: r =>
      r.category === 'special-education-fund' ||
      (r.category === 'other' && /\bSEF\b/i.test(r.title)),
  },
  development_fund: {
    what: "Quarterly list of the fund's projects (FDP Form 7), with each project's planned cost and progress. Each report covers only that quarter's projects.",
    match: r => r.category === 'national-tax-allotment',
  },
};

function cityReports(
  id: Fund['id'],
  year: number,
  through: DisclosureQuarter,
  reports: DisclosureReport[]
): CityReports | undefined {
  const spec = REPORTS_OF[id];
  if (!spec) return undefined;
  const quarters = QUARTERS.slice(0, QUARTERS.indexOf(through) + 1);
  const inYear = reports.filter(
    r =>
      r.year === year &&
      spec.match(r) &&
      quarters.includes(r.quarter as DisclosureQuarter)
  );
  const posted = inYear
    .sort(
      (a, b) =>
        quarters.indexOf(a.quarter as DisclosureQuarter) -
          quarters.indexOf(b.quarter as DisclosureQuarter) ||
        a.title.localeCompare(b.title)
    )
    .map(r => ({
      period: r.quarter as DisclosureQuarter,
      title: cleanTitle(r.title),
      files: r.assets
        .filter(a => a.current !== false)
        .map(a => ({
          url: a.source_url,
          sha256: a.sha256,
          media_type: a.media_type,
        })),
      ...(r.correction ? { correction: r.correction.note } : {}),
    }));
  return {
    what: spec.what,
    posted,
    not_posted: quarters.filter(q => !posted.some(r => r.period === q)),
  };
}

function breakdownFrom(form: FundUtilizationForm, source: string): Breakdown {
  const groups = (FORM_GROUPS[form.fund] ?? [])
    .map(g => ({
      id: g.id,
      label: g.label,
      used: pesos(
        form.utilization
          .filter(l => l.group === g.id)
          .reduce((s, l) => s + centavos(l.amounts.total ?? '0.00'), 0n)
      ),
    }))
    .filter(g => g.used !== '0.00')
    .sort((a, b) => Number(centavos(b.used) - centavos(a.used)));

  const columns = Object.keys(form.columns).filter(c => c !== 'total');
  const parts: Breakdown['parts'] = columns.length
    ? columns
        .filter(c => form.totals.available[c] || form.totals.utilized[c])
        .map(c => ({
          id: c,
          label: PART_LABELS[c] ?? form.columns[c],
          available: form.totals.available[c] ?? '0.00',
          used: form.totals.utilized[c] ?? '0.00',
        }))
    : Object.entries(form.section_totals ?? {}).map(([id, subtotal]) => ({
        id,
        label: PART_LABELS[id] ?? form.sections?.[id] ?? id,
        used: subtotal.total!,
      }));

  const moneyFrom = form.fund === 'ldrrmf' ? moneyFromOf(form) : undefined;
  const earlier = form.section_totals?.continuing_co?.total;
  const used = form.totals.utilized.total!;
  return {
    source,
    form_id: form.id,
    verification: form.verification,
    available: form.totals.available.total!,
    used: form.totals.utilized.total!,
    balance: form.totals.balance.total!,
    parts,
    groups,
    ...(moneyFrom ? { money_from: moneyFrom } : {}),
    available_is: availableIs(form),
    ...(earlier
      ? {
          used_from: {
            this_year: pesos(centavos(used) - centavos(earlier)),
            earlier_budgets: earlier,
          },
        }
      : {}),
  };
}

/**
 * The SEF's form lists its receipts (section "Receipt from SEF") where the
 * disaster fund's lists appropriations, so its "available" is income.
 */
function availableIs(form: FundUtilizationForm): Breakdown['available_is'] {
  const income = form.sources.filter(l => /^Receipt/i.test(l.section ?? ''));
  if (income.length && income.length !== form.sources.length) {
    throw new Error(`${form.id}: sources mix receipts and appropriations`);
  }
  return income.length ? 'income' : 'appropriations';
}

const TRUST_FUND_SECTION =
  "Previous Years' Appropriations Transferred to the Special Trust Fund";

/** Which part of the disaster fund's form a "where it came from" line is. */
function moneyFromId(line: FormLine): MoneyFrom['id'] {
  if (line.section === TRUST_FUND_SECTION) return 'special_trust';
  if (line.label === 'Current Appropriations') return 'current';
  if (line.label === 'Continuing Appropriations') return 'continuing';
  if (line.label === 'Transfer/Grants') return 'transfers';
  throw new Error(`Unknown source of money "${line.label}"`);
}

/**
 * The disaster fund's form lists where its money came from (part A) and
 * charges each spending line to one of them (part B: this year's budget,
 * earlier budgets still open, or the trust fund). Both sides must add up to
 * the form's printed totals.
 */
function moneyFromOf(form: FundUtilizationForm): MoneyFrom[] {
  const labels: Record<MoneyFrom['id'], string> = {
    current: `${form.year} budget`,
    continuing: 'Earlier budgets still open',
    special_trust: "Earlier years' money in the disaster trust fund",
    transfers: 'Transfers and grants',
  };
  const ids: MoneyFrom['id'][] = [
    'current',
    'continuing',
    'special_trust',
    'transfers',
  ];
  const sum = (lines: FormLine[]) =>
    lines.reduce((s, l) => s + centavos(l.amounts.total ?? '0.00'), 0n);

  const rows = ids.map(id => {
    const sources = form.sources.filter(l => moneyFromId(l) === id);
    const years = sources
      .filter(l => id === 'special_trust' && l.from_year && l.amounts.total)
      .map(l => ({ year: l.from_year!, available: l.amounts.total! }))
      .sort((a, b) => a.year - b.year);
    return {
      id,
      label: labels[id],
      available: pesos(sum(sources)),
      used: pesos(sum(form.utilization.filter(l => l.section === id))),
      ...(years.length ? { years } : {}),
    };
  });

  const charged = new Set(form.utilization.map(l => l.section));
  for (const section of charged) {
    if (!ids.includes(section as MoneyFrom['id'])) {
      throw new Error(`${form.id}: spending charged to "${section}"`);
    }
  }
  const total = (key: 'available' | 'used') =>
    pesos(rows.reduce((s, r) => s + centavos(r[key]), 0n));
  if (total('available') !== form.totals.available.total) {
    throw new Error(
      `${form.id}: sources of money add up to ${total('available')}, not ${form.totals.available.total}`
    );
  }
  if (total('used') !== form.totals.utilized.total) {
    throw new Error(
      `${form.id}: spending by source adds up to ${total('used')}, not ${form.totals.utilized.total}`
    );
  }
  // The current budget always shows; the rest only when they hold money.
  return rows.filter(
    r => r.id === 'current' || r.available !== '0.00' || r.used !== '0.00'
  );
}

/** The year's last transcribed form for a fund, with its source id. */
function fundForm(
  inputs: CityBudgetInputs,
  sources: SourceRegistry,
  fund: string,
  year: number
) {
  const form = inputs.forms
    .filter(
      (f): f is FundUtilizationForm =>
        f.kind === 'fund_utilization' &&
        f.basis === 'year_to_date' &&
        f.fund === fund &&
        f.year === year
    )
    .sort((a, b) => b.quarter.localeCompare(a.quarter))[0];
  if (!form) return null;
  const source = sources.cityForm(
    `fd-${fund}-${year}-${form.quarter.toLowerCase()}`,
    form.source.sha256
  );
  return { form, source };
}

/** Adds the fund's breakdown (or why there is none) and the city's reports. */
function withBreakdown(
  fund: Fund,
  inputs: CityBudgetInputs,
  sources: SourceRegistry,
  year: number,
  through: DisclosureQuarter
): Fund {
  const reports = cityReports(fund.id, year, through, inputs.reports);
  const withReports = reports ? { ...fund, city_reports: reports } : fund;
  const reason = NO_BREAKDOWN[fund.id];
  if (reason) return { ...withReports, breakdown_missing: reason };
  const found = fundForm(inputs, sources, fund.id, year);
  return found
    ? { ...withReports, breakdown: breakdownFrom(found.form, found.source) }
    : {
        ...withReports,
        breakdown_missing:
          "The city's form for this year isn't transcribed yet.",
      };
}

// ---------------------------------------------------------------- years

/** The SEF's COA figures come from Annex E, which splits the statement by fund. */
function coaSef(coa: CoaYear) {
  return coa.funds?.find(f => f.fund === 'special_education_fund');
}

/** The special funds Annex E splits out, and the service each sits under. */
const ANNEX_FUNDS = {
  sef: { fund: 'special_education_fund', service: 'education' },
  shf: { fund: 'special_health_fund', service: 'health' },
} as const;

/**
 * A special fund's budget and committed spending from Annex E: this year's
 * budget only, like the other funds. COA's statement for the whole city
 * counts the fund under its service (the SEF under Education, the Special
 * Health Fund under Health), so the card says it is part of that service.
 * Null when Annex E has no such fund (the Special Health Fund before 2025).
 */
function annexFund(
  coa: CoaYear,
  id: keyof typeof ANNEX_FUNDS,
  fig: (amount: string, basis: Basis) => Figure
): Fund | null {
  const { fund, service } = ANNEX_FUNDS[id];
  const found = coa.funds?.find(f => f.fund === fund);
  if (!found) return null;
  const current = found.appropriations.current;
  const sectors = new Set(current.lines.map(l => l.sector));
  if (sectors.size !== 1 || !sectors.has(service)) {
    throw new Error(
      `${coa.year}: ${FUND_LABELS[id]} lines are under ${[...sectors].join(', ')}, not only ${service}`
    );
  }
  return {
    id,
    label: FUND_LABELS[id],
    budget: fig(coaPesos(current.total.final), 'appropriation'),
    used: fig(coaPesos(current.total.actual), 'obligation'),
    included_in_service: service,
  };
}

const SEF_PARTS: Record<string, { label: string; class?: string }> = {
  ps: { label: 'salaries and benefits', class: 'personnel_services' },
  mooe: { label: 'running costs', class: 'mooe' },
  co: { label: 'buildings and equipment', class: 'capital_outlay' },
  continuing_co: { label: 'buildings and equipment from earlier budgets' },
};

/**
 * COA's SEF (Annex E) against the city's last SEF form of the year, part by
 * part: the form's subtotals for salaries, running costs, buildings and
 * equipment, and money from earlier budgets.
 */
function sefCoaCheck(
  coa: CoaYear,
  funds: Fund[],
  inputs: CityBudgetInputs
): Check[] {
  const sef = coaSef(coa);
  const formId = funds.find(f => f.id === 'sef')?.breakdown?.form_id;
  const form = inputs.forms.find(
    (f): f is FundUtilizationForm =>
      f.kind === 'fund_utilization' && f.id === formId
  );
  if (!sef || !form?.section_totals) return [];
  const lines = sef.appropriations.current.lines;
  const differ: string[] = [];
  for (const [part, { label, class: cls }] of Object.entries(SEF_PARTS)) {
    const city = form.section_totals[part]?.total;
    if (!city) continue;
    const coaAmount = cls
      ? sumCoa(lines.filter(l => l.class === cls).map(l => l.actual))
      : coaPesos(sef.appropriations.continuing.total.actual);
    if (coaAmount !== city) {
      differ.push(
        `${label}: COA ${formatPeso(coaAmount)}, the city ${formatPeso(city)}`
      );
    }
  }
  const agrees = differ.length === 0;
  const key = `sef-coa-${coa.year}`;
  if (!agrees && !EXPLANATIONS[key]) {
    throw new Error(
      `${key}: COA and the city's SEF form disagree (${differ.join('; ')}) and no explanation is given`
    );
  }

  // Why the card and the form give different totals: COA's "used" is this
  // year's budget only; the form adds what was spent from earlier budgets.
  const coaUsed = coaPesos(sef.appropriations.current.total.actual);
  const coaEarlier = coaPesos(sef.appropriations.continuing.total.actual);
  const formUsed = form.totals.utilized.total!;
  const formEarlier = form.section_totals.continuing_co?.total ?? '0.00';
  const formThisYear = pesos(centavos(formUsed) - centavos(formEarlier));
  const gap = centavos(formThisYear) - centavos(coaUsed);
  const totals =
    formEarlier === '0.00'
      ? `COA gives ${formatPeso(coaUsed)} used and the city's form ${formatPeso(formUsed)}.`
      : `COA gives ${formatPeso(coaUsed)}: what was committed against the ${coa.year} budget. The city's form gives ${formatPeso(formUsed)}, because it also counts ${formatPeso(formEarlier)} spent from earlier years' budgets, which COA reports separately (COA: ${formatPeso(coaEarlier)}). Leave that out and the form's ${coa.year} spending is ${formatPeso(formThisYear)}${gap === 0n ? ', the same as COA' : `, ${formatPeso(pesos(gap < 0n ? -gap : gap))} ${gap < 0n ? 'less' : 'more'} than COA`}.`;
  const checks: Check[] = [
    {
      what: `${FUND_LABELS.sef} used: COA (Annex E) and the city's 4th quarter SEF form`,
      agrees,
      detail: agrees
        ? `${totals} Part by part, they agree to the centavo on salaries, running costs, buildings and equipment, and money from earlier budgets.`
        : `${totals} Part by part, they differ on ${differ.join('; ')}. ${EXPLANATIONS[key]}`,
    },
  ];

  // The form's "available" is the fund's income, which COA also audits.
  if (availableIs(form) === 'income') {
    const coaIncome = coaPesos(sef.revenue.totals.all.actual);
    const formIncome = form.totals.available.total!;
    const same = coaIncome === formIncome;
    const incomeKey = `sef-income-${coa.year}`;
    if (!same && !EXPLANATIONS[incomeKey]) {
      throw new Error(
        `${incomeKey}: COA ${coaIncome}, the city's form ${formIncome}, and no explanation is given`
      );
    }
    checks.push({
      what: `${FUND_LABELS.sef} income: COA (Annex E) and the city's 4th quarter SEF form`,
      agrees: same,
      detail: `${
        same
          ? `COA and the city's form both give ${formatPeso(formIncome)} of income for the year.`
          : `COA gives ${formatPeso(coaIncome)} of income for the year; the city's form ${formatPeso(formIncome)}. ${EXPLANATIONS[incomeKey]}`
      } The form calls this "available", but it is what the fund took in, not its budget (${formatPeso(coaPesos(sef.appropriations.current.total.final))}), so the form's balance is income less everything spent, earlier budgets included.`,
    });
  }
  return checks;
}

function auditedYear(
  coa: CoaYear,
  inputs: CityBudgetInputs,
  sources: SourceRegistry
): AuditedYear {
  const source = sources.coa(coa);
  const fig = (amount: string, basis: Basis): Figure => ({
    amount,
    basis,
    source,
  });
  const lines = coa.appropriations.current.lines;
  const bySector = (sector: string) => lines.filter(l => l.sector === sector);

  const sectors = [...new Set(lines.map(l => l.sector))];
  const services: Service[] = sectors
    .filter(s => !FUND_SECTORS.has(s))
    .map(s => ({
      id: s,
      label: SERVICE_LABELS[s] ?? s,
      budget: fig(sumCoa(bySector(s).map(l => l.final)), 'appropriation'),
      used: fig(sumCoa(bySector(s).map(l => l.actual)), 'obligation'),
      classes: bySector(s)
        .filter(l => l.final !== 0 || l.actual !== 0)
        .map(l => ({
          id: l.class,
          label: CLASS_LABELS[l.class],
          budget: fig(coaPesos(l.final), 'appropriation'),
          used: fig(coaPesos(l.actual), 'obligation'),
        })),
    }))
    .filter(s => s.budget.amount !== '0.00' || s.used.amount !== '0.00')
    .sort((a, b) =>
      Number(centavos(b.budget!.amount) - centavos(a.budget!.amount))
    );
  for (const s of services) {
    const classes = s.classes ?? [];
    if (new Set(classes.map(c => c.id)).size !== classes.length) {
      throw new Error(`${coa.year} ${s.id}: an expense class appears twice`);
    }
  }

  // Collected less used, less what was committed against earlier budgets,
  // is COA's budget surplus: the identity holds in every audited year.
  const collected = coaPesos(coa.revenue.totals.all.actual);
  const used = coaPesos(coa.appropriations.current.total.actual);
  const usedEarlier = coaPesos(coa.appropriations.continuing.total.actual);
  const surplus = pesos(
    centavos(collected) - centavos(used) - centavos(usedEarlier)
  );
  if (surplus !== coaPesos(coa.surplus.actual)) {
    throw new Error(
      `${coa.year}: collected less used comes to ${surplus}, but COA prints a surplus of ${coaPesos(coa.surplus.actual)}`
    );
  }

  const coaFund = (id: Fund['id']): Fund => ({
    id,
    label: FUND_LABELS[id],
    budget: fig(sumCoa(bySector(id).map(l => l.final)), 'appropriation'),
    used: fig(sumCoa(bySector(id).map(l => l.actual)), 'obligation'),
  });

  const sef: Fund = annexFund(coa, 'sef', fig) ?? {
    id: 'sef',
    label: FUND_LABELS.sef,
    budget: null,
    used: null,
    missing: `COA's Annex E for ${coa.year}, which splits the statement by fund, isn't extracted.`,
  };
  const funds: Fund[] = [
    coaFund('ldrrmf'),
    coaFund('development_fund'),
    sef,
    annexFund(coa, 'shf', fig),
    coaFund('senior_citizens_and_pwd'),
  ]
    .filter((f): f is Fund => f !== null)
    .map(f => withBreakdown(f, inputs, sources, coa.year, 'Q4'));

  return {
    year: coa.year,
    status: 'audited',
    period: { from: `${coa.year}-01-01`, to: `${coa.year}-12-31` },
    summary: {
      budget: fig(
        coaPesos(coa.appropriations.current.total.final),
        'appropriation'
      ),
      used: fig(used, 'obligation'),
      used_earlier_budgets: fig(usedEarlier, 'obligation'),
      collected: fig(collected, 'revenue'),
      income_target: fig(coaPesos(coa.revenue.totals.all.final), 'estimate'),
    },
    services,
    funds,
    checks: discrepanciesFirst([
      ...auditedChecks(coa, funds, inputs),
      ...sefCoaCheck(coa, funds, inputs),
      ...sefReportsCheck(inputs, coa.year, 'Q4', funds),
    ]),
  };
}

/**
 * "The form charges ₱X to the 2023 budget and ₱Y to earlier budgets still
 * open. " from the fund's breakdown; empty when the form doesn't say.
 */
function chargedTo(fund: Fund, year: number): string {
  const parts = (fund.breakdown?.money_from ?? []).filter(
    m => m.used !== '0.00'
  );
  if (!parts.length) return '';
  const coaUsed = fund.used ? centavos(fund.used.amount) : null;
  const what = (m: MoneyFrom) => {
    if (m.id !== 'current') {
      return m.label.charAt(0).toLowerCase() + m.label.slice(1);
    }
    // This year's budget is what COA counts, so say how far apart they are.
    const gap = coaUsed === null ? 0n : centavos(m.used) - coaUsed;
    if (gap === 0n) return `the ${year} budget (the same as COA)`;
    const size = formatPeso(pesos(gap < 0n ? -gap : gap));
    return `the ${year} budget (${size} ${gap < 0n ? 'less' : 'more'} than COA)`;
  };
  const items = parts.map(m => `${formatPeso(m.used)} to ${what(m)}`);
  const list =
    items.length < 2
      ? items[0]
      : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
  return `The form charges ${list}. `;
}

function auditedChecks(
  coa: CoaYear,
  funds: Fund[],
  inputs: CityBudgetInputs
): Check[] {
  const checks: Check[] = [];
  const peso = (s: string) =>
    `₱${Number(s).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

  // The disaster fund: what COA says was committed against what the city's
  // last form of the year says was used.
  const ldrrmf = funds.find(f => f.id === 'ldrrmf')!;
  const cityUsed =
    ldrrmf.breakdown?.used ??
    inputs.fundFigures.find(
      r =>
        r.fund === 'ldrrmf' &&
        r.year === coa.year &&
        r.quarter === 'Q4' &&
        r.utilized
    )?.utilized;
  if (ldrrmf.used && cityUsed) {
    const agrees = ldrrmf.used.amount === cityUsed;
    const key = `ldrrmf-used-${coa.year}`;
    if (!agrees && !EXPLANATIONS[key]) {
      throw new Error(
        `${key}: the sources disagree and no explanation is given`
      );
    }
    checks.push({
      what: `${FUND_LABELS.ldrrmf} used: COA and the city's 4th quarter form`,
      agrees,
      detail: agrees
        ? `COA and the city's 4th quarter form both give ${peso(cityUsed)}.`
        : `COA gives ${peso(ldrrmf.used.amount)}; the city's 4th quarter form gives ${peso(cityUsed)}. ${chargedTo(ldrrmf, coa.year)}${EXPLANATIONS[key]}`,
    });
  }

  // The city's budget forms repeat COA's figures for the funds set aside by
  // law: a later form's "Past Year (Actual)" and "Current Year" columns.
  for (const form of inputs.forms) {
    if (form.kind !== 'budget_summary') continue;
    for (const fund of ['ldrrmf', 'development_fund'] as const) {
      const line = form.lines.find(l => l.group === fund);
      const coaFig = funds.find(f => f.id === fund)!;
      if (!line || !coaFig.budget || !coaFig.used) continue;
      const pairs: [string, string, Figure][] = [];
      if (form.column_years.past_year_actual === coa.year) {
        pairs.push(['used', 'past_year_actual', coaFig.used]);
      }
      if (form.column_years.current_year_total === coa.year) {
        pairs.push(['budget', 'current_year_total', coaFig.budget]);
      }
      for (const [what, column, figure] of pairs) {
        const amount = line.amounts[column];
        if (!amount) continue;
        const agrees = amount === figure.amount;
        if (!agrees) {
          throw new Error(
            `${fund} ${what} ${coa.year}: COA ${figure.amount}, ${form.id} ${amount}`
          );
        }
        checks.push({
          what: `${FUND_LABELS[fund]} ${what}: COA and the city's ${form.year} budget form`,
          agrees,
          detail: `COA and the city's ${form.year} budget form both give ${peso(amount)}.`,
        });
      }
    }
  }
  return checks;
}

function soFarYear(
  year: number,
  inputs: CityBudgetInputs,
  sources: SourceRegistry
): SoFarYear {
  const quarters = inputs.blgf
    .filter(q => q.period.endsWith(`-${year}`) && !q.preliminary)
    .sort((a, b) => b.period.localeCompare(a.period));
  const q = quarters[0];
  if (!q) throw new Error(`${year}: no BLGF quarter to show`);
  if (q.basis !== 'year_to_date')
    throw new Error(`${q.period}: not year to date`);
  const asOf = q.period.split('-')[0] as SoFarYear['as_of'];
  const blgf = sources.blgf(q);
  const cash = (millions: number): Figure => ({
    amount: blgfPesos(millions),
    basis: 'cash',
    source: blgf,
    rounded_to: BLGF_ROUNDING,
  });

  const budgetForm = inputs.forms.find(
    (f): f is BudgetSummaryForm =>
      f.kind === 'budget_summary' &&
      f.column_years.budget_year_proposed === year
  );
  const budgetSource = budgetForm
    ? sources.cityForm(`fd-budget-${year}`, budgetForm.source.sha256)
    : null;
  const proposed = (group: string): Figure | null => {
    const amount = budgetForm?.lines.find(l => l.group === group)?.amounts
      .budget_year_proposed;
    return amount && budgetSource
      ? {
          amount,
          basis: 'appropriation_proposed',
          source: budgetSource,
          scope: 'general_fund',
        }
      : null;
  };

  const ops = q.total_current_operating_expenditures;
  const social = ops.social_services;
  const services: Service[] = (
    [
      ['general_public_services', ops.general_public_services],
      ['social_welfare', social.social_services_and_social_welfare],
      ['economic_services', ops.economic_services],
      ['health', social.health_nutrition_population_control],
      ['education', social.education_culture_sports_manpower_development],
      [
        'capital_spending',
        q.non_operating_expenditures.total_non_operating_expenditures,
      ],
      [
        'housing_and_community_development',
        social.housing_and_community_development,
      ],
      ['labor_and_employment', social.labor_and_employment],
      ['debt_service', ops.debt_service_interest_expense],
    ] as [string, number][]
  )
    .filter(([, m]) => m > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id, m]) => ({ id, label: SERVICE_LABELS[id], paid: cash(m) }));

  // The city's fund forms, as far as the year goes.
  const cityFund = (id: Fund['id'], budget: Figure | null): Fund => {
    const row = inputs.fundFigures
      .filter(r => r.fund === id && r.year === year && r.utilized)
      .sort((a, b) => b.quarter.localeCompare(a.quarter))[0];
    const base: Fund = { id, label: FUND_LABELS[id], budget, used: null };
    if (!budget) {
      base.missing =
        id === 'sef'
          ? `The ${year} budget form covers the General Fund only.`
          : `The ${year} budget form has no line for this fund.`;
    }
    if (!row?.source_sha256) {
      return {
        ...base,
        missing: [base.missing, usedMissing(id, year)]
          .filter(Boolean)
          .join(' '),
      };
    }
    const source = sources.cityForm(
      `fd-${id}-${year}-${row.quarter.toLowerCase()}`,
      row.source_sha256
    );
    return {
      ...base,
      used: { amount: row.utilized!, basis: 'city_form', source },
      available: { amount: row.available!, basis: 'city_form', source },
    };
  };

  const funds = [
    cityFund('ldrrmf', proposed('ldrrmf')),
    cityFund('development_fund', proposed('development_fund')),
    cityFund('sef', null),
    cityFund('senior_citizens_and_pwd', null),
  ].map(f => withBreakdown(f, inputs, sources, year, asOf));

  const totalBudget =
    budgetForm?.totals.total_appropriation.budget_year_proposed;
  return {
    year,
    status: 'so_far',
    as_of: asOf,
    period: { from: `${year}-01-01`, to: `${year}-${quarterEndDay[asOf]}` },
    summary: {
      budget:
        totalBudget && budgetSource
          ? {
              amount: totalBudget,
              basis: 'appropriation_proposed',
              source: budgetSource,
              scope: 'general_fund',
            }
          : null,
      paid: cash(
        ops.total_current_operating_expenditures +
          q.non_operating_expenditures.total_non_operating_expenditures
      ),
      collected: cash(
        q.current_operating_income.total_current_operating_income
      ),
    },
    services,
    funds,
    checks: discrepanciesFirst(sefReportsCheck(inputs, year, asOf, funds)),
  };
}

// ---------------------------------------------------------------- build

export function buildCityBudget(inputs: CityBudgetInputs): CityBudgetFile {
  const sources = new SourceRegistry(inputs.reports);
  const years = inputs.years.map(year => {
    const coa = inputs.coaYears.find(y => y.year === year);
    return coa
      ? auditedYear(coa, inputs, sources)
      : soFarYear(year, inputs, sources);
  });

  // List sources in a stable order: COA, BLGF, then the city's forms.
  const order = { coa_audit: 0, blgf_sre: 1, city_form: 2 };
  const sorted = Object.fromEntries(
    Object.entries(sources.sources).sort(
      ([a, sa], [b, sb]) =>
        order[sa.kind] - order[sb.kind] || a.localeCompare(b)
    )
  );

  return {
    schema_version: 1,
    title: 'City of Parañaque: budget and spending',
    currency: 'PHP',
    built_from: [
      'src/data/transparency/coa-budget-vs-actual.json',
      'src/data/transparency/sre.json',
      'src/data/transparency/full-disclosure/local_figures.json',
      'src/data/transparency/full-disclosure/reports.json',
      'src/data/transparency/city-budget/fund-forms.json',
    ],
    sources: sorted,
    years,
  };
}
