import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSearch,
  Library,
} from 'lucide-react';

import { Panel, Section } from '../budget-vs-actual/shared';
import { sourcesOfYear } from './format';

import { Badge } from '@/components/ui/Badge';

import { CityBudgetYear, cityBudget } from '@/data/transparency/cityBudget';

/** Where the sources agree, and where and why they don't. */
export function Checks({ year }: { year: CityBudgetYear }) {
  if (!year.checks.length) return null;
  return (
    <Panel
      id='checks'
      title='Do the sources agree?'
      icon={FileSearch}
      intro="Where two sources report the same money, we compare them to the centavo. A difference isn't always an error: they often count different things."
    >
      <ul className='space-y-3'>
        {year.checks.map(c => (
          <li key={c.what} className='flex items-start gap-2 text-xs'>
            {c.agrees ? (
              <CheckCircle2
                className='text-kapwa-text-success mt-0.5 h-4 w-4 shrink-0'
                aria-label='Agree'
              />
            ) : (
              <AlertTriangle
                className='text-kapwa-text-warning mt-0.5 h-4 w-4 shrink-0'
                aria-label='Differ'
              />
            )}
            <div>
              <p className='text-kapwa-text-strong font-semibold'>{c.what}</p>
              <p className='text-kapwa-text-support leading-relaxed'>
                {c.detail}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function downloadJson() {
  const blob = new Blob([JSON.stringify(cityBudget, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'paranaque-city-budget.json';
  a.click();
  URL.revokeObjectURL(url);
}

/** Every document the year's figures come from, and the data as a file. */
export function Sources({ year }: { year: CityBudgetYear }) {
  const ids = sourcesOfYear(year);
  return (
    <Section
      id='sources'
      step='Sources'
      title='Where these figures come from'
      lead='Every figure on this page names one of these documents. Audited figures come from the Commission on Audit; the rest are as the city reported them.'
    >
      <Panel title='Documents' icon={Library}>
        <ul className='divide-kapwa-border-weak divide-y'>
          {ids.map(id => {
            const s = cityBudget.sources[id];
            return (
              <li
                key={id}
                className='flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs'
              >
                <span>
                  <a
                    href={s.url}
                    target='_blank'
                    rel='noreferrer'
                    className='text-kapwa-text-brand inline-flex items-center gap-1 font-semibold underline'
                  >
                    {s.title}
                    <ExternalLink className='h-3 w-3' aria-hidden='true' />
                  </a>
                  <span className='text-kapwa-text-support block'>
                    {s.publisher}
                  </span>
                </span>
                <Badge variant={s.status === 'audited' ? 'success' : 'slate'}>
                  {s.status === 'audited'
                    ? 'Audited'
                    : 'As reported by the city'}
                </Badge>
              </li>
            );
          })}
        </ul>
        <button
          type='button'
          onClick={downloadJson}
          className='border-kapwa-border-weak text-kapwa-text-brand hover:border-kapwa-border-brand inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold'
        >
          <Download className='h-4 w-4' aria-hidden='true' />
          Download the data (JSON, {cityBudget.years[0].year} to{' '}
          {cityBudget.years[cityBudget.years.length - 1].year})
        </button>
      </Panel>
    </Section>
  );
}
