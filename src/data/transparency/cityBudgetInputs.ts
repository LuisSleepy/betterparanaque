/**
 * The inputs `buildCityBudget` reads, from the site's data files. Shared by
 * `scripts/city-budget/build.ts`, which writes `city-budget.json`, and by the
 * test that checks that file is up to date.
 */
import type {
  BlgfQuarter,
  CityBudgetInputs,
  FundFigureRow,
} from './cityBudgetBuild';
import { coaBudgetVsActual, coaYears } from './coaBudgetVsActual';
import localFigures from './full-disclosure/local_figures.json';
import { disclosureReports } from './fullDisclosure';
import { cityForms } from './fundForms';
import sre from './sre.json';

/** The years the City Budget page shows. */
export const CITY_BUDGET_YEARS = [2022, 2023, 2024, 2025, 2026];

export const cityBudgetInputs: CityBudgetInputs = {
  years: CITY_BUDGET_YEARS,
  coaYears,
  coaSourceUrl: coaBudgetVsActual.source.index_url,
  blgf: sre as unknown as BlgfQuarter[],
  fundFigures: (localFigures as unknown as { rows: FundFigureRow[] }).rows,
  reports: disclosureReports,
  forms: cityForms,
};
