import {
  ExternalLink,
  HardHat,
  HeartHandshake,
  ShieldAlert,
} from 'lucide-react';

import { Panel, Section } from '../budget-vs-actual/shared';
import { TD_NUM, TH_ROW } from '../budget-vs-actual/utils';
import { percent, pesoOf, shareOf } from './format';

import { cityBudget } from '@/data/transparency/cityBudget';
import {
  DisclosureReport,
  disclosureReports,
} from '@/data/transparency/fullDisclosure';
import {
  Project,
  ProjectList,
  latestList,
  listTotal,
  projectLists,
  projectsByBarangay,
} from '@/data/transparency/projectLists';

const QUARTER_NAMES: Record<string, string> = {
  Q1: '1st quarter',
  Q2: '2nd quarter',
  Q3: '3rd quarter',
  Q4: '4th quarter',
};

/** The city's file for a list, to link from its heading. */
function listUrl(list: ProjectList): string | undefined {
  const report: DisclosureReport | undefined = disclosureReports.find(
    r => r.id === list.source.report_id
  );
  return report?.assets.find(a => a.sha256 === list.source.sha256)?.source_url;
}

function TranscribedNote() {
  return (
    <p className='text-kapwa-text-warning flex items-start gap-1.5 text-xs'>
      <ShieldAlert className='mt-0.5 h-3.5 w-3.5 shrink-0' aria-hidden='true' />
      As reported by the city, copied by hand from its scans. Every printed
      total adds up, but a second person hasn&apos;t checked each row yet.
    </p>
  );
}

/** What the project is at, in the city's words: % done, or its remarks. */
const statusOf = (p: Project) =>
  [p.percent_complete, p.remarks]
    .filter(s => s && s !== '-' && s !== 'n/a')
    .join(' · ') || '–';

/** The projects the city reported for the year: the 20% fund's and the trust funds'. */
export function Projects({ year }: { year: number }) {
  const development = projectLists
    .filter(l => l.list === 'development_fund' && l.year === year)
    .sort((a, b) => a.quarter.localeCompare(b.quarter));
  const trust = latestList('trust_fund', year);
  if (!development.length && !trust) return null;
  const notPosted = cityBudget.years
    .find(y => y.year === year)
    ?.funds.find(f => f.id === 'development_fund')?.city_reports?.not_posted;

  return (
    <Section
      id='projects'
      step='Projects'
      title={`Projects the city reported, ${year}`}
      lead="Two lists the city posts every quarter under the Full Disclosure Policy. They say what was planned and how far it got, in the city's words; they aren't audited."
    >
      {development.length > 0 && (
        <Panel
          title='20% Development Fund projects'
          icon={HardHat}
          intro={`Each quarter the city lists new projects for the fund, so the year's projects are all its quarters together. "Cost" is the planned cost; most rows leave progress blank.${
            notPosted?.length
              ? ` No list was posted for the ${notPosted.map(q => QUARTER_NAMES[q]).join(' and ')}.`
              : ''
          }`}
        >
          <TranscribedNote />
          <ByBarangay
            year={year}
            quarters={development.map(l => QUARTER_NAMES[l.quarter])}
          />
          {development.map(list => (
            <DevelopmentQuarter key={list.id} list={list} />
          ))}
        </Panel>
      )}
      {trust && <TrustList list={trust} />}
    </Section>
  );
}

/** "a, b and c" */
const listOf = (items: string[]) =>
  items.length < 2
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/**
 * The year's 20% Development Fund projects by the barangay the city's list
 * places them in. Every barangay is listed, so one with no project shows;
 * rows naming several barangays or none stay apart, never split.
 */
