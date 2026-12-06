import { useMemo } from 'react';

import {
  CalendarRange,
  ClipboardCheck,
  ExternalLink,
  FileStack,
  FolderOpen,
  Grid3x3,
  History,
  ShieldCheck,
} from 'lucide-react';

import { DetailSection, ModuleHeader } from '@/components/layout/PageLayouts';
import { CardGrid } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';
import {
  TRACKER_FIRST_YEAR,
  buildCoverage,
  disclosureReports,
  latestCheck,
} from '@/data/transparency/fullDisclosure';
import { lguLabels } from '@/lib/lguLabels';

import CoverageTracker from './CoverageTracker';
import ReportLibrary from './ReportLibrary';

const formatDate = (date: Date) =>
  date.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Manila',
  });

/** The city's Full Disclosure pages the reports were found on, newest first. */
function sourcePages() {
  const pages = new Map<string, number>();
  for (const r of disclosureReports) {
    pages.set(r.index_url, Math.max(pages.get(r.index_url) ?? 0, r.year));
  }
  return [...pages.entries()].sort((a, b) => b[1] - a[1]).map(([url]) => url);
}

export default function FullDisclosurePage() {
  const asOf = useMemo(() => latestCheck(disclosureReports), []);
  const coverage = useMemo(
    () => buildCoverage(disclosureReports, { asOf: asOf ?? new Date() }),
    [asOf]
  );
  const pages = useMemo(sourcePages, []);

  const fileCount = disclosureReports.reduce((n, r) => n + r.assets.length, 0);
  const years = disclosureReports.map(r => r.year);
  const posted = coverage.rows.reduce((n, r) => n + r.posted, 0);
  const expected = coverage.rows.reduce((n, r) => n + r.expected, 0);

  return (
    <div className='animate-in fade-in mx-auto max-w-full space-y-8 px-4 pb-20 duration-500 md:px-8'>
      <ModuleHeader
        title='Full Disclosure Reports'
        description={`The financial reports the ${lguLabels.fullName} has posted under the Full Disclosure Policy, each with a link to the official file and a checksum to verify it.`}
      />

      <CardGrid columns={4}>
        <StatCard
          icon={FileStack}
          label='Reports'
          value={disclosureReports.length.toLocaleString()}
          subtext={`${fileCount.toLocaleString()} files`}
          iconBg='bg-kapwa-bg-surface-raised text-kapwa-text-strong'
        />
        <StatCard
          icon={CalendarRange}
          label='Years Covered'
          value={`${Math.min(...years)}–${Math.max(...years)}`}
          subtext='By the period each report covers'
          iconBg='bg-kapwa-bg-brand-weak text-kapwa-text-brand'
        />
        <StatCard
          icon={ClipboardCheck}
          label='Quarterly Reports Found'
          value={`${posted} of ${expected}`}
          subtext={`Since ${TRACKER_FIRST_YEAR}, in finished quarters`}
          iconBg='bg-kapwa-green-50 text-kapwa-green-600'
        />
        <StatCard
          icon={History}
          label='Last Checked'
          value={asOf ? formatDate(asOf) : '—'}
          subtext="Latest visit to the city's website"
          iconBg='bg-kapwa-bg-surface-raised text-kapwa-text-strong'
        />
      </CardGrid>

      <DetailSection title='Quarterly Report Tracker' icon={Grid3x3}>
        <div className='space-y-4'>
          <p className='text-kapwa-text-support text-sm leading-relaxed'>
            The Full Disclosure Policy asks local governments to post these
            reports every quarter. Each square shows whether the report for that
            quarter was found on the city&apos;s Full Disclosure pages. A red
            square means it was not there when the pages were last checked. It
            does not mean the report was never made. Select a green square to
            open the official file.
          </p>
          <CoverageTracker coverage={coverage} />
        </div>
      </DetailSection>

      <DetailSection title='Document Library' icon={FolderOpen}>
        <ReportLibrary reports={disclosureReports} />
      </DetailSection>

      <div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
        <DetailSection title='How to Check a File' icon={ShieldCheck}>
          <div className='text-kapwa-text-support space-y-3 text-sm leading-relaxed'>
            <p>
              Each file was archived when it was found. Its SHA-256 checksum
              works like a fingerprint. Download the file from the city&apos;s
              site and compute its checksum. If the two match, you have exactly
              the file that was archived. If they differ, the file on the
              city&apos;s site has changed since then.
            </p>
            <div>
              <p className='text-kapwa-text-strong text-xs font-bold'>
                Windows
              </p>
              <code className='bg-kapwa-bg-surface-raised text-kapwa-text-strong mt-1 block overflow-x-auto rounded-md px-3 py-2 font-mono text-xs'>
                certutil -hashfile &quot;report.pdf&quot; SHA256
              </code>
            </div>
            <div>
              <p className='text-kapwa-text-strong text-xs font-bold'>
                macOS or Linux
              </p>
              <code className='bg-kapwa-bg-surface-raised text-kapwa-text-strong mt-1 block overflow-x-auto rounded-md px-3 py-2 font-mono text-xs'>
                shasum -a 256 report.pdf
              </code>
            </div>
          </div>
        </DetailSection>

        <DetailSection title='Official Sources' icon={ExternalLink}>
          <div className='text-kapwa-text-support space-y-3 text-sm leading-relaxed'>
            <p>
              The files stay on the city&apos;s website; this page only lists
              and links to them. The reports were found on these pages:
            </p>
            <ul className='space-y-1.5'>
              {pages.map(url => (
                <li key={url}>
                  <a
                    href={url}
                    target='_blank'
                    rel='noreferrer'
                    className='text-kapwa-text-brand inline-flex items-center gap-1.5 text-xs font-bold break-all hover:underline'
                  >
                    <ExternalLink className='h-3 w-3 shrink-0' />
                    {url.replace(/^https:\/\//, '')}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
