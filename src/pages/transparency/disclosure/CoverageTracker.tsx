import { Check, Minus, X } from 'lucide-react';

import {
  Coverage,
  CoverageCell,
  CoverageStatus,
  cleanTitle,
} from '@/data/transparency/fullDisclosure';
import { cn } from '@/lib/utils';

const STATUS_TEXT: Record<CoverageStatus, string> = {
  posted: 'Posted',
  'not-found': "Not found on the city's site",
  'not-over': 'Quarter not over yet',
};

function StatusIcon({ status }: { status: CoverageStatus }) {
  if (status === 'posted') return <Check className='h-3.5 w-3.5' />;
  if (status === 'not-found') return <X className='h-3.5 w-3.5' />;
  return <Minus className='h-3.5 w-3.5' />;
}

const CELL_STYLES: Record<CoverageStatus, string> = {
  posted:
    'bg-kapwa-bg-success-weak text-kapwa-text-success border-kapwa-border-success hover:ring-2 hover:ring-kapwa-border-success',
  'not-found':
    'bg-kapwa-bg-danger-weak text-kapwa-text-danger border-kapwa-border-danger',
  'not-over':
    'bg-kapwa-bg-surface-raised text-kapwa-text-disabled border-kapwa-border-weak',
};

function Cell({ cell, label }: { cell: CoverageCell; label: string }) {
  const description = `${label}, ${cell.year} ${cell.quarter}: ${STATUS_TEXT[cell.status]}`;
  const box = cn(
    'mx-auto flex h-7 w-7 items-center justify-center rounded-md border transition-shadow',
    CELL_STYLES[cell.status]
  );
  const firstFile = cell.reports[0]?.assets[0];

  return (
    <td className='px-0.5 py-1.5 text-center'>
      {cell.status === 'posted' && firstFile ? (
        <a
          href={firstFile.source_url}
          target='_blank'
          rel='noreferrer'
          className={box}
          title={`${cleanTitle(cell.reports[0].title)} — open the official file`}
          aria-label={`${description}. Open the official file.`}
        >
          <StatusIcon status={cell.status} />
        </a>
      ) : (
        <span className={box} title={description} aria-label={description}>
          <StatusIcon status={cell.status} />
        </span>
      )}
    </td>
  );
}

export default function CoverageTracker({ coverage }: { coverage: Coverage }) {
  return (
    <div className='space-y-4'>
      <div className='overflow-x-auto'>
        <table className='w-full min-w-[760px] border-collapse text-sm'>
          <caption className='sr-only'>
            Quarterly Full Disclosure reports found on the city&apos;s site, by
            quarter
          </caption>
          <thead>
            <tr className='text-kapwa-text-strong text-xs font-bold'>
              <th
                rowSpan={2}
                scope='col'
                className='bg-kapwa-bg-surface sticky left-0 z-10 min-w-[180px] px-3 py-2 text-left align-bottom'
              >
                Report
              </th>
              {coverage.years.map(year => (
                <th
                  key={year}
                  colSpan={4}
                  scope='colgroup'
                  className='border-kapwa-border-weak border-l px-1 pt-2 text-center'
                >
                  {year}
                </th>
              ))}
              <th
                rowSpan={2}
                scope='col'
                className='border-kapwa-border-weak border-l px-3 py-2 text-right align-bottom'
              >
                Posted
              </th>
            </tr>
            <tr className='text-kapwa-text-disabled text-[10px] font-bold tracking-wider uppercase'>
              {coverage.years.flatMap(year =>
                ['Q1', 'Q2', 'Q3', 'Q4'].map(q => (
                  <th
                    key={`${year}-${q}`}
                    scope='col'
                    className={cn(
                      'px-0.5 pb-2 text-center',
                      q === 'Q1' && 'border-kapwa-border-weak border-l'
                    )}
                  >
                    {q}
                  </th>
                ))
              )}
            </tr>
          </thead>
          <tbody className='divide-kapwa-border-weak divide-y'>
            {coverage.rows.map(row => (
              <tr key={row.category}>
                <th
                  scope='row'
                  className='bg-kapwa-bg-surface text-kapwa-text-strong sticky left-0 z-10 px-3 py-1.5 text-left text-xs font-semibold'
                >
                  {row.label}
                </th>
                {row.cells.map(cell => (
                  <Cell
                    key={`${cell.year}-${cell.quarter}`}
                    cell={cell}
                    label={row.label}
                  />
                ))}
                <td className='border-kapwa-border-weak text-kapwa-text-strong border-l px-3 py-1.5 text-right font-mono text-xs font-bold whitespace-nowrap'>
                  {row.posted} / {row.expected}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className='text-kapwa-text-support flex flex-wrap gap-x-6 gap-y-2 text-xs'>
        {(['posted', 'not-found', 'not-over'] as CoverageStatus[]).map(s => (
          <li key={s} className='flex items-center gap-2'>
            <span
              className={cn(
                'flex h-5 w-5 items-center justify-center rounded border',
                CELL_STYLES[s]
              )}
              aria-hidden='true'
            >
              <StatusIcon status={s} />
            </span>
            {STATUS_TEXT[s]}
          </li>
        ))}
      </ul>

      {coverage.undated.length > 0 && (
        <p className='text-kapwa-text-disabled text-xs leading-relaxed'>
          Also posted without a quarter, so not placed in the grid:{' '}
          {coverage.undated
            .map(r => `${cleanTitle(r.title)} (${r.year})`)
            .join('; ')}
          .
        </p>
      )}
    </div>
  );
}
