import { ExternalLink, FileText, ShieldAlert, Wallet } from 'lucide-react';

import { CantTell, Meter, Section } from '../budget-vs-actual/shared';
import { TD_NUM, TH_ROW } from '../budget-vs-actual/utils';
import { figurePeso, percent, pesoOf, shareOf } from './format';

import { Badge } from '@/components/ui/Badge';

import {
  Breakdown,
  CityBudgetYear,
  Fund,
  sourceOf,
} from '@/data/transparency/cityBudget';
import { CityReports } from '@/data/transparency/cityBudgetBuild';
import { centavos, pesos } from '@/data/transparency/fundForms';
import { listTotal, projectLists } from '@/data/transparency/projectLists';

const QUARTER_NAMES: Record<string, string> = {
  Q1: '1st quarter',
  Q2: '2nd quarter',
  Q3: '3rd quarter',
  Q4: '4th quarter',
};

/** The funds the law sets aside, each with its breakdown and the city's reports. */
export function Funds({ year }: { year: CityBudgetYear }) {
  return (
    <Section
      id='funds'
      step='Special funds'
      title={`Money set aside by law, ${year.year}`}
      lead={
        year.status === 'audited'
          ? "Each fund's budget and what was committed, from COA. Open a fund to see how the city says it was used, from the city's own quarterly form, and the reports it posted."
          : "What the city's own quarterly forms say each fund has used so far, against the year's proposed budget where it has one. Open a fund for the breakdown and the reports the city posted."
      }
    >
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
        {year.funds.map(f => (
          <FundCard key={f.id} fund={f} year={year} />
        ))}
      </div>
    </Section>
  );
}

function FundCard({ fund, year }: { fund: Fund; year: CityBudgetYear }) {
  const used = fund.used;
  const budget = fund.budget;
  const share = shareOf(used?.amount, budget?.amount);
  const usedWord = year.status === 'audited' ? 'used' : 'used so far';
  return (
    <article
      aria-labelledby={`fund-${fund.id}`}
      className='border-kapwa-border-weak bg-kapwa-bg-surface space-y-3 rounded-2xl border p-5'
    >
      <div className='flex flex-wrap items-start justify-between gap-2'>
        <h3
          id={`fund-${fund.id}`}
          className='text-kapwa-text-strong flex items-center gap-2 text-base font-bold'
        >
          <Wallet
            className='text-kapwa-text-brand h-5 w-5'
            aria-hidden='true'
          />
          {fund.label}
        </h3>
        {fund.included_in_service && (
          <Badge variant='slate'>
            Part of{' '}
            {year.services.find(s => s.id === fund.included_in_service)
              ?.label ?? fund.included_in_service}
          </Badge>
        )}
      </div>

      {used && budget ? (
        <div>
          <p className='text-kapwa-text-strong text-sm'>
            <span className='text-xl font-black'>{figurePeso(used)}</span>{' '}
            {usedWord} of {figurePeso(budget)}{' '}
            <span className='text-kapwa-text-support'>({percent(share)})</span>
          </p>
          <Meter final={Number(budget.amount)} actual={Number(used.amount)} />
        </div>
      ) : used ? (
        <p className='text-kapwa-text-strong text-sm'>
          <span className='text-xl font-black'>{figurePeso(used)}</span>{' '}
          {usedWord}
        </p>
      ) : budget ? (
        <p className='text-kapwa-text-strong text-sm'>
          <span className='text-xl font-black'>{figurePeso(budget)}</span>{' '}
          {budget.basis === 'appropriation_proposed'
            ? 'proposed budget'
            : 'budget'}
        </p>
      ) : (
        <p className='text-kapwa-text-support text-sm'>No figures yet.</p>
      )}

      {fund.missing && !(fund.id === 'sef' && !budget) && (
        <p className='text-kapwa-text-support text-xs leading-relaxed'>
          {fund.missing}
        </p>
      )}

      <FundLimits fund={fund} year={year.year} />

      {(fund.breakdown || fund.breakdown_missing || fund.city_reports) && (
        <details className='group border-kapwa-border-weak border-t pt-3'>
          <summary className='text-kapwa-text-brand cursor-pointer text-sm font-semibold'>
            {fund.breakdown
              ? 'How it was used'
              : fund.city_reports
                ? "The city's reports"
                : 'Why there is no breakdown'}
          </summary>
          <div className='space-y-4 pt-3'>
            {fund.breakdown ? (
              <BreakdownView
                fund={fund}
                breakdown={fund.breakdown}
                year={year.year}
              />
            ) : (
              fund.breakdown_missing && (
                <p className='text-kapwa-text-support text-xs leading-relaxed'>
                  {fund.breakdown_missing}
                </p>
              )
            )}
            {fund.id === 'development_fund' && (
              <ProjectsPointer year={year.year} />
            )}
            {fund.city_reports && <ReportsList reports={fund.city_reports} />}
          </div>
        </details>
      )}
    </article>
  );
}

