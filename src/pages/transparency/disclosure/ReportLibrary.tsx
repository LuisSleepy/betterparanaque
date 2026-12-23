import { useMemo, useState } from 'react';

import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Info,
  Search,
} from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import SearchInput from '@/components/ui/SearchInput';
import {
  DisclosureAsset,
  DisclosureReport,
  categoryLabel,
  cleanTitle,
  fileTypeLabel,
  filterReports,
  formatFileSize,
  periodLabel,
} from '@/data/transparency/fullDisclosure';

/** Reports with more files than this show the rest behind a button. */
const FILES_SHOWN = 3;

const selectClass =
  'border-kapwa-border-weak bg-kapwa-bg-surface text-kapwa-text-strong focus:border-kapwa-border-brand focus:ring-kapwa-border-brand h-11 rounded-lg border px-3 text-sm focus:ring-1 focus:outline-none';

function Checksum({ sha256 }: { sha256: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sha256);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be refused; the checksum stays on screen to copy.
    }
  };

  return (
    <div className='flex min-w-0 items-center gap-1.5'>
      <span className='text-kapwa-text-disabled shrink-0 text-[10px] font-bold tracking-wider uppercase'>
        SHA-256
      </span>
      <code
        className='text-kapwa-text-support min-w-0 truncate font-mono text-[11px]'
        title={sha256}
      >
        {sha256}
      </code>
      <button
        type='button'
        onClick={copy}
        className='text-kapwa-text-disabled hover:text-kapwa-text-brand shrink-0 rounded p-1 transition-colors'
        aria-label={copied ? 'Checksum copied' : 'Copy checksum'}
        title={copied ? 'Copied' : 'Copy checksum'}
      >
        {copied ? (
          <Check className='h-3.5 w-3.5' />
        ) : (
          <Copy className='h-3.5 w-3.5' />
        )}
      </button>
    </div>
  );
}

