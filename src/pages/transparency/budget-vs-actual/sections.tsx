import { useMemo, useState } from 'react';

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  HandCoins,
  History,
  Landmark,
  Layers,
  ReceiptText,
  Scale,
  TrendingUp,
  Vault,
} from 'lucide-react';

import {
  FourthQuarterHistory,
  QuarterlySpendingChart,
  TreasuryWaterfall,
  YearStartGapChart,
} from './charts';
import {
  AmountTable,
  CantTell,
  Panel,
  Row,
  Section,
  TableView,
} from './shared';
import {
  TD_NUM,
  TH_ROW,
  bridgeSteps,
  peso,
  percent,
  signedPeso,
  yearList,
} from './utils';

import {
  balanceGrowth,
  committedVsPaid,
  fourthQuarterShare,
  fourthQuarterShares,
  quarterlySpending,
  treasuryBridge,
  yearStartGaps,
} from '@/data/transparency/blgfCash';
import budgetData from '@/data/transparency/budgetData';
import {
  CLASS_LABELS,
  CoaYear,
  SpendingType,
  coaBudgetVsActual,
  compareNta,
  revenueLabel,
  revenueShortfalls,
  sectorByClass,
  sectorLabel,
  sectorSummary,
  spendingChange,
  unusedBudget,
  utilization,
} from '@/data/transparency/coaBudgetVsActual';

const BLGF_URL = 'https://blgf.gov.ph/lgu-fiscal-data/';

function BlgfLink() {
  return (
    <a
      href={BLGF_URL}
      target='_blank'
      rel='noreferrer'
      className='text-kapwa-text-brand inline-flex items-center gap-1 font-semibold underline'
    >
      BLGF
      <ExternalLink className='h-3 w-3' aria-hidden='true' />
    </a>
  );
}

const fullYearCash = (s: { operating: number; capital: number }) =>
  s.operating + s.capital;

/** BLGF's year-end fund summary, in millions, or undefined when BLGF has no Q4. */
const blgfYearEnd = (year: number) =>
  budgetData.find(q => q.period === `Q4-${year}`)?.fund_summary;

// =============================================================================
// 1. Money in
// =============================================================================