/**
 * What a fund's figures can't answer. The disaster and school funds are the
 * ones readers ask about project by project, and their forms are by kind of
 * spending, not by project, place or school.
 */
function FundLimits({ fund, year }: { fund: Fund; year: number }) {
  if (fund.id === 'ldrrmf') {
    const flood = fund.breakdown?.groups.find(g =>
      /flood control/i.test(g.label)
    );
    return (
      <CantTell>
        which flood control or drainage projects the fund paid for, or where.
        The city&apos;s form groups spending by kind
        {flood &&
          ` (${pesoOf(flood.used)} on flood control systems in ${year})`}
        , not by project or place. Answering it needs the city&apos;s disaster
        risk reduction plan and its list of projects, through a Freedom of
        Information request.
      </CantTell>
    );
  }
  if (fund.id === 'sef') {
    const byKind =
      "The city's form groups spending by kind, such as building and repairing schools, not by school.";
    const ask =
      "the Local School Board's budget and its list of projects, through a Freedom of Information request.";
    return fund.budget ? (
      <CantTell>
        what each public school received. {byKind} Answering it needs {ask}
      </CantTell>
    ) : (
      <CantTell>
        what share of its {year} budget the fund has used, or what each public
        school received. The city&apos;s {year} budget form covers the General
        Fund only, and none of the reports it has posted gives the fund&apos;s{' '}
        {year} budget, which the Local School Board prepares; COA&apos;s {year}{' '}
        audit will give it. {byKind} Answering the rest needs {ask}
      </CantTell>
    );
  }
  return null;
}

