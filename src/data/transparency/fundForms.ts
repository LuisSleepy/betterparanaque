/**
 * The city's Full Disclosure forms, transcribed line by line from the scans
 * (`city-budget/fund-forms.json`; see the README in that folder).
 *
 * Labels and amounts are kept exactly as printed. `group` on a line is ours:
 * the plain-language bucket the City Budget page shows it under. Amounts are
 * strings in pesos to the centavo, and all arithmetic here is done in whole
 * centavos, so a one-centavo typo shows up as a failed check.
 */
import formsFile from './city-budget/fund-forms.json';

export type Amounts = Partial<Record<string, string>>;

interface FormBase {
  id: string;
  form: string;
  fund: string;
  year: number;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'annual';
  /** Column key → the column's heading as printed. */
  columns: Record<string, string>;
  /**
   * The city's file. A form scanned as several images lists the first in
   * `sha256` and the rest, in page order, in `more_pages_sha256`.
   */
  source: { report_id: string; sha256: string; more_pages_sha256?: string[] };
  verification: 'transcribed' | 'verified';
  notes: string[];
}

export interface FormLine {
  label: string;
  section?: string;
  account_code?: string;
  group?: string;
  amounts: Amounts;
}

/**
 * A fund's quarterly utilization form, such as FDP Form 8 (LDRRMF) or FDP
 * Form 11 (SEF). A form with a single amount column uses only `total`.
 */
export interface FundUtilizationForm extends FormBase {
  kind: 'fund_utilization';
  /**
   * `year_to_date`: every column runs from January. `quarter`: what was used
   * covers only the quarter, while the money available is year to date, as
   * on the consolidated SEF report.
   */
  basis: 'year_to_date' | 'quarter';
  /** Where the money came from; `from_year` is the appropriation year. */
  sources: (FormLine & { from_year?: number })[];
  utilization: (FormLine & { group: string })[];
  /** Section key → the section's heading as printed. */
  sections?: Record<string, string>;
  /** Subtotals the form prints for a section of `utilization`. */
  section_totals?: Record<string, Amounts>;
  /** A negative balance is printed in parentheses on the form. */
  totals: { available: Amounts; utilized: Amounts; balance: Amounts };
}

/** A budget summary, such as FDPP Form 1b (Annual Budget Report). */
export interface BudgetSummaryForm extends FormBase {
  kind: 'budget_summary';
  /** Column key → the year that column is about. */
  column_years: Record<string, number>;
  /** 'partial' when only some of the form's lines are transcribed. */
  coverage: 'full' | 'partial';
  lines: (FormLine & { group: string; level: 'line' | 'section_total' })[];
  totals: { total_appropriation: Amounts };
}

export type CityForm = FundUtilizationForm | BudgetSummaryForm;

