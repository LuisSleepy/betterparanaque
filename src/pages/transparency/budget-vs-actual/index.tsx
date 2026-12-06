import { useState } from 'react';

import { Link } from 'react-router-dom';

import {
  ArrowRight,
  Landmark,
  ReceiptText,
  Scale,
  ShieldCheck,
  Vault,
} from 'lucide-react';

import { AboutFigures, MoneyIn, MoneyLeft, MoneyOut } from './sections';
import { peso, percent } from './utils';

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
  CoaYear,
  coaBudgetVsActual,
  coaYears,
  utilization,
} from '@/data/transparency/coaBudgetVsActual';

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

/** A summary card that jumps to the section answering its question. */
function JumpCard({
  href,
  ...card
}: { href: string } & Parameters<typeof StatCard>[0]) {
  return (
    <a
      href={href}
      className='focus-visible:ring-kapwa-border-brand block rounded-2xl focus-visible:ring-2 focus-visible:outline-none'
    >
      <StatCard {...card} hover />
    </a>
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
  const treasury = budgetData.find(q => q.period === `Q4-${year.year}`)
    ?.fund_summary?.fund_cash_balance_end;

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
            Three questions about the city&apos;s money: how much came in, how
            much went out and where, and how much is left. The Commission on
            Audit&apos;s Annual Audit Reports give what the city planned and
            committed; the cash the city reports to BLGF every quarter shows
            when it was paid. Quarterly cash figures on their own are on{' '}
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

      <nav
        aria-label='Budget vs actual summary'
        className='grid grid-cols-1 gap-4 lg:grid-cols-3'
      >
        <JumpCard
          href='#money-in'
          label='Money in'
          value={peso(revenue.actual)}
          subtext={`Collected: ${percent(utilization(revenue))} of the ${peso(revenue.final)} budget`}
          icon={Landmark}
          iconBg='bg-kapwa-green-50 text-kapwa-green-600'
        />
        <JumpCard
          href='#money-out'
          label='Money out'
          value={peso(current.actual)}
          subtext={`Used: ${percent(utilization(current))} of ${peso(current.final)}; ${peso(current.final - current.actual)} not used`}
          icon={ReceiptText}
          iconBg='bg-kapwa-red-50 text-kapwa-red-600'
        />
        <JumpCard
          href='#money-left'
          label='Money left'
          value={treasury === undefined ? '–' : peso(treasury * 1_000_000)}
          subtext={
            treasury === undefined
              ? `No BLGF year-end figure for ${year.year}`
              : `Treasury Balance at the end of ${year.year} (BLGF, cash)`
          }
          icon={Vault}
          iconBg='bg-kapwa-bg-brand-weak text-kapwa-text-brand'
        />
      </nav>

      <MoneyIn year={year} years={years} />
      <MoneyOut year={year} years={years} />
      <MoneyLeft year={year} years={years} />
      <AboutFigures year={year} years={years} />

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
        <div className='border-kapwa-border-weak bg-kapwa-bg-surface inline-flex flex-wrap items-center justify-center gap-2 rounded-full border px-4 py-2 shadow-sm'>
          <ShieldCheck className='text-kapwa-text-success h-4 w-4' />
          <span className='text-kapwa-text-disabled text-[10px] font-bold tracking-widest uppercase'>
            Sources:{' '}
            <a
              href={coaBudgetVsActual.source.index_url}
              target='_blank'
              rel='noreferrer'
              className='hover:text-kapwa-text-brand underline'
            >
              Annual Audit Reports, Commission on Audit
            </a>{' '}
            ·{' '}
            <a
              href='https://blgf.gov.ph/lgu-fiscal-data/'
              target='_blank'
              rel='noreferrer'
              className='hover:text-kapwa-text-brand underline'
            >
              Statement of Receipts and Expenditures, BLGF
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
