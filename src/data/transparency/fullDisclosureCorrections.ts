/**
 * Corrections to the period of a Full Disclosure report, where the city's
 * listing and the document itself disagree.
 *
 * `full-disclosure/reports.json` is generated in `budget-transparency-report`
 * and copied here unchanged, so it records the period the city's page gives.
 * When the document prints a different period, the correction goes here
 * instead of into the generated file. The city's files are never renamed.
 *
 * Each correction is matched by the SHA-256 of the file, so it follows the
 * document rather than the city's title or URL. Remove a correction once the
 * export carries the right period: a test fails when a correction no longer
 * changes anything.
 */
import type { ReportPeriod } from './fullDisclosure';

export interface PeriodCorrection {
  /** SHA-256 of the file the correction is about. */
  sha256: string;
  /** The period the city's page lists, as in reports.json. */
  listedAs: ReportPeriod;
  /** The period the document itself prints. */
  period: ReportPeriod;
  /** Shown to readers next to the report. */
  note: string;
  /** When the document was read, and what it prints. */
  checked: string;
}

export const PERIOD_CORRECTIONS: PeriodCorrection[] = [
  {
    // https://paranaque.gov.ph/wp-content/uploads/2025/10/Statement-of-Cash-Flows-2025-3rd-Quarter.pdf
    sha256: '6e8de4b1da5c2ab4e116c9f5a5c2b2be80aa69fc64359c0fd1334bd9ab65892d',
    listedAs: 'Q1',
    period: 'Q3',
    note: 'The city lists this form as its 2025 first-quarter report, but the form and the file name say quarter 3. The 2025 first-quarter statement has not been found.',
    checked:
      '2026-12-20: the form prints "Calendar Year: 2025, Quarter: 3" (cash at end of period ₱9,912,982,097.32).',
  },
  {
    // https://paranaque.gov.ph/wp-content/uploads/2026/01/PROGRAM-APPROPRIATION-AND-OBLIGATION-BY-OBJECT-OF-EXPENDITURE-1.pdf
    sha256: 'af9fab88bef2f26017c822de94de541647e524cde1654a9de81378d9d1084f28',
    listedAs: 'Q1',
    period: 'annual',
    note: 'The city posted this with its first-quarter 2026 reports, but it is the budget for the whole of 2026 (FDPP Form 1b, Annual Budget Report), not a quarterly report.',
    checked:
      '2026-12-20: the form prints "Calendar Year: 2026" and no quarter; its three pages total ₱13,500,000,000.00.',
  },
  {
    // https://paranaque.gov.ph/wp-content/uploads/2023/08/National-Tax-Allotment.pdf
    sha256: '8192536e87e952f7716af12478bd3f62b742ccda3559c937aa14501860a4d689',
    listedAs: 'unknown',
    period: 'Q2',
    note: 'The city lists this as "National Tax Allotment" with no quarter. It is the 20% Development Fund\'s report (FDP Form 7) for the 2nd quarter of 2023.',
    checked:
      '2026-12-21: all three pages print "Utilization of the 20% of the National Tax Allotment", "Calendar Year: 2023", "Quarter: 2".',
  },
];
