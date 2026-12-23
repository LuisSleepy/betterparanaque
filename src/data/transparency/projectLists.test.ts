import { describe, expect, it } from 'vitest';

import boundaries from '../geo/paranaque-barangays.json';
import reportsFile from './full-disclosure/reports.json';
import { centavos, pesos } from './fundForms';
import {
  BARANGAYS,
  barangayOf,
  projectsByBarangay,
  ProjectList,
  latestList,
  listTotal,
  listProblems,
  projectLists,
  unexplainedProblems,
  yearProjects,
} from './projectLists';

const reports = (
  reportsFile as {
    reports: {
      id: string;
      year: number;
      quarter: string;
      category: string;
      assets: { sha256: string }[];
    }[];
  }
).reports;

describe('project lists', () => {
  it('has every posted list for 2024–2026', () => {
    const want = reports
      .filter(
        r =>
          r.year >= 2024 &&
          r.year <= 2026 &&
          (r.category === 'national-tax-allotment' ||
            r.category === 'government-projects-programs-activities')
      )
      .map(r => r.id)
      .sort();
    expect(projectLists.map(l => l.source.report_id).sort()).toEqual(want);
  });

  it('has unique ids', () => {
    const ids = projectLists.map(l => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('adds up to every printed total, or explains why not', () => {
    for (const list of projectLists) {
      expect(unexplainedProblems(list), list.id).toEqual([]);
      // A recorded difference must still be a difference, with a note.
      for (const k of list.known_differences) {
        expect(
          listProblems(list).some(p => p.startsWith(`${k} `)),
          `${list.id} ${k}`
        ).toBe(true);
      }
      if (list.known_differences.length) {
        expect(list.notes.length, list.id).toBeGreaterThan(0);
      }
    }
  });

  it('points at the files the city posted, for the period it was listed under', () => {
    for (const list of projectLists) {
      const report = reports.find(r => r.id === list.source.report_id);
      expect(report, list.id).toBeDefined();
      const files = [
        list.source.sha256,
        ...(list.source.more_pages_sha256 ?? []),
      ];
      expect(files.sort()).toEqual(report!.assets.map(a => a.sha256).sort());
      expect(report!.year, list.id).toBe(list.year);
      expect(report!.quarter, list.id).toBe(list.quarter);
    }
  });

  it('keeps the two kinds of list apart', () => {
    for (const list of projectLists) {
      expect(list.form, list.id).toMatch(
        list.list === 'development_fund' ? /20%/ : /Trust Fund/i
      );
    }
  });

  it('catches a one-centavo typo against a printed total', () => {
    const list = projectLists.find(
      l => l.sectors.some(s => s.printed_total) && !l.known_differences.length
    )!;
    const typo: ProjectList = structuredClone(list);
    const row = typo.projects.find(
      p =>
        p.sector === typo.sectors.find(s => s.printed_total)!.id && p.total_cost
    )!;
    row.total_cost = (Number(row.total_cost) + 0.01).toFixed(2);
    expect(unexplainedProblems(typo).length).toBeGreaterThan(0);
  });

  it('lists each 20% Development Fund project in one quarter only', () => {
    // What makes adding a year's quarters together safe.
    for (const year of [2024, 2025, 2026]) {
      const seen = new Map<string, string>();
      for (const p of yearProjects(year)) {
        const key = `${p.name}|${p.location}|${p.total_cost}`;
        const first = seen.get(key);
        expect(
          first === undefined || first === p.quarter,
          `${year}: ${p.name} in ${first} and ${p.quarter}`
        ).toBe(true);
        seen.set(key, p.quarter);
      }
    }
  });

  it("gives a year's 20% Development Fund projects across its quarters", () => {
    const rows = yearProjects(2025);
    expect(new Set(rows.map(r => r.quarter))).toEqual(
      new Set(['Q1', 'Q2', 'Q3', 'Q4'])
    );
    // The quarters' printed totals: Q1's three sectors, then Q2–Q4's grand totals.
    const total = projectLists
      .filter(l => l.list === 'development_fund' && l.year === 2025)
      .reduce((s, l) => s + centavos(listTotal(l)), 0n);
    expect(pesos(total)).toBe('293067090.92');
  });

  it('gives the latest list of a year', () => {
    expect(latestList('development_fund', 2025)?.quarter).toBe('Q4');
    expect(latestList('trust_fund', 2026)?.quarter).toBe('Q3');
  });
});

describe('20% Development Fund projects by barangay', () => {
  it("uses PSA's names and codes for all 16 barangays", () => {
    expect(BARANGAYS.map(b => [b.psgc, b.name])).toEqual(
      boundaries.features.map(f => [f.properties.psgc, f.properties.name])
    );
  });

  it('places every printed location in one barangay, several, or none', () => {
    const named = projectLists
      .filter(l => l.list === 'development_fund')
      .flatMap(l => l.projects.map(p => p.location))
      .filter(
        (loc): loc is string => !!loc && !/^various( barangays)?$/i.test(loc)
      );
    for (const loc of named) {
      expect(barangayOf(loc), loc).not.toBeNull();
    }
    expect(barangayOf('Bgy. BF')).toBe('1381000007');
    expect(barangayOf('Sto Nino')).toBe('1381000005');
    expect(barangayOf('Brgy. Tambo / Bgy. Baclaran')).toBe('several');
    expect(barangayOf('Various Barangays')).toBeNull();
  });

  it('adds up to the year, with every barangay listed', () => {
    for (const year of [2024, 2025, 2026]) {
      const by = projectsByBarangay(year);
      expect(by.barangays).toHaveLength(16);
      const parts =
        by.barangays.reduce((s, b) => s + centavos(b.planned), 0n) +
        centavos(by.several.planned) +
        centavos(by.unplaced.planned);
      expect(pesos(parts), String(year)).toBe(by.total);
    }
  });
});