function ByBarangay({ year, quarters }: { year: number; quarters: string[] }) {
  const by = projectsByBarangay(year);
  const row = (
    key: string,
    label: string,
    projects: number,
    planned: string,
    muted = false
  ) => {
    const share = shareOf(planned, by.total) ?? 0;
    return (
      <tr key={key}>
        <th
          scope='row'
          className={`py-2 pr-3 text-left text-xs font-medium ${muted ? 'text-kapwa-text-support' : 'text-kapwa-text-strong'}`}
        >
          {label}
          <div
            className='bg-kapwa-bg-surface-raised mt-1.5 h-2 w-full rounded-full'
            aria-hidden='true'
          >
            <div
              className={`h-2 rounded-full ${muted ? 'bg-kapwa-gray-400' : 'bg-kapwa-bg-brand-default'}`}
              style={{ width: `${share * 100}%` }}
            />
          </div>
        </th>
        <td className={TD_NUM}>{projects || '–'}</td>
        <td className={TD_NUM}>{projects ? pesoOf(planned) : '–'}</td>
        <td className={TD_NUM}>
          {!projects ? '–' : share < 0.005 ? 'under 1%' : percent(share)}
        </td>
      </tr>
    );
  };
  const none = by.barangays.filter(b => b.projects === 0).map(b => b.name);
  return (
    <div className='space-y-2'>
      <h3 className='text-kapwa-text-strong text-sm font-bold'>
        Where the projects are
      </h3>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        Planned cost by the barangay the city&apos;s list names, from the{' '}
        {quarters.length === 4
          ? 'four quarterly lists'
          : `${listOf(quarters.map(q => q.replace(' quarter', '')))} quarter lists`}{' '}
        of {year}.{' '}
        {none.length > 0 &&
          `${listOf(none)} ${none.length === 1 ? 'has' : 'have'} no project listed.`}
      </p>
      <div className='overflow-x-auto'>
        <table className='w-full border-collapse text-sm'>
          <caption className='sr-only'>
            20% Development Fund projects by barangay, {year}: number of
            projects, planned cost and share of the year&apos;s planned cost
          </caption>
          <thead>
            <tr className={TH_ROW}>
              <th scope='col' className='py-2 pr-3 text-left'>
                Barangay
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                Projects
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                Planned cost
              </th>
              <th scope='col' className='py-2 pl-3 text-right'>
                Share
              </th>
            </tr>
          </thead>
          <tbody className='divide-kapwa-border-weak divide-y'>
            {by.barangays.map(b => row(b.psgc, b.name, b.projects, b.planned))}
          </tbody>
          <tbody className='divide-kapwa-border-weak border-kapwa-border-strong divide-y border-t'>
            {by.several.projects > 0 &&
              row(
                'several',
                'More than one barangay',
                by.several.projects,
                by.several.planned,
                true
              )}
            {by.unplaced.projects > 0 &&
              row(
                'unplaced',
                'Citywide, or no barangay named',
                by.unplaced.projects,
                by.unplaced.planned,
                true
              )}
          </tbody>
          <tfoot>
            <tr className='border-kapwa-border-strong border-t'>
              <th
                scope='row'
                className='text-kapwa-text-strong py-2 pr-3 text-left text-xs font-bold'
              >
                All projects
              </th>
              <td className={`${TD_NUM} font-bold`}>
                {by.barangays.reduce((n, b) => n + b.projects, 0) +
                  by.several.projects +
                  by.unplaced.projects}
              </td>
              <td className={`${TD_NUM} font-bold`}>{pesoOf(by.total)}</td>
              <td className={`${TD_NUM} font-bold`}>100%</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        The barangay is the one in the list&apos;s location column, as the city
        printed it; projects that name more than one barangay or none are kept
        apart, not split. This is planned cost for the 20% Development Fund
        only: no source places the rest of the city&apos;s spending by barangay,
        and there is no per-person figure because the barangays&apos; 2024
        census counts aren&apos;t in the portal yet.
      </p>
    </div>
  );
}

function ListHeading({
  list,
  children,
}: {
  list: ProjectList;
  children: string;
}) {
  const url = listUrl(list);
  return (
    <span className='flex flex-wrap items-baseline justify-between gap-2'>
      <span className='text-kapwa-text-strong font-semibold'>{children}</span>
      {url && (
        <a
          href={url}
          target='_blank'
          rel='noreferrer'
          className='text-kapwa-text-brand inline-flex items-center gap-1 text-xs font-normal underline'
          onClick={e => e.stopPropagation()}
        >
          The city&apos;s report
          <ExternalLink className='h-3 w-3' aria-hidden='true' />
        </a>
      )}
    </span>
  );
}