function FileRow({ asset }: { asset: DisclosureAsset }) {
  const details = [
    fileTypeLabel(asset.media_type),
    formatFileSize(asset.size_bytes),
    asset.page_count
      ? `${asset.page_count} page${asset.page_count === 1 ? '' : 's'}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className='flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4'>
      <a
        href={asset.source_url}
        target='_blank'
        rel='noreferrer'
        className='text-kapwa-text-brand inline-flex shrink-0 items-center gap-1.5 text-xs font-bold hover:underline'
      >
        <ExternalLink className='h-3.5 w-3.5' />
        Open {details}
      </a>
      <Checksum sha256={asset.sha256} />
    </li>
  );
}

function ReportRow({ report }: { report: DisclosureReport }) {
  const [showAll, setShowAll] = useState(false);
  const files = showAll ? report.assets : report.assets.slice(0, FILES_SHOWN);

  return (
    <li className='space-y-3 px-4 py-4 sm:px-6'>
      <div className='flex flex-col gap-2 xl:flex-row xl:items-start xl:justify-between'>
        <div className='space-y-1'>
          <p className='text-kapwa-text-strong leading-snug font-bold'>
            {cleanTitle(report.title)}
          </p>
          {report.correction && (
            <p className='text-kapwa-text-support flex items-start gap-1.5 text-xs leading-relaxed'>
              <Info
                className='text-kapwa-text-brand mt-0.5 h-3.5 w-3.5 shrink-0'
                aria-hidden='true'
              />
              <span>{report.correction.note}</span>
            </p>
          )}
        </div>
        <div className='flex shrink-0 flex-wrap gap-1.5'>
          <Badge variant='primary' className='text-[10px]'>
            {categoryLabel(report.category)}
          </Badge>
          <Badge variant='slate' className='text-[10px]'>
            {periodLabel(report)}
          </Badge>
        </div>
      </div>
      <ul className='space-y-2'>
        {files.map(asset => (
          <FileRow key={asset.sha256 + asset.source_url} asset={asset} />
        ))}
      </ul>
      {report.assets.length > FILES_SHOWN && (
        <button
          type='button'
          onClick={() => setShowAll(v => !v)}
          className='text-kapwa-text-brand text-xs font-bold hover:underline'
          aria-expanded={showAll}
        >
          {showAll
            ? 'Show fewer files'
            : `Show all ${report.assets.length} files`}
        </button>
      )}
    </li>
  );
}

export default function ReportLibrary({
  reports,
}: {
  reports: DisclosureReport[];
}) {
  const [query, setQuery] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [category, setCategory] = useState<string | null>(null);

  const years = useMemo(
    () => [...new Set(reports.map(r => r.year))].sort((a, b) => b - a),
    [reports]
  );
  const categories = useMemo(
    () =>
      [...new Set(reports.map(r => r.category))].sort((a, b) =>
        categoryLabel(a).localeCompare(categoryLabel(b))
      ),
    [reports]
  );
  const results = useMemo(
    () => filterReports(reports, { query, year, category }),
    [reports, query, year, category]
  );
  const byYear = useMemo(() => {
    const groups = new Map<number, DisclosureReport[]>();
    for (const r of results) {
      groups.set(r.year, [...(groups.get(r.year) ?? []), r]);
    }
    return [...groups.entries()];
  }, [results]);

  const filtered = query !== '' || year !== null || category !== null;

  return (
    <div className='space-y-4'>
      <div className='flex flex-col gap-3 sm:flex-row sm:flex-wrap'>
        <SearchInput
          value={query}
          onChangeValue={setQuery}
          placeholder='Search reports...'
          className='sm:min-w-[240px] sm:flex-1'
        />
        <label className='sr-only' htmlFor='disclosure-year'>
          Year
        </label>
        <select
          id='disclosure-year'
          value={year ?? ''}
          onChange={e =>
            setYear(e.target.value ? Number(e.target.value) : null)
          }
          className={selectClass}
        >
          <option value=''>All years</option>
          {years.map(y => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <label className='sr-only' htmlFor='disclosure-category'>
          Report type
        </label>
        <select
          id='disclosure-category'
          value={category ?? ''}
          onChange={e => setCategory(e.target.value || null)}
          className={selectClass}
        >
          <option value=''>All report types</option>
          {categories.map(c => (
            <option key={c} value={c}>
              {categoryLabel(c)}
            </option>
          ))}
        </select>
      </div>

      <div className='text-kapwa-text-disabled flex items-center justify-between text-xs'>
        <p aria-live='polite'>
          {results.length === reports.length
            ? `${reports.length} reports`
            : `${results.length} of ${reports.length} reports`}
        </p>
        {filtered && (
          <button
            type='button'
            onClick={() => {
              setQuery('');
              setYear(null);
              setCategory(null);
            }}
            className='text-kapwa-text-brand font-bold hover:underline'
          >
            Clear filters
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <EmptyState
          title='No Reports Found'
          message='Try another search term, year or report type.'
          icon={Search}
        />
      ) : (
        <div className='space-y-6'>
          {byYear.map(([y, items]) => (
            <section
              key={y}
              aria-labelledby={`disclosure-${y}`}
              className='border-kapwa-border-weak bg-kapwa-bg-surface overflow-hidden rounded-xl border shadow-sm'
            >
              <h4
                id={`disclosure-${y}`}
                className='border-kapwa-border-weak bg-kapwa-bg-surface-raised text-kapwa-text-strong flex items-center gap-2 border-b px-4 py-3 text-sm font-bold sm:px-6'
              >
                <FileText className='text-kapwa-text-brand h-4 w-4' />
                {y}
                <span className='text-kapwa-text-disabled font-normal'>
                  · {items.length} report{items.length === 1 ? '' : 's'}
                </span>
              </h4>
              <ul className='divide-kapwa-border-weak divide-y'>
                {items.map(r => (
                  <ReportRow key={r.id} report={r} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
