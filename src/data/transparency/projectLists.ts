/**
 * The city's quarterly project lists, transcribed row by row from the scans
 * in its Full Disclosure posts (`city-budget/project-lists.json`; see the
 * README in that folder):
 *
 * - `development_fund`: FDP Form 7, Utilization of the 20% of the National
 *   Tax Allotment (the 20% Development Fund).
 * - `trust_fund`: FDP Form 6, the Consolidated Quarterly Report on Government
 *   Projects, Programs or Activities. Its header reads "Trust Fund
 *   Utilization": programs paid from money the city holds in trust (national
 *   grants, donations), not from its own budget.
 *
 * Every text cell is kept as printed. The two kinds behave differently from
 * quarter to quarter:
 *
 * - A trust fund list repeats every program still running, with updated
 *   progress: each list is a snapshot, so show the latest (`latestList`) and
 *   never add quarters together.
 * - A 20% Development Fund list names that quarter's projects only (no
 *   project appears in two quarters, 2024–2026), so a year's projects are
 *   all its quarters together (`yearProjects`). Total Cost is the planned
 *   cost, not what was spent.
 */
import listsFile from './city-budget/project-lists.json';
import { centavos, pesos } from './fundForms';

export interface Project {
  /** The id of the sector heading the row sits under, or null. */
  sector: string | null;
  /** The plain heading above the row, such as "Other Structure". */
  category: string | null;
  name: string;
  location: string | null;
  /** Pesos to the centavo; null when the cell is blank. */
  total_cost: string | null;
  date_started: string | null;
  target_completion: string | null;
  percent_complete: string | null;
  cost_to_date: string | null;
  extensions: string | null;
  remarks: string | null;
  /** Page of the report the row is on, counting across its files. */
  page: number;
}

export interface ProjectList {
  id: string;
  list: 'development_fund' | 'trust_fund';
  /** The form's name as printed. */
  form: string;
  year: number;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  /** The city's files, as for fund forms: the first, then the rest in page order. */
  source: { report_id: string; sha256: string; more_pages_sha256?: string[] };
  verification: 'transcribed' | 'verified';
  /** Headings that carry an amount, such as "Social Development". */
  sectors: { id: string; label: string; printed_total: string | null }[];
  projects: Project[];
  grand_total: {
    total_cost: string | null;
    cost_to_date: string | null;
  } | null;
  /**
   * Printed totals that don't match their rows, as the form prints them:
   * keys from `listProblems` (`sector:<id>`, `grand_total:<column>`). Each
   * is explained in `notes`.
   */
  known_differences: string[];
  notes: string[];
}

const AMOUNT = /^-?\d+\.\d{2}$/;

const sum = (amounts: (string | null)[]) =>
  amounts.reduce((s, a) => s + (a === null ? 0n : centavos(a)), 0n);

/**
 * What's wrong with a list: malformed amounts, rows under an unknown sector,
 * and printed totals its rows don't add up to (keyed `sector:<id>` or
 * `grand_total:<column>`, so a list can record the ones the form itself
 * gets wrong in `known_differences`).
 */
export function listProblems(list: ProjectList): string[] {
  const problems: string[] = [];
  const sectorIds = new Set(list.sectors.map(s => s.id));
  list.projects.forEach((p, i) => {
    for (const k of ['total_cost', 'cost_to_date'] as const) {
      const v = p[k];
      if (v !== null && !AMOUNT.test(v)) {
        problems.push(`project ${i + 1} ${k}: ${v}`);
      }
    }
    if (p.sector !== null && !sectorIds.has(p.sector)) {
      problems.push(`project ${i + 1}: unknown sector ${p.sector}`);
    }
  });
  if (problems.length) return problems;

  for (const s of list.sectors) {
    if (s.printed_total === null) continue;
    const rows = sum(
      list.projects.filter(p => p.sector === s.id).map(p => p.total_cost)
    );
    if (rows !== centavos(s.printed_total)) {
      problems.push(
        `sector:${s.id} prints ${s.printed_total}, rows add up to ${pesos(rows)}`
      );
    }
  }
  for (const k of ['total_cost', 'cost_to_date'] as const) {
    const printed = list.grand_total?.[k];
    if (!printed) continue;
    const rows = sum(list.projects.map(p => p[k]));
    if (rows !== centavos(printed)) {
      problems.push(
        `grand_total:${k} prints ${printed}, rows add up to ${pesos(rows)}`
      );
    }
  }
  return problems;
}

/** Problems a list hasn't recorded as the form's own. */
export const unexplainedProblems = (list: ProjectList): string[] =>
  listProblems(list).filter(
    p => !list.known_differences.some(k => p.startsWith(`${k} `))
  );

export const projectLists: ProjectList[] = (
  listsFile as { lists: ProjectList[] }
).lists;