function DevelopmentQuarter({ list }: { list: ProjectList }) {
  const sectorLabel = (id: string | null) =>
    list.sectors.find(s => s.id === id)?.label ?? '–';
  return (
    <details className='border-kapwa-border-weak rounded-xl border p-3'>
      <summary className='cursor-pointer text-sm'>
        <ListHeading list={list}>
          {`${QUARTER_NAMES[list.quarter]}: ${list.projects.length} projects, ${pesoOf(listTotal(list))} planned`}
        </ListHeading>
      </summary>
      <div className='overflow-x-auto pt-3'>
        <table className='w-full border-collapse text-sm'>
          <caption className='sr-only'>
            20% Development Fund projects, {QUARTER_NAMES[list.quarter]}{' '}
            {list.year}
          </caption>
          <thead>
            <tr className={TH_ROW}>
              <th scope='col' className='py-2 pr-3 text-left'>
                Project
              </th>
              <th
                scope='col'
                className='hidden px-3 py-2 text-left md:table-cell'
              >
                Area
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                Cost
              </th>
              <th
                scope='col'
                className='hidden py-2 pl-3 text-left sm:table-cell'
              >
                Status
              </th>
            </tr>
          </thead>
          <tbody className='divide-kapwa-border-weak divide-y'>
            {list.projects.map((p, i) => (
              <tr key={`${list.id}-${i}`}>
                <th
                  scope='row'
                  className='text-kapwa-text-strong py-2 pr-3 text-left text-xs font-medium'
                >
                  {p.name}
                  <span className='text-kapwa-text-support block font-normal'>
                    {[p.location, sectorLabel(p.sector)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </th>
                <td className='text-kapwa-text-support hidden px-3 py-2 text-xs md:table-cell'>
                  {p.category ?? '–'}
                </td>
                <td className={TD_NUM}>{pesoOf(p.total_cost)}</td>
                <td className='text-kapwa-text-support hidden py-2 pl-3 text-xs sm:table-cell'>
                  {statusOf(p)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.notes.length > 0 && (
          <ul className='text-kapwa-text-support list-disc pt-2 pl-5 text-xs'>
            {list.notes.map(n => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

function TrustList({ list }: { list: ProjectList }) {
  return (
    <Panel
      title='Programs paid from trust funds'
      icon={HeartHandshake}
      intro={`Money the city holds for a set purpose, such as DOH grants, PCSO and PAGCOR donations and DILG incentives: not part of the city's own budget above. The list repeats every program still running, so this is the latest one, ${QUARTER_NAMES[list.quarter]} ${list.year}.`}
    >
      <TranscribedNote />
      <details className='border-kapwa-border-weak rounded-xl border p-3'>
        <summary className='cursor-pointer text-sm'>
          <ListHeading list={list}>
            {`${list.projects.length} programs, ${pesoOf(listTotal(list))} in total`}
          </ListHeading>
        </summary>
        <div className='overflow-x-auto pt-3'>
          <table className='w-full border-collapse text-sm'>
            <caption className='sr-only'>
              Programs paid from trust funds, {QUARTER_NAMES[list.quarter]}{' '}
              {list.year}
            </caption>
            <thead>
              <tr className={TH_ROW}>
                <th scope='col' className='py-2 pr-3 text-left'>
                  Program
                </th>
                <th scope='col' className='px-3 py-2 text-right'>
                  Cost
                </th>
                <th
                  scope='col'
                  className='hidden px-3 py-2 text-right sm:table-cell'
                >
                  Spent so far
                </th>
                <th scope='col' className='py-2 pl-3 text-right'>
                  Done
                </th>
              </tr>
            </thead>
            <tbody className='divide-kapwa-border-weak divide-y'>
              {list.projects.map((p, i) => (
                <tr key={`${list.id}-${i}`}>
                  <th
                    scope='row'
                    className='text-kapwa-text-strong py-2 pr-3 text-left text-xs font-medium'
                  >
                    {p.name}
                    {p.date_started && (
                      <span className='text-kapwa-text-support block font-normal'>
                        Started {p.date_started}
                      </span>
                    )}
                  </th>
                  <td className={TD_NUM}>{pesoOf(p.total_cost)}</td>
                  <td className={`${TD_NUM} hidden sm:table-cell`}>
                    {pesoOf(p.cost_to_date)}
                  </td>
                  <td className='text-kapwa-text-strong py-2 pl-3 text-right text-xs'>
                    {p.percent_complete ?? '–'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.notes.length > 0 && (
            <ul className='text-kapwa-text-support list-disc pt-2 pl-5 text-xs'>
              {list.notes.map(n => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </Panel>
  );
}
