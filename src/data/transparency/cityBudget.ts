/**
 * The City Budget page's data: `city-budget/city-budget.json`, built by
 * `npm run city-budget:build` (see `cityBudgetBuild.ts` and the README in
 * that folder). Don't edit the JSON by hand.
 */
import type {
  CityBudgetFile,
  CityBudgetYear,
  Figure,
  Source,
} from './cityBudgetBuild';
import cityBudgetFile from './city-budget/city-budget.json';

export type {
  AuditedYear,
  Basis,
  Breakdown,
  Check,
  CityBudgetFile,
  CityBudgetYear,
  Figure,
  Fund,
  Service,
  SoFarYear,
  Source,
} from './cityBudgetBuild';

export const cityBudget = cityBudgetFile as unknown as CityBudgetFile;

export const cityBudgetYear = (year: number): CityBudgetYear | undefined =>
  cityBudget.years.find(y => y.year === year);

/** The source a figure (or a fund breakdown) names. */
export const sourceOf = (figure: Pick<Figure, 'source'>): Source => {
  const source = cityBudget.sources[figure.source];
  if (!source) throw new Error(`Unknown source "${figure.source}"`);
  return source;
};

/** A figure's amount in pesos, as a number for display and charts. */
export const amountOf = (figure: Pick<Figure, 'amount'>): number =>
  Number(figure.amount);