/** A list's planned cost: what its rows add up to, in pesos. */
export const listTotal = (list: ProjectList): string =>
  pesos(sum(list.projects.map(p => p.total_cost)));

/** The latest list of a kind for a year: for trust fund lists, the one to show. */
export function latestList(
  list: ProjectList['list'],
  year: number
): ProjectList | undefined {
  return projectLists
    .filter(l => l.list === list && l.year === year)
    .sort((a, b) => b.quarter.localeCompare(a.quarter))[0];
}

/**
 * A year's 20% Development Fund projects: every quarter's list in order,
 * each row with the quarter it was listed in.
 */
export function yearProjects(
  year: number
): (Project & { quarter: ProjectList['quarter']; list_id: string })[] {
  return projectLists
    .filter(l => l.list === 'development_fund' && l.year === year)
    .sort((a, b) => a.quarter.localeCompare(b.quarter))
    .flatMap(l =>
      l.projects.map(p => ({ ...p, quarter: l.quarter, list_id: l.id }))
    );
}

/**
 * Parañaque's 16 barangays, with PSA's names and PSGC codes (as in
 * `src/data/geo/paranaque-barangays.json`; a test keeps them in step), and
 * the spellings the city's lists use for each.
 */
export const BARANGAYS: { psgc: string; name: string; match: RegExp }[] = [
  { psgc: '1381000001', name: 'Baclaran', match: /\bbaclaran\b/i },
  { psgc: '1381000002', name: 'Don Galo', match: /\bdon galo\b/i },
  { psgc: '1381000003', name: 'La Huerta', match: /\bla huerta\b/i },
  { psgc: '1381000004', name: 'San Dionisio', match: /\bsan dionisio\b/i },
  {
    psgc: '1381000005',
    name: 'Santo Niño',
    match: /\b(sto\.?|santo) ni[ñn]o\b/i,
  },
  { psgc: '1381000006', name: 'Tambo', match: /\btambo\b/i },
  {
    psgc: '1381000007',
    name: 'B. F. Homes',
    match: /\bb\.? ?f\.?(\s|$)|\bbf homes\b/i,
  },
  { psgc: '1381000008', name: 'Don Bosco', match: /\bdon bosco\b/i },
  {
    psgc: '1381000009',
    name: 'Marcelo Green Village',
    match: /\bmarcelo green\b/i,
  },
  { psgc: '1381000010', name: 'Merville', match: /\bmerville\b/i },
  { psgc: '1381000011', name: 'Moonwalk', match: /\bmoonwalk\b/i },
  { psgc: '1381000012', name: 'San Antonio', match: /\bsan antonio\b/i },
  { psgc: '1381000013', name: 'San Isidro', match: /\bsan isidro\b/i },
  {
    psgc: '1381000014',
    name: 'San Martin De Porres',
    match: /\bsan martin de porres\b/i,
  },
  { psgc: '1381000015', name: 'Sun Valley', match: /\bsun valley\b/i },
  { psgc: '1381000016', name: 'Vitalez', match: /\bvitalez\b/i },
];

/**
 * The barangay a project's printed location names: its PSGC code, 'several'
 * when it names more than one, or null when it names none ("Various
 * Barangays", blank). Only the location column is read, never the project
 * name, so a row is placed only where the city itself placed it.
 */
export function barangayOf(location: string | null): string | 'several' | null {
  if (!location) return null;
  const hits = BARANGAYS.filter(b => b.match.test(location));
  if (hits.length > 1) return 'several';
  return hits[0]?.psgc ?? null;
}

export interface BarangayTotal {
  psgc: string;
  name: string;
  projects: number;
  /** Planned cost in pesos. */
  planned: string;
}

/**
 * A year's 20% Development Fund projects by the barangay the city placed
 * them in: every barangay (none left out, so a barangay with no project
 * shows as zero), then the ones naming several barangays, and the ones
 * naming none. Planned cost, as the lists give it; the three parts add up
 * to the year's total.
 */
export function projectsByBarangay(year: number): {
  barangays: BarangayTotal[];
  several: { projects: number; planned: string };
  unplaced: { projects: number; planned: string };
  total: string;
} {
  const rows = yearProjects(year);
  const of = (keep: (p: Project) => boolean) => {
    const picked = rows.filter(keep);
    return {
      projects: picked.length,
      planned: pesos(sum(picked.map(p => p.total_cost))),
    };
  };
  return {
    barangays: BARANGAYS.map(b => ({
      psgc: b.psgc,
      name: b.name,
      ...of(p => barangayOf(p.location) === b.psgc),
    })).sort(
      (a, b) =>
        Number(centavos(b.planned) - centavos(a.planned)) ||
        a.name.localeCompare(b.name)
    ),
    several: of(p => barangayOf(p.location) === 'several'),
    unplaced: of(p => barangayOf(p.location) === null),
    total: pesos(sum(rows.map(p => p.total_cost))),
  };
}
