import { ReactNode, useMemo, useState } from 'react';

import { Link } from 'react-router-dom';

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Hammer,
  Landmark,
  ReceiptText,
  Scale,
  ShieldCheck,
} from 'lucide-react';

import {
  Breadcrumb,
  BreadcrumbHome,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/navigation/Breadcrumb';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';

import budgetData from '@/data/transparency/budgetData';
import {
  BudgetAmounts,
  CoaYear,
  coaBudgetVsActual,
  coaYears,
  compareNta,
  revenueLabel,
  revenueShortfalls,
  sectorSummary,
  utilization,
} from '@/data/transparency/coaBudgetVsActual';
import { formatPesoAdaptive } from '@/lib/format';

// Centavos only matter in the millions and billions, where they set the
// second decimal; below P1M they just widen the column.
const peso = (amount: number) =>
  formatPesoAdaptive(amount, Math.abs(amount) < 1_000_000 ? 0 : 2).fullString;

const percent = (share: number | null) =>
  share === null ? '–' : `${Math.round(share * 100)}%`;

const yearList = (years: number[]) => {
  if (years.length < 3) return years.join(' and ');
  const consecutive = years.every((y, i) => i === 0 || y === years[i - 1] + 1);
  return consecutive
    ? `${years[0]} to ${years[years.length - 1]}`
    : `${years.slice(0, -1).join(', ')} and ${years[years.length - 1]}`;
};

/**
 * One row's meter: the fill is the actual amount, the tick is the final
 * budget. Each row has its own scale (the larger of the two), so the bar
 * reads as "how much of the budget", and a fill past the tick means the
 * actual went over.
 */
function Meter({ final, actual }: Pick<BudgetAmounts, 'final' | 'actual'>) {
  const max = Math.max(final, actual);
  if (max <= 0) return null;
  const fill = (Math.max(actual, 0) / max) * 100;
  const tick = (final / max) * 100;
  return (
    <div
      aria-hidden='true'
      className='bg-kapwa-bg-surface-raised relative mt-1.5 h-2 w-full rounded-full'
    >
      <div
        className='bg-kapwa-bg-brand-default absolute inset-y-0 left-0 rounded-full'
        style={{ width: `${fill}%` }}
      />
      <div
        className='bg-kapwa-text-strong absolute -top-1 -bottom-1 w-0.5 rounded-full'
        style={{ left: `calc(${tick}% - 1px)` }}
      />
    </div>
  );
}

interface Row extends BudgetAmounts {
  key: string;
  label: string;
}

function AmountTable({
  caption,
  rows,
  actualHeading,
}: {
  caption: string;
  rows: Row[];
  actualHeading: string;
}) {
  return (
    <div className='overflow-x-auto'>
      <table className='w-full border-collapse text-sm'>
        <caption className='sr-only'>{caption}</caption>
        <thead>
          <tr className='text-kapwa-text-disabled border-kapwa-border-weak border-b text-[10px] font-bold tracking-wider uppercase'>
            <th scope='col' className='py-2 pr-3 text-left'>
              Item
            </th>
            <th
              scope='col'
              className='hidden px-3 py-2 text-right sm:table-cell'
            >
              Budget
            </th>
            <th scope='col' className='px-3 py-2 text-right'>
              {actualHeading}
            </th>
            <th scope='col' className='py-2 pl-3 text-right'>
              Of budget
            </th>
          </tr>
        </thead>
        <tbody className='divide-kapwa-border-weak divide-y'>
          {rows.map(row => {
            const share = utilization(row);
            const description = `${row.label}: ${peso(row.actual)} of a ${peso(row.final)} budget (${percent(share)})`;
            return (
              <tr key={row.key} title={description}>
                <th
                  scope='row'
                  className='text-kapwa-text-strong py-2.5 pr-3 text-left font-medium'
                >
                  {row.label}
                  <Meter final={row.final} actual={row.actual} />
                </th>
                <td className='text-kapwa-text-support hidden px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums sm:table-cell'>
                  {peso(row.final)}
                </td>
                <td className='text-kapwa-text-strong px-3 py-2.5 text-right font-mono text-xs font-semibold whitespace-nowrap tabular-nums'>
                  {peso(row.actual)}
                </td>
                <td className='text-kapwa-text-strong py-2.5 pl-3 text-right font-mono text-xs font-bold whitespace-nowrap tabular-nums'>
                  {percent(share)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Panel({
  title,
  icon: Icon,
  intro,
  children,
}: {
  title: string;
  icon: typeof Landmark;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <div className='border-kapwa-border-weak bg-kapwa-bg-surface space-y-3 rounded-2xl border p-5'>
      <h2 className='text-kapwa-text-strong flex items-center gap-2 text-base font-bold'>
        <Icon className='text-kapwa-text-brand h-5 w-5' aria-hidden='true' />
        {title}
      </h2>
      {intro && (
        <p className='text-kapwa-text-support text-xs leading-relaxed'>
          {intro}
        </p>
      )}
      {children}
    </div>
  );
}

function YearSelect({
  years,
  value,
  onChange,
}: {
  years: number[];
  value: number;
  onChange: (year: number) => void;
}) {
  return (
    <label className='text-kapwa-text-support flex items-center gap-2 text-xs font-medium'>
      Audit year
      <select
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        className='border-kapwa-border-weak bg-kapwa-bg-surface text-kapwa-text-strong focus-visible:ring-kapwa-border-brand rounded-lg border py-1.5 pr-8 pl-3 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none'
      >
        {[...years].reverse().map(y => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );
}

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
            <tr className='text-kapwa-text-disabled border-kapwa-border-weak border-b text-[10px] font-bold tracking-wider uppercase'>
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
                <td className='text-kapwa-text-strong px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums'>
                  {millions(r.coa)}
                </td>
                <td className='text-kapwa-text-strong px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums'>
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

export default function BudgetVsActualPage({
  years = coaYears,
}: {
  years?: CoaYear[];
}) {
  const [selected, setSelected] = useState(years[years.length - 1]?.year);
  const year = years.find(y => y.year === selected);
  if (!year) return null;

  const revenue = year.revenue.totals.all;
  const current = year.appropriations.current.total;
  const continuing = year.appropriations.continuing.total;
  const shortfalls = revenueShortfalls(year, undefined, years);

  const revenueRows: Row[] = year.revenue.lines
    .filter(l => l.final !== 0 || l.actual !== 0)
    .map(l => ({ ...l, key: l.id, label: revenueLabel(l) }));
  const sectors = sectorSummary(year).map(s => ({ ...s, key: s.sector }));
  const mainSectors = sectors.filter(s => s.group === null);
  const setAside = sectors.filter(s => s.group === 'other_purposes');
  const carriedOver = sectorSummary(year, 'continuing')
    .filter(s => s.final !== 0 || s.actual !== 0)
    .map(s => ({ ...s, key: s.sector }));

  return (
    <div className='animate-in fade-in mx-auto max-w-7xl space-y-6 pb-20 duration-500'>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbHome href='/' />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href='/transparency'>Transparency</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Budget vs Actual</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className='border-kapwa-border-weak bg-kapwa-bg-surface flex flex-col gap-6 rounded-3xl border p-8 shadow-sm xl:flex-row xl:items-center xl:justify-between'>
        <div className='space-y-4'>
          <div className='flex flex-wrap items-center gap-2'>
            <Badge variant='primary' dot>
              Audited by COA
            </Badge>
            <Badge variant='slate'>Full year {year.year}</Badge>
          </div>
          <h1 className='text-kapwa-text-strong kapwa-heading-xl flex items-center gap-3 font-extrabold'>
            <Scale className='text-kapwa-text-success h-8 w-8' />
            Budget vs Actual
          </h1>
          <p className='text-kapwa-text-disabled max-w-2xl text-sm leading-relaxed font-medium'>
            What the city planned to collect and spend, and what it actually
            did, from the Commission on Audit&apos;s Annual Audit Reports.
            Spending here counts what the city committed against its budget
            (obligations), not cash paid out, so it differs from the quarterly
            cash figures on{' '}
            <Link
              to='/transparency/financial'
              className='text-kapwa-text-brand underline'
            >
              Financial Performance
            </Link>
            .
          </p>
        </div>
        <div className='border-kapwa-border-weak bg-kapwa-bg-surface-raised shrink-0 rounded-2xl border p-4'>
          <YearSelect
            years={years.map(y => y.year)}
            value={year.year}
            onChange={setSelected}
          />
        </div>
      </div>

      <div
        role='region'
        aria-label='Budget vs actual summary'
        className='grid grid-cols-1 gap-4 lg:grid-cols-3'
      >
        <StatCard
          label='Revenue collected'
          value={peso(revenue.actual)}
          subtext={`${percent(utilization(revenue))} of the ${peso(revenue.final)} budget`}
          icon={Landmark}
          iconBg='bg-kapwa-green-50 text-kapwa-green-600'
          hover={false}
        />
        <StatCard
          label='Budget used'
          value={peso(current.actual)}
          subtext={`${percent(utilization(current))} of ${peso(current.final)}; ${peso(current.final - current.actual)} not used`}
          icon={ReceiptText}
          iconBg='bg-kapwa-red-50 text-kapwa-red-600'
          hover={false}
        />
        <StatCard
          label='Earlier projects carried over'
          value={peso(continuing.actual)}
          subtext={`${percent(utilization(continuing))} of ${peso(continuing.final)} in capital budgets from earlier years`}
          icon={Hammer}
          iconBg='bg-kapwa-bg-brand-weak text-kapwa-text-brand'
          hover={false}
        />
      </div>

      {shortfalls.length > 0 && (
        <div
          role='note'
          className='border-kapwa-border-warning bg-kapwa-bg-warning-weak text-kapwa-text-strong flex gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed'
        >
          <AlertTriangle
            className='text-kapwa-text-warning mt-0.5 h-4 w-4 shrink-0'
            aria-hidden='true'
          />
          <div className='space-y-1'>
            <p className='text-kapwa-text-warning font-bold'>
              Collected well under budget
            </p>
            <ul className='space-y-1'>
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
          </div>
        </div>
      )}

      <div className='grid grid-cols-1 gap-6 xl:grid-cols-2'>
        <Panel
          title='Revenue by source'
          icon={Landmark}
          intro='The bar is what came in; the tick is the budget.'
        >
          <AmountTable
            caption={`Revenue by source, budget and actual, ${year.year}`}
            rows={revenueRows}
            actualHeading='Collected'
          />
        </Panel>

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
              <h3 className='text-kapwa-text-strong pt-2 text-sm font-bold'>
                Set aside by law
              </h3>
              <p className='text-kapwa-text-support text-xs leading-relaxed'>
                Funds the city must budget for specific purposes, such as
                disaster risk reduction and the 20% Development Fund.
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
      </div>

      <div className='text-kapwa-text-support space-y-2 text-xs leading-relaxed'>
        {year.checks.length === 0 ? (
          <p className='flex items-start gap-2'>
            <CheckCircle2
              className='text-kapwa-text-success mt-0.5 h-4 w-4 shrink-0'
              aria-hidden='true'
            />
            Every row, subtotal and total in COA&apos;s {year.year} statement
            adds up.
          </p>
        ) : (
          <div className='flex items-start gap-2'>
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
          </div>
        )}
        <p>{coaBudgetVsActual.coverage}</p>
        <p className='flex flex-wrap items-center gap-x-4 gap-y-1'>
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
        </p>
      </div>

      <SourcesAgree years={years} />

      <Link
        to='/transparency/financial'
        className='border-kapwa-border-weak bg-kapwa-bg-surface hover:border-kapwa-border-brand group flex items-center justify-between gap-4 rounded-2xl border p-5 transition-colors'
      >
        <span>
          <span className='text-kapwa-text-strong block text-sm font-bold'>
            Quarterly income and spending
          </span>
          <span className='text-kapwa-text-support block text-xs'>
            Cash figures the city reports to BLGF every quarter, from 2009.
          </span>
        </span>
        <ArrowRight
          className='text-kapwa-text-brand h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1'
          aria-hidden='true'
        />
      </Link>

      <footer className='pt-6 text-center'>
        <div className='border-kapwa-border-weak bg-kapwa-bg-surface inline-flex items-center gap-2 rounded-full border px-4 py-2 shadow-sm'>
          <ShieldCheck className='text-kapwa-text-success h-4 w-4' />
          <span className='text-kapwa-text-disabled text-[10px] font-bold tracking-widest uppercase'>
            Source:{' '}
            <a
              href={coaBudgetVsActual.source.index_url}
              target='_blank'
              rel='noreferrer'
              className='hover:text-kapwa-text-brand underline'
            >
              Annual Audit Reports, Commission on Audit
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
