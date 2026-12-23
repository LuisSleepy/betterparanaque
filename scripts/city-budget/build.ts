/**
 * Writes src/data/transparency/city-budget/city-budget.json, the City Budget
 * page's data, from the site's other data files.
 *
 * Usage: npm run city-budget:build
 *
 * See src/data/transparency/city-budget/README.md.
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildCityBudget } from '../../src/data/transparency/cityBudgetBuild';
import { cityBudgetInputs } from '../../src/data/transparency/cityBudgetInputs';
import { cityForms, formProblems } from '../../src/data/transparency/fundForms';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'src/data/transparency/city-budget/city-budget.json');

// Refuse to build from a form that doesn't add up.
const problems = cityForms.flatMap(f =>
  formProblems(f).map(p => `${f.id}: ${p}`)
);
if (problems.length) {
  console.error('fund-forms.json has problems:\n  ' + problems.join('\n  '));
  process.exit(1);
}

const data = buildCityBudget(cityBudgetInputs);
writeFileSync(OUT, JSON.stringify(data, null, 2) + '\n');

const forms = new Set(
  data.years
    .flatMap(y => y.funds.map(f => f.breakdown?.form_id))
    .filter(Boolean)
);
console.log(
  `Wrote ${OUT}\n  years: ${data.years.map(y => `${y.year} (${y.status})`).join(', ')}\n  sources: ${Object.keys(data.sources).length}\n  fund breakdowns: ${forms.size}`
);