/** Pesos to the centavo, for small differences that round away. */
const exactPeso = (centavos: bigint) =>
  `₱${(Number(centavos) / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;

/**
 * Why the card (COA, this year's budget only) and the form (which adds
 * spending from earlier years' budgets) give different totals.
 */
function earlierBudgetsNote(
  fund: Fund,
  breakdown: Breakdown,
  year: number
): string {
  const { this_year: thisYear, earlier_budgets: earlier } =
    breakdown.used_from!;
  const gap = fund.used
    ? centavos(thisYear) - centavos(fund.used.amount)
    : null;
  const rest =
    gap === null
      ? ''
      : gap === 0n
        ? '; otherwise the two agree'
        : `; the rest is ${
            (gap < 0n ? -gap : gap) < 100_000_000n
              ? exactPeso(gap < 0n ? -gap : gap)
              : pesoOf(pesos(gap < 0n ? -gap : gap))
          } apart (see "Do the sources agree?" below)`;
  return `Of the ${pesoOf(breakdown.used)} used, ${pesoOf(thisYear)} was from the ${year} budget and ${pesoOf(earlier)} from earlier years' budgets. COA's figure above counts only the ${year} budget, so it leaves out the ${pesoOf(earlier)}${rest}.`;
}

function BreakdownView({
  fund,
  breakdown,
  year,
}: {
  fund: Fund;
  breakdown: Breakdown;
  year: number;
}) {
  const source = sourceOf(breakdown);
  const max = Math.max(...breakdown.groups.map(g => Number(g.used)));
  const differs = fund.used && fund.used.amount !== breakdown.used;
  return (
    <div className='space-y-4'>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        From the city&apos;s form{' '}
        <a
          href={source.url}
          target='_blank'
          rel='noreferrer'
          className='text-kapwa-text-brand underline'
        >
          {source.title}
          <ExternalLink
            className='ml-1 inline h-3 w-3 align-baseline'
            aria-hidden='true'
          />
        </a>
        {breakdown.available_is === 'income' ? (
          <>
            : {pesoOf(breakdown.available)} came in during the year and{' '}
            {pesoOf(breakdown.used)} was used
            {Number(breakdown.balance) < 0
              ? `, ${pesoOf(String(-Number(breakdown.balance)))} more than came in.`
              : `, leaving ${pesoOf(breakdown.balance)}.`}
          </>
        ) : (
          <>
            : {pesoOf(breakdown.available)} available, {pesoOf(breakdown.used)}{' '}
            used, {pesoOf(breakdown.balance)} left.
          </>
        )}
        {differs &&
          !breakdown.used_from &&
          (breakdown.money_from
            ? ` The figure above is COA's, which counts only what was committed against the year's budget; "Do the sources agree?" below compares the two.`
            : ` The form's "used" isn't the same as the figure above; "Do the sources agree?" below says why.`)}
      </p>
      {differs && breakdown.used_from && (
        <p className='text-kapwa-text-strong text-xs leading-relaxed'>
          {earlierBudgetsNote(fund, breakdown, year)}
        </p>
      )}
      {breakdown.available_is === 'income' && (
        <p className='text-kapwa-text-support text-xs leading-relaxed'>
          &ldquo;Came in&rdquo; is the fund&apos;s income for the year, mostly
          tax (the fund&apos;s share of property tax), not its budget
          {fund.budget?.basis === 'appropriation' &&
            ` of ${figurePeso(fund.budget)}`}
          . The form calls it &ldquo;available&rdquo;.
        </p>
      )}
      {breakdown.verification === 'transcribed' && (
        <p className='text-kapwa-text-warning flex items-start gap-1.5 text-xs'>
          <ShieldAlert
            className='mt-0.5 h-3.5 w-3.5 shrink-0'
            aria-hidden='true'
          />
          Copied by hand from the city&apos;s scan; every total adds up, but a
          second person hasn&apos;t checked each line yet.
        </p>
      )}
      {breakdown.money_from && (
        <MoneyFromView fund={fund} breakdown={breakdown} />
      )}

      {breakdown.parts.length > 0 && (
        <table className='w-full border-collapse text-sm'>
          <caption className='sr-only'>{fund.label}: parts of the fund</caption>
          <thead>
            <tr className={TH_ROW}>
              <th scope='col' className='py-2 pr-3 text-left'>
                Part
              </th>
              {breakdown.parts.some(p => p.available) && (
                <th scope='col' className='px-3 py-2 text-right'>
                  Available
                </th>
              )}
              <th scope='col' className='py-2 pl-3 text-right'>
                Used
              </th>
            </tr>
          </thead>
          <tbody className='divide-kapwa-border-weak divide-y'>
            {breakdown.parts.map(p => (
              <tr key={p.id}>
                <th
                  scope='row'
                  className='text-kapwa-text-strong py-2 pr-3 text-left font-medium'
                >
                  {p.label}
                </th>
                {breakdown.parts.some(x => x.available) && (
                  <td className={TD_NUM}>{pesoOf(p.available)}</td>
                )}
                <td className={`${TD_NUM} font-semibold`}>{pesoOf(p.used)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div>
        <h4 className='text-kapwa-text-strong pb-2 text-xs font-bold'>
          What it was used on
        </h4>
        <ul className='space-y-2'>
          {breakdown.groups.map(g => (
            <li key={g.id} className='text-xs'>
              <div className='flex justify-between gap-3'>
                <span className='text-kapwa-text-strong'>{g.label}</span>
                <span className='text-kapwa-text-strong font-mono tabular-nums'>
                  {pesoOf(g.used)}
                </span>
              </div>
              <div
                aria-hidden='true'
                className='bg-kapwa-bg-surface-raised mt-1 h-1.5 w-full rounded-full'
              >
                <div
                  className='bg-kapwa-bg-brand-default h-1.5 rounded-full'
                  style={{
                    width: `${max > 0 ? (Number(g.used) / max) * 100 : 0}%`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** "a, b and c". */
const listOf = (items: string[]) =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Why the form's "available" is more than the year's budget: the form also
 * counts money from earlier years. Shows each source of money and how much
 * of the used came from it.
 */
function MoneyFromView({
  fund,
  breakdown,
}: {
  fund: Fund;
  breakdown: Breakdown;
}) {
  const rows = breakdown.money_from!;
  const current = rows.find(r => r.id === 'current');
  const earlier = rows.filter(r => r.id !== 'current');
  const usedFrom = rows.filter(r => Number(r.used) !== 0);
  return (
    <div className='space-y-2'>
      <h4 className='text-kapwa-text-strong text-xs font-bold'>
        Where the money came from
      </h4>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        {earlier.length > 0 && current && (
          <>
            The {pesoOf(breakdown.available)} available is more than the{' '}
            {current.label}&apos;s {pesoOf(current.available)} because the form
            also counts money from earlier years:{' '}
            {listOf(
              earlier.map(
                r => `${lowerFirst(r.label)} (${pesoOf(r.available)})`
              )
            )}
            .{' '}
          </>
        )}
        {usedFrom.length === 1
          ? `All ${pesoOf(breakdown.used)} used came from the ${lowerFirst(usedFrom[0].label)}.`
          : usedFrom.length > 1 &&
            `Of the ${pesoOf(breakdown.used)} used, ${listOf(usedFrom.map(r => `${pesoOf(r.used)} came from the ${lowerFirst(r.label)}`))}.`}
      </p>
      <table className='w-full border-collapse text-sm'>
        <caption className='sr-only'>
          {fund.label}: where the money came from, and how much of each was used
        </caption>
        <thead>
          <tr className={TH_ROW}>
            <th scope='col' className='py-2 pr-3 text-left'>
              From
            </th>
            <th scope='col' className='px-3 py-2 text-right'>
              Available
            </th>
            <th scope='col' className='py-2 pl-3 text-right'>
              Used
            </th>
          </tr>
        </thead>
        <tbody className='divide-kapwa-border-weak divide-y'>
          {rows.map(r => (
            <tr key={r.id}>
              <th
                scope='row'
                className='text-kapwa-text-strong py-2 pr-3 text-left font-medium'
              >
                {r.label}
                {r.years && (
                  <span className='text-kapwa-text-support block text-xs font-normal'>
                    Budgeted in{' '}
                    {listOf(
                      r.years.map(y => `${y.year} (${pesoOf(y.available)})`)
                    )}
                  </span>
                )}
              </th>
              <td className={TD_NUM}>{pesoOf(r.available)}</td>
              <td className={`${TD_NUM} font-semibold`}>{pesoOf(r.used)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProjectsPointer({ year }: { year: number }) {
  const lists = projectLists.filter(
    l => l.list === 'development_fund' && l.year === year
  );
  if (!lists.length) return null;
  const count = lists.reduce((n, l) => n + l.projects.length, 0);
  const total = lists.reduce((s, l) => s + Number(listTotal(l)), 0);
  return (
    <p className='text-kapwa-text-strong text-xs leading-relaxed'>
      The city listed {count} projects for this fund in {year}, with a planned
      cost of {pesoOf(total.toFixed(2))}.{' '}
      <a href='#projects' className='text-kapwa-text-brand underline'>
        See the projects
      </a>
      .
    </p>
  );
}

function ReportsList({ reports }: { reports: CityReports }) {
  return (
    <div>
      <h4 className='text-kapwa-text-strong flex items-center gap-1.5 pb-1 text-xs font-bold'>
        <FileText className='h-3.5 w-3.5' aria-hidden='true' />
        The city&apos;s reports
      </h4>
      <p className='text-kapwa-text-support pb-2 text-xs'>{reports.what}</p>
      <ul className='flex flex-wrap gap-2'>
        {reports.posted.map(r => (
          <li key={`${r.period}-${r.title}`}>
            <span className='border-kapwa-border-weak inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs'>
              <span className='text-kapwa-text-strong font-semibold'>
                {QUARTER_NAMES[r.period] ?? r.period}
              </span>
              {r.files.map((f, i) => (
                <a
                  key={f.sha256}
                  href={f.url}
                  target='_blank'
                  rel='noreferrer'
                  title={r.title}
                  className='text-kapwa-text-brand inline-flex items-center gap-0.5 underline'
                >
                  {r.files.length > 1 ? `page ${i + 1}` : 'open'}
                  <ExternalLink className='h-3 w-3' aria-hidden='true' />
                </a>
              ))}
            </span>
          </li>
        ))}
        {reports.not_posted.map(q => (
          <li key={`missing-${q}`}>
            <span className='border-kapwa-border-weak text-kapwa-text-support inline-flex rounded-lg border border-dashed px-2 py-1 text-xs'>
              {QUARTER_NAMES[q] ?? q}: not posted
            </span>
          </li>
        ))}
      </ul>
      {reports.posted.some(r => r.correction) && (
        <ul className='text-kapwa-text-support list-disc pt-2 pl-5 text-xs'>
          {reports.posted
            .filter(r => r.correction)
            .map(r => (
              <li key={`fix-${r.period}-${r.title}`}>{r.correction}</li>
            ))}
        </ul>
      )}
    </div>
  );
}
