import { useEffect, useRef } from 'react';

import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { ArrowRight, Landmark, ShieldCheck } from 'lucide-react';

import {
  AboutFigures,
  MoneyIn,
  MoneyLeft,
  MoneyOut,
} from '../budget-vs-actual/sections';
import { Funds } from './Funds';
import { Headline, Services } from './Overview';
import { Projects } from './Projects';
import { Checks, Sources } from './Sources';
import { periodLabel } from './format';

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

import { CityBudgetYear, cityBudget } from '@/data/transparency/cityBudget';
import { CoaYear, coaYears } from '@/data/transparency/coaBudgetVsActual';

/** Anchors of the Budget vs Actual sections, kept under "More detail". */
const DETAIL_ANCHORS = ['money-in', 'money-out', 'money-left', 'about-figures'];

function YearTabs({
  years,
  value,
  onChange,
}: {
  years: CityBudgetYear[];
  value: number;
  onChange: (year: number) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // Arrow keys move between tabs, as the ARIA tabs pattern expects.
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + years.length) % years.length;
    onChange(years[next].year);
    refs.current[next]?.focus();
  };
  return (
    <div
      role='tablist'
      aria-label='Year'
      className='border-kapwa-border-weak bg-kapwa-bg-surface-raised inline-flex max-w-full flex-wrap gap-0.5 self-start rounded-2xl border p-1'
    >
      {years.map((y, i) => {
        const selected = y.year === value;
        return (
          <button
            key={y.year}
            ref={el => {
              refs.current[i] = el;
            }}
            type='button'
            role='tab'
            id={`year-tab-${y.year}`}
            aria-selected={selected}
            aria-controls='year-panel'
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(y.year)}
            onKeyDown={e => onKeyDown(e, i)}
            className={`focus-visible:ring-kapwa-border-brand rounded-xl px-4 py-2 text-sm font-bold focus-visible:ring-2 focus-visible:outline-none ${
              selected
                ? 'bg-kapwa-bg-surface text-kapwa-text-strong shadow-sm'
                : 'text-kapwa-text-support hover:text-kapwa-text-strong'
            }`}
          >
            {y.year}
            {y.status === 'so_far' && (
              <span className='text-kapwa-text-support ml-1 font-medium'>
                so far
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** The Budget vs Actual sections for an audited year, folded away. */
function MoreDetail({ coa }: { coa: CoaYear | undefined }) {
  const { hash } = useLocation();
  const ref = useRef<HTMLDetailsElement>(null);
  const linked = DETAIL_ANCHORS.includes(hash.slice(1));
  // An old Budget vs Actual link (#money-out, ...) opens the fold and
  // scrolls to its section.
  useEffect(() => {
    if (!linked || !ref.current) return;
    ref.current.open = true;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, linked]);
  if (!coa) return null;
  return (
    <details
      ref={ref}
      id='more-detail'
      className='border-kapwa-border-weak bg-kapwa-bg-surface scroll-mt-24 rounded-2xl border p-5'
    >
      <summary className='text-kapwa-text-strong cursor-pointer text-base font-bold'>
        More detail: COA&apos;s full statement for {coa.year}
        <span className='text-kapwa-text-support block text-xs font-normal'>
          Income by source, spending by sector and kind, carried-over money, and
          what was left in the treasury.
        </span>
      </summary>
      <div className='space-y-6 pt-2'>
        <MoneyIn year={coa} years={coaYears} />
        <MoneyOut year={coa} years={coaYears} />
        <MoneyLeft year={coa} years={coaYears} />
        <AboutFigures year={coa} years={coaYears} />
      </div>
    </details>
  );
}

export default function CityBudgetPage({
  years = cityBudget.years,
}: {
  years?: CityBudgetYear[];
}) {
  const [params, setParams] = useSearchParams();
  const latestAudited = [...years].reverse().find(y => y.status === 'audited');
  const fallback = (latestAudited ?? years[years.length - 1])?.year;
  const asked = Number(params.get('year'));
  const year =
    years.find(y => y.year === asked) ?? years.find(y => y.year === fallback);
  if (!year) return null;

  const choose = (y: number) =>
    setParams(
      p => {
        p.set('year', String(y));
        return p;
      },
      { replace: true, preventScrollReset: true }
    );
  const coa = coaYears.find(c => c.year === year.year);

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
            <BreadcrumbPage>City Budget</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className='border-kapwa-border-weak bg-kapwa-bg-surface flex flex-col gap-6 rounded-3xl border p-8 shadow-sm xl:flex-row xl:items-end xl:justify-between'>
        <div className='space-y-4'>
          <h1 className='text-kapwa-text-strong kapwa-heading-xl flex items-center gap-3 font-extrabold'>
            <Landmark className='text-kapwa-text-brand h-8 w-8' />
            City Budget
          </h1>
          <p className='text-kapwa-text-disabled max-w-2xl text-sm leading-relaxed font-medium'>
            How much the city budgeted, how much it used and on which services,
            and how the funds the law sets aside were spent. Audited years come
            from the Commission on Audit; the current year, until it is audited,
            from the city&apos;s own reports.
          </p>
        </div>
        <YearTabs years={years} value={year.year} onChange={choose} />
      </header>

      <div
        role='tabpanel'
        id='year-panel'
        aria-labelledby={`year-tab-${year.year}`}
        className='space-y-6'
      >
        <div className='flex flex-wrap items-center gap-2'>
          {year.status === 'audited' ? (
            <Badge variant='success' dot>
              Audited by COA
            </Badge>
          ) : (
            <Badge variant='warning' dot>
              Not audited yet · as reported by the city
            </Badge>
          )}
          <Badge variant='slate'>
            {year.status === 'audited'
              ? `Full year ${year.year}`
              : periodLabel(year)}
          </Badge>
        </div>

        <Headline year={year} />
        <Services year={year} />
        <Funds year={year} />
        <Projects year={year.year} />
        <Checks year={year} />
        <Sources year={year} />
        <MoreDetail coa={coa} />
      </div>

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
        <p className='border-kapwa-border-weak bg-kapwa-bg-surface text-kapwa-text-disabled inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[10px] font-bold tracking-widest uppercase shadow-sm'>
          <ShieldCheck className='text-kapwa-text-success h-4 w-4' />
          Commission on Audit · BLGF · City of Parañaque Full Disclosure reports
        </p>
      </footer>
    </div>
  );
}