/** Plain-language groups, in display order, for each kind of form. */
export const FORM_GROUPS: Record<string, { id: string; label: string }[]> = {
  ldrrmf: [
    { id: 'other_operating', label: 'Other operating expenses' },
    { id: 'relief_and_supplies', label: 'Relief goods, supplies and fuel' },
    { id: 'flood_control', label: 'Flood control systems' },
    { id: 'rescue_equipment', label: 'Disaster and rescue equipment' },
    { id: 'security_equipment', label: 'Police and security equipment' },
    { id: 'other_equipment', label: 'Other machinery and equipment' },
    { id: 'repairs', label: 'Repairs to buildings and vehicles' },
    { id: 'training', label: 'Training' },
    { id: 'buildings', label: 'Buildings' },
    { id: 'donations', label: 'Donations' },
    { id: 'insurance', label: 'Insurance' },
    { id: 'infrastructure', label: 'Other infrastructure' },
    { id: 'heavy_equipment', label: 'Construction and heavy equipment' },
    { id: 'ict_equipment', label: 'Computers, software and communications' },
  ],
  sef: [
    { id: 'salaries_and_benefits', label: 'Salaries and benefits' },
    { id: 'school_buildings', label: 'Building schools' },
    { id: 'school_repairs', label: 'Repairing school buildings' },
    { id: 'supplies', label: 'School supplies and materials' },
    { id: 'textbooks', label: 'Textbooks and books' },
    { id: 'utilities', label: 'Water, electricity, phone and internet' },
    { id: 'subscriptions', label: 'Subscriptions' },
    { id: 'equipment', label: 'Equipment and furniture' },
    { id: 'ict', label: 'Computers and software' },
    { id: 'demolition_and_relocation', label: 'Demolition and relocation' },
    { id: 'training_and_travel', label: 'Training and travel' },
    { id: 'other_operating', label: 'Other operating expenses' },
  ],
  general_fund: [
    { id: 'personnel_services', label: 'Salaries and benefits' },
    { id: 'mooe', label: 'Running costs (MOOE)' },
    { id: 'capital_outlay', label: 'Projects and equipment (capital outlay)' },
    { id: 'special_purpose', label: 'Funds set aside by law' },
    { id: 'development_fund', label: '20% Development Fund' },
    { id: 'ldrrmf', label: 'Disaster fund (LDRRMF)' },
    { id: 'gender_and_development', label: 'Gender and development' },
    { id: 'juvenile_justice', label: 'Juvenile justice and welfare' },
    { id: 'mmda_share', label: 'Share for the MMDA (5%)' },
    { id: 'election_reserve', label: 'Election reserve' },
  ],
};

const AMOUNT = /^-?\d+\.\d{2}$/;

/** "1234.56" → 123456n centavos ("-1.50" → -150n). Throws on anything else. */
export function centavos(amount: string): bigint {
  if (!AMOUNT.test(amount)) throw new Error(`Not an amount: "${amount}"`);
  return BigInt(amount.replace('.', ''));
}

/** 123456n centavos → "1234.56". */
export function pesos(c: bigint): string {
  const sign = c < 0n ? '-' : '';
  const s = (c < 0n ? -c : c).toString().padStart(3, '0');
  return `${sign}${s.slice(0, -2)}.${s.slice(-2)}`;
}

/** A cell in centavos; a blank cell counts as nothing. */
const cell = (amount: string | undefined) =>
  amount === undefined ? 0n : centavos(amount);

/** Sum of one column over some lines. */
export function sumColumn(lines: { amounts: Amounts }[], column: string) {
  return lines.reduce((sum, l) => sum + cell(l.amounts[column]), 0n);
}

function sameAmount(
  problems: string[],
  what: string,
  expected: string | undefined,
  actual: bigint
) {
  const want = cell(expected);
  if (want !== actual) {
    problems.push(
      `${what}: form prints ${pesos(want)}, lines add up to ${pesos(actual)}`
    );
  }
}

/** Every amount is well formed and every column is one the form has. */
function checkCells(form: CityForm, lines: FormLine[], problems: string[]) {
  const subtotals =
    form.kind === 'fund_utilization' ? (form.section_totals ?? {}) : {};
  const tables = [
    ...lines,
    ...[...Object.values(form.totals), ...Object.values(subtotals)].map(
      amounts => ({ label: 'totals', amounts })
    ),
  ];
  for (const l of tables) {
    for (const [column, amount] of Object.entries(l.amounts)) {
      if (!(column in form.columns)) {
        problems.push(`${l.label}: unknown column "${column}"`);
      }
      if (amount === undefined || !AMOUNT.test(amount)) {
        problems.push(`${l.label}: "${amount}" in ${column} is not an amount`);
      }
    }
  }
}

function checkGroups(form: CityForm, lines: FormLine[], problems: string[]) {
  const known = new Set((FORM_GROUPS[form.fund] ?? []).map(g => g.id));
  for (const l of lines) {
    if (l.group !== undefined && !known.has(l.group)) {
      problems.push(`${l.label}: unknown group "${l.group}"`);
    }
  }
}