export function MoneyIn({ year, years }: { year: CoaYear; years: CoaYear[] }) {
  const revenue = year.revenue.totals.all;
  const shortfalls = revenueShortfalls(year, undefined, years);
  const revenueRows: Row[] = year.revenue.lines
    .filter(l => l.final !== 0 || l.actual !== 0)
    .map(l => ({ ...l, key: l.id, label: revenueLabel(l) }));
  return (
    <Section
      id='money-in'
      step='1 · Money in'
      title='How much the city collected, and from where'
      lead={
        <>
          In {year.year} the city collected{' '}
          <strong className='text-kapwa-text-strong'>
            {peso(revenue.actual)}
          </strong>
          , {percent(utilization(revenue))} of the {peso(revenue.final)} it
          budgeted (COA).
        </>
      }
    >
      <div className='grid grid-cols-1 gap-6 xl:grid-cols-3'>
        <Panel
          title='Revenue by source'
          icon={Landmark}
          intro='The bar is what came in; the tick is the budget.'
          className='xl:col-span-2'
        >
          <AmountTable
            caption={`Revenue by source, budget and actual, ${year.year}`}
            rows={revenueRows}
            actualHeading='Collected'
          />
        </Panel>
        {shortfalls.length > 0 && (
          <div
            role='note'
            className='border-kapwa-border-warning bg-kapwa-bg-warning-weak text-kapwa-text-strong flex h-fit gap-3 rounded-2xl border p-5 text-sm leading-relaxed'
          >
            <AlertTriangle
              className='text-kapwa-text-warning mt-0.5 h-4 w-4 shrink-0'
              aria-hidden='true'
            />
            <div className='space-y-1'>
              <p className='text-kapwa-text-warning font-bold'>
                Collected well under budget
              </p>
              <ul className='space-y-2'>
                {shortfalls.map(({ line, share, yearsShort }) => (
                  <li key={line.id}>
                    <span className='font-semibold'>{revenueLabel(line)}</span>:{' '}
                    {peso(line.actual)} of {peso(line.final)} budgeted (
                    {percent(share)}).{' '}
                    {yearsShort.length === years.length
                      ? `The same happened in every audited year (${yearList(yearsShort)}).`
                      : yearsShort.length > 1
                        ? `It also fell short in ${yearList(yearsShort.filter(y => y !== year.year))}.`
                        : ''}
                  </li>
                ))}
              </ul>
              <p className='text-kapwa-text-support text-xs'>
                Money budgeted but never collected is one reason budget goes
                unused (see Money left).
              </p>
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}

// =============================================================================
// 2. Money out
// =============================================================================

function SpendingBySectorPanel({ year }: { year: CoaYear }) {
  const sectors = sectorSummary(year).map(s => ({ ...s, key: s.sector }));
  const mainSectors = sectors.filter(s => s.group === null);
  const setAside = sectors.filter(s => s.group === 'other_purposes');
  const carriedOver = sectorSummary(year, 'continuing')
    .filter(s => s.final !== 0 || s.actual !== 0)
    .map(s => ({ ...s, key: s.sector }));
  return (
    <Panel
      title='Spending by sector'
      icon={ReceiptText}
      intro="This year's budget. The bar is what was used; the tick is the budget."
    >
      <AmountTable
        caption={`Spending by sector, budget and actual, ${year.year}`}
        rows={mainSectors}
        actualHeading='Used'
      />
      {setAside.length > 0 && (
        <>
          <h4 className='text-kapwa-text-strong pt-2 text-sm font-bold'>
            Set aside by law
          </h4>
          <p className='text-kapwa-text-support text-xs leading-relaxed'>
            Funds the city must budget for specific purposes, such as disaster
            risk reduction and the 20% Development Fund.
          </p>
          <AmountTable
            caption={`Funds set aside by law, budget and actual, ${year.year}`}
            rows={setAside}
            actualHeading='Used'
          />
        </>
      )}
      {carriedOver.length > 0 && (
        <details className='group pt-2'>
          <summary className='text-kapwa-text-brand cursor-pointer text-sm font-semibold'>
            Capital budgets carried over from earlier years
          </summary>
          <div className='pt-3'>
            <AmountTable
              caption={`Capital budgets carried over into ${year.year}, by sector`}
              rows={carriedOver}
              actualHeading='Used'
            />
          </div>
        </details>
      )}
    </Panel>
  );
}

const DEFAULT_SECTOR = 'general_public_services';

function SectorClassPanel({ year }: { year: CoaYear }) {
  const sectors = sectorSummary(year).filter(
    s => s.group === null && (s.final !== 0 || s.actual !== 0)
  );
  const [picked, setPicked] = useState(DEFAULT_SECTOR);
  const sector =
    sectors.find(s => s.sector === picked) ??
    sectors.find(s => s.sector === DEFAULT_SECTOR) ??
    sectors[0];
  if (!sector) return null;
  const rows: Row[] = sectorByClass(year, sector.sector).map(r => ({
    ...r,
    key: r.class,
  }));
  return (
    <Panel
      id='inside-a-sector'
      title='Inside a sector'
      icon={Layers}
      intro="One sector of this year's budget, split into salaries (Personnel Services), running costs (MOOE) and projects and equipment (Capital Outlay)."
    >
      <label className='text-kapwa-text-support flex flex-wrap items-center gap-2 text-xs font-medium'>
        Sector
        <select
          value={sector.sector}
          onChange={e => setPicked(e.target.value)}
          className='border-kapwa-border-weak bg-kapwa-bg-surface text-kapwa-text-strong focus-visible:ring-kapwa-border-brand max-w-full rounded-lg border py-1.5 pr-8 pl-3 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none'
        >
          {sectors.map(s => (
            <option key={s.sector} value={s.sector}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <AmountTable
        caption={`${sector.label} by expense class, budget and actual, ${year.year}`}
        rows={rows}
        actualHeading='Used'
      />
    </Panel>
  );
}

/** Short names for the sentence above the table. */
const SPENDING_TYPE_SHORT: Record<SpendingType, string> = {
  personnel_services: 'salaries and benefits',
  mooe: 'running costs (MOOE)',
  capital_outlay: "projects from this year's budget",
  capital_outlay_continuing: 'projects carried over from earlier years',
  other: 'other spending',
};

function SpendingChangePanel({
  year,
  years,
}: {
  year: CoaYear;
  years: CoaYear[];
}) {
  const change = spendingChange(year, years);
  if (!change) {
    return (
      <Panel title='What changed from the year before' icon={TrendingUp}>
        <p className='text-kapwa-text-support text-sm'>
          {year.year} is the first audited year on this page, so there is no
          earlier year to compare it with.
        </p>
      </Panel>
    );
  }
  const { total, largest } = change;
  const capital = change.rows.filter(
    r => r.type === 'capital_outlay' || r.type === 'capital_outlay_continuing'
  );
  const capitalChange = capital.reduce((sum, r) => sum + r.change, 0);
  const totalShare = total.before === 0 ? null : total.change / total.before;
  return (
    <Panel
      id='what-changed'
      title='What changed from the year before'
      icon={TrendingUp}
      intro='Did more money go to salaries, to running the city, or to projects? Committed spending (obligations) from both budgets: this year’s and the capital budgets carried over.'
    >
      <p className='text-kapwa-text-strong text-sm leading-relaxed'>
        Spending went {total.change >= 0 ? 'up' : 'down'}{' '}
        <span className='font-semibold'>{peso(Math.abs(total.change))}</span>
        {totalShare !== null && ` (${percent(Math.abs(totalShare))})`} from{' '}
        {change.from} to {change.to}. The biggest change was in{' '}
        {SPENDING_TYPE_SHORT[largest.type]},{' '}
        {largest.change >= 0 ? 'up' : 'down'} {peso(Math.abs(largest.change))}.
        {capital.length > 0 && (
          <>
            {' '}
            Projects and equipment, both budgets together, went{' '}
            {capitalChange >= 0 ? 'up' : 'down'} {peso(Math.abs(capitalChange))}
            .
          </>
        )}
      </p>
      <div className='overflow-x-auto'>
        <table className='w-full border-collapse text-sm'>
          <caption className='sr-only'>
            Actual spending by type, {change.from} and {change.to}
          </caption>
          <thead>
            <tr className={TH_ROW}>
              <th scope='col' className='py-2 pr-3 text-left'>
                Type
              </th>
              <th
                scope='col'
                className='hidden px-3 py-2 text-right sm:table-cell'
              >
                {change.from}
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                {change.to}
              </th>
              <th scope='col' className='py-2 pl-3 text-right'>
                Change
              </th>
            </tr>
          </thead>
          <tbody className='divide-kapwa-border-weak divide-y'>
            {change.rows.map(r => (
              <tr key={r.type}>
                <th
                  scope='row'
                  className='text-kapwa-text-strong py-2.5 pr-3 text-left font-medium'
                >
                  {r.label}
                </th>
                <td
                  className={`${TD_NUM} text-kapwa-text-support hidden sm:table-cell`}
                >
                  {peso(r.before)}
                </td>
                <td className={TD_NUM}>{peso(r.after)}</td>
                <td className={`${TD_NUM} pr-0 font-bold`}>
                  {signedPeso(r.change)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className='border-kapwa-border-weak border-t-2'>
              <th
                scope='row'
                className='text-kapwa-text-strong py-2.5 pr-3 text-left font-bold'
              >
                Total
              </th>
              <td
                className={`${TD_NUM} text-kapwa-text-support hidden sm:table-cell`}
              >
                {peso(total.before)}
              </td>
              <td className={`${TD_NUM} font-semibold`}>{peso(total.after)}</td>
              <td className={`${TD_NUM} pr-0 font-bold`}>
                {signedPeso(total.change)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Panel>
  );
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

function WhenSpentPanel({ year }: { year: CoaYear }) {
  const spending = quarterlySpending(year.year);
  const history = useMemo(() => fourthQuarterShares(), []);
  if (!spending) return null;
  const share = fourthQuarterShare(spending);
  const known = history.filter(h => h.share !== null);
  const typical = known.length ? median(known.map(h => h.share!)) : null;
  const noShare = history.filter(h => h.share === null).map(h => h.year);
  const last = spending.periods[spending.periods.length - 1];
  const total = fullYearCash(spending.total);
  return (
    <Panel
      id='when-spent'
      title='When the money went out'
      icon={CalendarClock}
      intro={
        <>
          Cash paid out in each quarter, from the city&apos;s quarterly reports
          to <BlgfLink />. BLGF reports totals from January, so each quarter is
          its total less the one before. A rush at the end of the year can mean
          projects started late.
        </>
      }
    >
      <p className='text-kapwa-text-strong text-sm leading-relaxed'>
        {share !== null ? (
          <>
            In {year.year},{' '}
            <span className='font-semibold'>{percent(share)}</span> of the
            year&apos;s cash spending went out in October to December. At an
            even pace it would be 25%.
          </>
        ) : (
          <>
            BLGF&apos;s figures for{' '}
            {spending.skipped
              .map(s => s.period.replace('-', ' '))
              .join(' and ')}{' '}
            can&apos;t be used on their own, so {last.months.toLowerCase()} are
            shown together:{' '}
            <span className='font-semibold'>
              {percent(total === 0 ? null : fullYearCash(last) / total)}
            </span>{' '}
            of the year&apos;s cash spending.
          </>
        )}
        {typical !== null && (
          <>
            {' '}
            Across the {known.length} years since {known[0].year} with a
            separate fourth quarter, the middle figure is {percent(typical)}.
          </>
        )}
      </p>
      <div className='grid grid-cols-1 gap-6 lg:grid-cols-5'>
        <figure className='min-w-0 space-y-2 lg:col-span-3'>
          <figcaption className='text-kapwa-text-support text-xs font-semibold'>
            Cash spent each quarter, {year.year}. The figure on each column is
            its share of the year.
          </figcaption>
          <QuarterlySpendingChart spending={spending} />
        </figure>
        <figure className='min-w-0 space-y-2 lg:col-span-2'>
          <figcaption className='text-kapwa-text-support text-xs font-semibold'>
            Share spent in October to December, each year since{' '}
            {history[0]?.year}. {year.year} is highlighted; the line marks an
            even pace (25%).
          </figcaption>
          <FourthQuarterHistory shares={history} selected={year.year} />
          {noShare.length > 0 && (
            <p className='text-kapwa-text-support text-xs'>
              No separate fourth quarter for {yearList(noShare)}: BLGF&apos;s
              third-quarter figures for{' '}
              {noShare.length > 1 ? 'those years' : 'that year'} carry a note
              (see About these figures).
            </p>
          )}
        </figure>
      </div>
      {spending.skipped.map(s => (
        <p
          key={s.period}
          className='text-kapwa-text-support flex gap-2 text-xs leading-relaxed'
        >
          <AlertTriangle
            className='text-kapwa-text-warning mt-0.5 h-3.5 w-3.5 shrink-0'
            aria-hidden='true'
          />
          {s.period.replace('-', ' ')}: {s.note}
        </p>
      ))}
      <TableView>
        <div className='overflow-x-auto'>
          <table className='w-full border-collapse text-sm'>
            <caption className='sr-only'>
              Cash spent each quarter, {year.year}, from BLGF
            </caption>
            <thead>
              <tr className={TH_ROW}>
                <th scope='col' className='py-2 pr-3 text-left'>
                  Months
                </th>
                <th scope='col' className='px-3 py-2 text-right'>
                  Operating
                </th>
                <th scope='col' className='px-3 py-2 text-right'>
                  Capital
                </th>
                <th scope='col' className='py-2 pl-3 text-right'>
                  Of the year
                </th>
              </tr>
            </thead>
            <tbody className='divide-kapwa-border-weak divide-y'>
              {spending.periods.map(p => (
                <tr key={p.label}>
                  <th
                    scope='row'
                    className='text-kapwa-text-strong py-2.5 pr-3 text-left font-medium'
                  >
                    {p.months}
                  </th>
                  <td className={TD_NUM}>{peso(p.operating)}</td>
                  <td className={TD_NUM}>{peso(p.capital)}</td>
                  <td className={`${TD_NUM} pr-0 font-bold`}>
                    {percent(total === 0 ? null : fullYearCash(p) / total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableView>
    </Panel>
  );
}

function CommittedPaidPanel({
  year,
  years,
}: {
  year: CoaYear;
  years: CoaYear[];
}) {
  const cvp = committedVsPaid(year);
  if (!cvp) return null;
  const committed = fullYearCash(cvp.committed);
  const paid = fullYearCash(cvp.paid);
  const rows: Row[] = [
    {
      key: 'operating',
      label: 'Salaries and running costs',
      original: cvp.committed.operating,
      final: cvp.committed.operating,
      actual: cvp.paid.operating,
    },
    {
      key: 'capital',
      label: 'Projects and equipment',
      original: cvp.committed.capital,
      final: cvp.committed.capital,
      actual: cvp.paid.capital,
    },
    {
      key: 'total',
      label: 'Total',
      original: committed,
      final: committed,
      actual: paid,
    },
  ];
  const overPaid = rows.some(r => r.actual > r.final);
  const specialFunds = year.appropriations.current.lines
    .concat(year.appropriations.continuing.lines)
    .filter(l => l.group === 'other_purposes')
    .reduce((sum, l) => sum + l.actual, 0);
  const history = years
    .map(y => committedVsPaid(y))
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .reverse();
  return (
    <Panel
      id='committed-vs-paid'
      title='Committed vs paid'
      icon={HandCoins}
      intro={
        <>
          COA counts what the city committed against its budget (obligations);{' '}
          <BlgfLink /> counts the cash it actually paid out. The bar is what was
          paid in the same year; the tick is what was committed.
        </>
      }
    >
      <p className='text-kapwa-text-strong text-sm leading-relaxed'>
        The city committed{' '}
        <span className='font-semibold'>{peso(committed)}</span> in {year.year}{' '}
        and paid out <span className='font-semibold'>{peso(paid)}</span> in cash
        in the same year ({percent(committed === 0 ? null : paid / committed)}).
        It also paid {peso(cvp.earlierBills)} on bills from earlier years.
        {committed > paid && (
          <>
            {' '}
            Committed but unpaid bills ({peso(committed - paid)}) don&apos;t
            reduce the Treasury Balance until they are paid.
          </>
        )}
      </p>
      <div className='grid grid-cols-1 gap-6 xl:grid-cols-2'>
        <div className='min-w-0 space-y-2'>
          <AmountTable
            caption={`Committed (COA) and paid in cash (BLGF), by type, ${year.year}`}
            rows={rows}
            budgetHeading='Committed'
            actualHeading='Paid'
          />
          {overPaid && (
            <p className='text-kapwa-text-support text-xs leading-relaxed'>
              Paid over 100% means BLGF records more cash paid for that type
              than COA records as committed in the year. Neither report says
              why.
            </p>
          )}
        </div>
        <div className='min-w-0 space-y-2'>
          <h4 className='text-kapwa-text-strong text-sm font-bold'>
            Year by year
          </h4>
          <div className='overflow-x-auto'>
            <table className='w-full border-collapse text-sm'>
              <caption className='sr-only'>
                Committed (COA), paid in the same year and paid on earlier
                years&apos; bills (BLGF), by year
              </caption>
              <thead>
                <tr className={TH_ROW}>
                  <th scope='col' className='py-2 pr-3 text-left'>
                    Year
                  </th>
                  <th scope='col' className='px-3 py-2 text-right'>
                    Committed
                  </th>
                  <th scope='col' className='px-3 py-2 text-right'>
                    Paid
                  </th>
                  <th scope='col' className='py-2 pl-3 text-right'>
                    Earlier bills paid
                  </th>
                </tr>
              </thead>
              <tbody className='divide-kapwa-border-weak divide-y'>
                {history.map(c => (
                  <tr key={c.year}>
                    <th
                      scope='row'
                      className='text-kapwa-text-strong py-2.5 pr-3 text-left font-semibold'
                    >
                      {c.year}
                    </th>
                    <td className={TD_NUM}>
                      {peso(fullYearCash(c.committed))}
                    </td>
                    <td className={TD_NUM}>{peso(fullYearCash(c.paid))}</td>
                    <td className={`${TD_NUM} pr-0`}>{peso(c.earlierBills)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        <span className='text-kapwa-text-strong font-semibold'>
          Why not by sector?
        </span>{' '}
        COA keeps the funds set aside by law ({peso(specialFunds)} committed in{' '}
        {year.year}) apart, while BLGF spreads them across its sectors, so the
        two sources&apos; sectors don&apos;t line up. Compared sector by sector,
        some would show more cash paid than was ever committed.
      </p>
    </Panel>
  );
}

export function MoneyOut({ year, years }: { year: CoaYear; years: CoaYear[] }) {
  const current = year.appropriations.current.total;
  const continuing = year.appropriations.continuing.total;
  return (
    <Section
      id='money-out'
      step='2 · Money out'
      title='How much was used, where, and when'
      lead={
        <>
          The city used{' '}
          <strong className='text-kapwa-text-strong'>
            {peso(current.actual)}
          </strong>{' '}
          of its {peso(current.final)} budget for {year.year} (
          {percent(utilization(current))}), and{' '}
          {percent(utilization(continuing))} of {peso(continuing.final)} in
          capital budgets carried over from earlier years (COA, obligations).
          Below: where it went, what changed, when the cash went out, and how
          much of it was paid.
        </>
      }
    >
      <div className='grid grid-cols-1 items-start gap-6 xl:grid-cols-2'>
        <SpendingBySectorPanel year={year} />
        <div className='grid min-w-0 gap-6'>
          <SectorClassPanel year={year} />
          <SpendingChangePanel year={year} years={years} />
        </div>
      </div>
      <WhenSpentPanel year={year} />
      <CommittedPaidPanel year={year} years={years} />
    </Section>
  );
}

// =============================================================================
// 3. Money left
// =============================================================================

function UnusedBudgetPanel({ year }: { year: CoaYear }) {
  const unused = unusedBudget(year);
  const revenueShare = utilization(year.revenue.totals.all);
  return (
    <Panel id='unused-budget' title='Budget left unused' icon={Vault}>
      <dl className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1'>
        <div className='border-kapwa-border-weak bg-kapwa-bg-surface-raised rounded-xl border p-4'>
          <dt className='text-kapwa-text-support text-xs font-medium'>
            {year.year} budget not used
          </dt>
          <dd className='text-kapwa-text-strong mt-1 text-lg font-bold'>
            {peso(unused.current)}
          </dd>
          <dd className='text-kapwa-text-support text-xs'>
            {percent(unused.currentShare)} of this year&apos;s budget
          </dd>
        </div>
        <div className='border-kapwa-border-weak bg-kapwa-bg-surface-raised rounded-xl border p-4'>
          <dt className='text-kapwa-text-support text-xs font-medium'>
            Carried-over capital budgets not used
          </dt>
          <dd className='text-kapwa-text-strong mt-1 text-lg font-bold'>
            {peso(unused.continuing)}
          </dd>
          <dd className='text-kapwa-text-support text-xs'>
            {percent(unused.continuingShare)} of projects budgeted in earlier
            years
          </dd>
        </div>
      </dl>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        Unused budget is not the same as cash saved. It is spending the city was
        allowed but did not commit (COA, obligations), and part of the budget
        was never collected: revenue came in at {percent(revenueShare)} of
        budget in {year.year}.
      </p>
      <CantTell>
        whether the city is building up cash on purpose, for example for a large
        project. That needs a statement from the city or a Freedom of
        Information request.
      </CantTell>
    </Panel>
  );
}

function BalanceMovePanel({ year }: { year: CoaYear }) {
  const bridge = treasuryBridge(year.year);
  if (!bridge) {
    return (
      <Panel title='How the balance moved' icon={Scale}>
        <p className='text-kapwa-text-support text-xs'>
          BLGF has no year-end figures for {year.year} and the year before.
        </p>
      </Panel>
    );
  }
  const steps = bridgeSteps(bridge);
  return (
    <Panel
      id='balance-moved'
      title={`How the balance moved in ${year.year}`}
      icon={Scale}
      intro={
        <>
          From one year-end to the next, as the city reports it to <BlgfLink />.
          Cash, not obligations.
        </>
      }
      className='xl:col-span-2'
    >
      <TreasuryWaterfall bridge={bridge} />
      <TableView>
        <div className='overflow-x-auto'>
          <table className='w-full border-collapse text-sm'>
            <caption className='sr-only'>
              How BLGF works out the Treasury Balance at the end of {year.year},
              in cash
            </caption>
            <tbody className='divide-kapwa-border-weak divide-y'>
              {steps.map(s => (
                <tr key={s.label}>
                  <th
                    scope='row'
                    className={`text-kapwa-text-strong py-2 pr-3 text-left ${s.kind === 'total' ? 'font-bold' : 'font-medium'}`}
                  >
                    {s.long}
                  </th>
                  <td className={`${TD_NUM} pr-0`}>
                    {s.kind === 'total' ? peso(s.amount) : signedPeso(s.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableView>
      {bridge.yearStartGap !== 0 && (
        <p className='text-kapwa-text-support text-xs leading-relaxed'>
          BLGF starts {year.year} with{' '}
          {peso(bridge.previousEnd + bridge.yearStartGap)}, not the{' '}
          {peso(bridge.previousEnd)} it reported at the end of {year.year - 1}.
          The next panel shows this happens every year.
        </p>
      )}
    </Panel>
  );
}

function YearStartGapPanel({
  year,
  years,
}: {
  year: CoaYear;
  years: CoaYear[];
}) {
  const gaps = useMemo(() => yearStartGaps(), []);
  const firstGap = gaps.find(g => g.gap !== 0);
  const growth = balanceGrowth(years[0].year - 1, years[years.length - 1].year);
  return (
    <Panel
      id='year-start-gap'
      title='Each year starts with more than the last one ended with'
      icon={History}
      intro={
        <>
          The balance BLGF starts each year with, less the balance it reported
          at the end of the year before. BLGF publishes what the city&apos;s
          treasurer files, without notes.
        </>
      }
    >
      <p className='text-kapwa-text-strong text-sm leading-relaxed'>
        {firstGap ? (
          <>
            Until {firstGap.year - 1}, each year started with the balance the
            year before ended with. From {firstGap.year}, every year starts
            higher.
          </>
        ) : (
          <>Each year starts with the balance the year before ended with.</>
        )}
        {growth && growth.change > 0 && (
          <>
            {' '}
            Of the {peso(growth.change)} rise in the Treasury Balance from the
            end of {growth.from} to the end of {growth.to},{' '}
            <span className='font-semibold'>{peso(growth.fromGaps)}</span> (
            {percent(growth.fromGaps / growth.change)}) came from these gaps.
          </>
        )}
      </p>
      <figure className='min-w-0 space-y-2'>
        <figcaption className='text-kapwa-text-support text-xs font-semibold'>
          Year-start gap, every year BLGF has. {year.year} is highlighted.
        </figcaption>
        <YearStartGapChart gaps={gaps} selected={year.year} />
      </figure>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        <span className='text-kapwa-text-strong font-semibold'>
          What would explain it:
        </span>{' '}
        the city treasurer&apos;s office, which files these figures, or
        BLGF&apos;s Local Financial Data Analysis Division. Until one of them
        does, treat the Treasury Balance as the city&apos;s own figure, not a
        checked one.
      </p>
      <TableView>
        <div className='overflow-x-auto'>
          <table className='w-full border-collapse text-sm'>
            <caption className='sr-only'>
              BLGF&apos;s balance at the start of each year against the end of
              the year before
            </caption>
            <thead>
              <tr className={TH_ROW}>
                <th scope='col' className='py-2 pr-3 text-left'>
                  Year
                </th>
                <th scope='col' className='px-3 py-2 text-right'>
                  End of year before
                </th>
                <th scope='col' className='px-3 py-2 text-right'>
                  Start of year
                </th>
                <th scope='col' className='py-2 pl-3 text-right'>
                  Gap
                </th>
              </tr>
            </thead>
            <tbody className='divide-kapwa-border-weak divide-y'>
              {[...gaps].reverse().map(g => (
                <tr key={g.year}>
                  <th
                    scope='row'
                    className='text-kapwa-text-strong py-2.5 pr-3 text-left font-semibold'
                  >
                    {g.year}
                  </th>
                  <td className={TD_NUM}>{peso(g.previousEnd)}</td>
                  <td className={TD_NUM}>{peso(g.beginning)}</td>
                  <td className={`${TD_NUM} pr-0 font-bold`}>
                    {g.gap === 0 ? '0' : signedPeso(g.gap)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableView>
    </Panel>
  );
}

function LeftOverYearsPanel({ years }: { years: CoaYear[] }) {
  return (
    <Panel
      title='Year by year'
      icon={Vault}
      intro='The Treasury Balance (BLGF, cash) beside the budget left unused (COA, obligations).'
    >
      <div className='overflow-x-auto'>
        <table className='w-full border-collapse text-sm'>
          <caption className='sr-only'>
            Treasury Balance (BLGF, cash) and budget not used (COA,
            obligations), by year
          </caption>
          <thead>
            <tr className={TH_ROW}>
              <th scope='col' className='py-2 pr-3 text-left'>
                Year
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                Treasury Balance
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                Budget not used
              </th>
              <th scope='col' className='py-2 pl-3 text-right'>
                Carried-over not used
              </th>
            </tr>
          </thead>
          <tbody className='divide-kapwa-border-weak divide-y'>
            {[...years].reverse().map(y => {
              const u = unusedBudget(y);
              const end = blgfYearEnd(y.year)?.fund_cash_balance_end;
              return (
                <tr key={y.year}>
                  <th
                    scope='row'
                    className='text-kapwa-text-strong py-2.5 pr-3 text-left font-semibold'
                  >
                    {y.year}
                  </th>
                  <td className={TD_NUM}>
                    {end === undefined ? '–' : peso(end * 1_000_000)}
                  </td>
                  <td className={TD_NUM}>{peso(u.current)}</td>
                  <td className={`${TD_NUM} pr-0`}>{peso(u.continuing)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function MoneyLeft({
  year,
  years,
}: {
  year: CoaYear;
  years: CoaYear[];
}) {
  const end = blgfYearEnd(year.year)?.fund_cash_balance_end;
  return (
    <Section
      id='money-left'
      step='3 · Money left'
      title='How much is left, and why it keeps growing'
      lead={
        end === undefined ? (
          <>BLGF has no year-end Treasury Balance for {year.year}.</>
        ) : (
          <>
            The city reported a Treasury Balance of{' '}
            <strong className='text-kapwa-text-strong'>
              {peso(end * 1_000_000)}
            </strong>{' '}
            at the end of {year.year} (BLGF, cash). Three things help explain
            it: budget left unused, bills not yet paid, and a year-start figure
            that is higher than the year before ended with.
          </>
        )
      }
    >
      <div className='grid grid-cols-1 items-start gap-6 xl:grid-cols-3'>
        <BalanceMovePanel year={year} />
        <UnusedBudgetPanel year={year} />
      </div>
      <div className='grid grid-cols-1 items-start gap-6 xl:grid-cols-3'>
        <div className='min-w-0 xl:col-span-2'>
          <YearStartGapPanel year={year} years={years} />
        </div>
        <LeftOverYearsPanel years={years} />
      </div>
    </Section>
  );
}

// =============================================================================
// 4. About these figures
// =============================================================================

/** BLGF's full-year National Tax Allotment, in millions, by year. */
function blgfNtaByYear(): Record<number, number> {
  const out: Record<number, number> = {};
  for (const q of budgetData) {
    const m = /^Q4-(\d{4})$/.exec(q.period);
    if (m) {
      out[Number(m[1])] =
        q.current_operating_income.external_sources.national_tax_allotment;
    }
  }
  return out;
}

/** Millions with centavo-level precision, so close figures can be compared. */
const millions = (amount: number) =>
  `₱${(amount / 1_000_000).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} M`;

function SourcesAgree({ years }: { years: CoaYear[] }) {
  const rows = useMemo(() => compareNta(blgfNtaByYear(), years), [years]);
  return (
    <Panel
      title='Do the sources agree?'
      icon={Scale}
      intro='The National Tax Allotment is the one line COA and BLGF count the same way: a cash transfer from the national government. Their figures should match.'
    >
      <div className='overflow-x-auto'>
        <table className='w-full border-collapse text-sm'>
          <caption className='sr-only'>
            National Tax Allotment received, COA and BLGF, by year
          </caption>
          <thead>
            <tr className={TH_ROW}>
              <th scope='col' className='py-2 pr-3 text-left'>
                Year
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                COA
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                BLGF
              </th>
              <th scope='col' className='py-2 pl-3 text-left'>
                Result
              </th>
            </tr>
          </thead>
          <tbody className='divide-kapwa-border-weak divide-y'>
            {[...rows].reverse().map(r => (
              <tr key={r.year}>
                <th
                  scope='row'
                  className='text-kapwa-text-strong py-2.5 pr-3 text-left font-semibold'
                >
                  {r.year}
                </th>
                <td className={TD_NUM}>{millions(r.coa)}</td>
                <td className={TD_NUM}>
                  {r.blgfMillions === null
                    ? '–'
                    : millions(r.blgfMillions * 1_000_000)}
                </td>
                <td className='py-2.5 pl-3 text-xs'>
                  {r.agrees === null ? (
                    <span className='text-kapwa-text-disabled'>
                      No BLGF figure
                    </span>
                  ) : r.agrees ? (
                    <span className='text-kapwa-text-success inline-flex items-center gap-1 font-semibold'>
                      <CheckCircle2
                        className='h-3.5 w-3.5'
                        aria-hidden='true'
                      />
                      Match
                    </span>
                  ) : (
                    <span className='text-kapwa-text-warning inline-flex items-center gap-1 font-semibold'>
                      <AlertTriangle
                        className='h-3.5 w-3.5'
                        aria-hidden='true'
                      />
                      COA is {peso(Math.abs(r.difference!))}{' '}
                      {r.difference! > 0 ? 'higher' : 'lower'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function DataNotesPanel({ year }: { year: CoaYear }) {
  const notes = budgetData.filter(q => q.note);
  return (
    <Panel title='Notes on the data' icon={ClipboardCheck}>
      <ul className='text-kapwa-text-support space-y-3 text-xs leading-relaxed'>
        <li className='flex items-start gap-2'>
          {year.checks.length === 0 ? (
            <>
              <CheckCircle2
                className='text-kapwa-text-success mt-0.5 h-4 w-4 shrink-0'
                aria-hidden='true'
              />
              <span>
                Every row, subtotal and total in COA&apos;s {year.year}{' '}
                statement adds up.
              </span>
            </>
          ) : (
            <>
              <ClipboardCheck
                className='text-kapwa-text-warning mt-0.5 h-4 w-4 shrink-0'
                aria-hidden='true'
              />
              <div>
                <p>
                  Some of COA&apos;s {year.year} figures don&apos;t add up; they
                  are shown as printed:
                </p>
                <ul className='list-disc pl-5'>
                  {year.checks.map(c => (
                    <li key={`${c.where}-${c.issue}`}>
                      {c.where}: {c.issue}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </li>
        {year.corrections && year.corrections.length > 0 && (
          <li className='flex items-start gap-2'>
            <ClipboardCheck
              className='text-kapwa-text-warning mt-0.5 h-4 w-4 shrink-0'
              aria-hidden='true'
            />
            <div>
              <p>
                COA&apos;s {year.year} statement prints some spending under the
                wrong heading; its totals are right. This page uses the
                report&apos;s Annex E, which splits the same statement by fund
                and has each amount where it belongs. Final budget and amount
                used, as printed and as corrected:
              </p>
              <ul className='list-disc pl-5'>
                {year.corrections.map(c => (
                  <li key={`${c.section}-${c.sector}-${c.class}`}>
                    {sectorLabel(c.sector)}, {CLASS_LABELS[c.class]}
                    {c.section === 'continuing' && ' (carried over)'}: budget{' '}
                    {peso(c.printed.final)} → {peso(c.corrected.final)}, used{' '}
                    {peso(c.printed.actual)} → {peso(c.corrected.actual)}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        )}
        <li>
          <span className='text-kapwa-text-strong font-semibold'>COA:</span>{' '}
          {coaBudgetVsActual.coverage} Spending counts obligations: what the
          city committed, not cash paid.
        </li>
        <li>
          <span className='text-kapwa-text-strong font-semibold'>BLGF:</span>{' '}
          the city&apos;s quarterly Statement of Receipts and Expenditures, in
          cash, as filed by the city treasurer. Totals run from January.
          {notes.length > 0 && ' Quarters with a note:'}
          {notes.length > 0 && (
            <ul className='mt-1 list-disc space-y-1 pl-5'>
              {notes.map(q => (
                <li key={q.period}>
                  {q.period.replace('-', ' ')}: {q.note}
                </li>
              ))}
            </ul>
          )}
        </li>
      </ul>
      <p className='flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs'>
        <a
          href={year.source.zip_url}
          className='text-kapwa-text-brand inline-flex items-center gap-1 font-semibold underline'
        >
          {year.year} Annual Audit Report (zip,{' '}
          {(year.source.zip_bytes / 1_000_000).toFixed(1)} MB)
        </a>
        <a
          href={coaBudgetVsActual.source.index_url}
          target='_blank'
          rel='noreferrer'
          className='text-kapwa-text-brand inline-flex items-center gap-1 font-semibold underline'
        >
          All COA reports on local governments
          <ExternalLink className='h-3 w-3' aria-hidden='true' />
        </a>
        <a
          href={BLGF_URL}
          target='_blank'
          rel='noreferrer'
          className='text-kapwa-text-brand inline-flex items-center gap-1 font-semibold underline'
        >
          BLGF fiscal data
          <ExternalLink className='h-3 w-3' aria-hidden='true' />
        </a>
      </p>
    </Panel>
  );
}

export function AboutFigures({
  year,
  years,
}: {
  year: CoaYear;
  years: CoaYear[];
}) {
  return (
    <Section
      id='about-figures'
      step='About these figures'
      title='Where the numbers come from'
      lead='Two sources, counted two ways. COA audits what the city committed; BLGF publishes the cash the city reports. Where they should agree, this checks that they do.'
    >
      <div className='grid grid-cols-1 items-start gap-6 xl:grid-cols-2'>
        <SourcesAgree years={years} />
        <DataNotesPanel year={year} />
      </div>
    </Section>
  );
}