/** Each line's Total equals its other columns. */
function checkRowTotals(
  lines: FormLine[],
  parts: string[],
  problems: string[]
) {
  for (const l of lines) {
    const total = l.amounts.total;
    if (total === undefined) continue;
    sameAmount(
      problems,
      `${l.label} (row total)`,
      total,
      parts.reduce((s, c) => s + cell(l.amounts[c]), 0n)
    );
  }
}

function checkUtilization(form: FundUtilizationForm): string[] {
  const problems: string[] = [];
  checkCells(form, [...form.sources, ...form.utilization], problems);
  if (problems.length) return problems;
  checkGroups(form, form.utilization, problems);
  for (const l of form.utilization) {
    if (!l.group) problems.push(`${l.label}: no group`);
  }

  const parts = Object.keys(form.columns).filter(c => c !== 'total');
  if (parts.length) {
    checkRowTotals([...form.sources, ...form.utilization], parts, problems);
  }

  for (const [section, subtotal] of Object.entries(form.section_totals ?? {})) {
    const lines = form.utilization.filter(l => l.section === section);
    if (!lines.length) problems.push(`Subtotal for "${section}": no lines`);
    for (const column of Object.keys(subtotal)) {
      sameAmount(
        problems,
        `Subtotal ${section}, ${column}`,
        subtotal[column],
        sumColumn(lines, column)
      );
    }
  }

  for (const column of Object.keys(form.columns)) {
    const available = sumColumn(form.sources, column);
    const utilized = sumColumn(form.utilization, column);
    sameAmount(
      problems,
      `Funds available, ${column}`,
      form.totals.available[column],
      available
    );
    sameAmount(
      problems,
      `Total utilization, ${column}`,
      form.totals.utilized[column],
      utilized
    );
    sameAmount(
      problems,
      `Unutilized balance, ${column}`,
      form.totals.balance[column],
      cell(form.totals.available[column]) - cell(form.totals.utilized[column])
    );
  }
  return problems;
}

function checkBudgetSummary(form: BudgetSummaryForm): string[] {
  const problems: string[] = [];
  checkCells(form, form.lines, problems);
  if (problems.length) return problems;
  checkGroups(form, form.lines, problems);

  const sectionTotals = form.lines.filter(l => l.level === 'section_total');
  for (const column of Object.keys(form.columns)) {
    sameAmount(
      problems,
      `Total Appropriation, ${column}`,
      form.totals.total_appropriation[column],
      sumColumn(sectionTotals, column)
    );
    // Where a section's lines are transcribed, they add up to its total.
    for (const t of sectionTotals) {
      const lines = form.lines.filter(
        l => l.level === 'line' && l.section?.startsWith(t.section ?? '')
      );
      if (lines.length) {
        sameAmount(
          problems,
          `${t.label}, ${column}`,
          t.amounts[column],
          sumColumn(lines, column)
        );
      }
    }
  }

  // The current year's total is its two semesters.
  for (const l of [
    ...form.lines,
    { label: 'Total Appropriation', amounts: form.totals.total_appropriation },
  ]) {
    const total = l.amounts.current_year_total;
    if (total === undefined) continue;
    sameAmount(
      problems,
      `${l.label} (current year)`,
      total,
      cell(l.amounts.first_semester_actual) +
        cell(l.amounts.second_semester_estimate)
    );
  }
  return problems;
}

/** What doesn't add up on a form; empty when every check passes. */
export function formProblems(form: CityForm): string[] {
  return form.kind === 'fund_utilization'
    ? checkUtilization(form)
    : checkBudgetSummary(form);
}

export const cityForms: CityForm[] = (
  formsFile as unknown as { forms: CityForm[] }
).forms;

export const cityForm = (id: string): CityForm | undefined =>
  cityForms.find(f => f.id === id);
