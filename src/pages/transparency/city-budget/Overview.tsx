import { Fragment, useState } from 'react';

import { Link, useLocation } from 'react-router-dom';

import {
  Building2,
  ChevronRight,
  HelpCircle,
  Landmark,
  PiggyBank,
  ReceiptText,
  Wallet,
} from 'lucide-react';

import { CantTell, Meter, Panel, Section } from '../budget-vs-actual/shared';
import { TD_NUM, TH_ROW } from '../budget-vs-actual/utils';
import {
  figurePeso,
  percent,
  periodLabel,
  pesoOf,
  shareOf,
  sourceShort,
} from './format';

import { StatCard } from '@/components/ui/StatCard';

import {
  AuditedYear,
  CityBudgetYear,
  SoFarYear,
} from '@/data/transparency/cityBudget';
import { pesos, centavos } from '@/data/transparency/fundForms';

/** "a, b and c". */
const listOf = (items: string[]) =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const NUMBER_WORDS: Record<number, string> = {
  2: 'Two',
  3: 'Three',
  4: 'Four',
};

/** The year's answer in one sentence, then its headline figures. */
export function Headline({ year }: { year: CityBudgetYear }) {
  return year.status === 'audited' ? (
    <AuditedHeadline year={year} />
  ) : (
    <SoFarHeadline year={year} />
  );
}

/**
 * Readers take "collected minus used" for money sent back to the treasury.
 * It is neither cash nor COA's surplus, so say what it is and point to the
 * cash figures under "More detail".
 */
function MoneyLeftNote({ year }: { year: AuditedYear }) {
  const { search } = useLocation();
  const { used, used_earlier_budgets: earlier, collected } = year.summary;
  const difference = centavos(collected.amount) - centavos(used.amount);
  const surplus = difference - centavos(earlier.amount);
  const size = (c: bigint) => pesoOf(pesos(c < 0n ? -c : c));
  return (
    <div
      role='note'
      className='border-kapwa-border-weak bg-kapwa-bg-surface-raised text-kapwa-text-support flex gap-3 rounded-xl border px-4 py-3 text-xs leading-relaxed'
    >
      <HelpCircle
        className='text-kapwa-text-brand mt-0.5 h-4 w-4 shrink-0'
        aria-hidden='true'
      />
      <p>
        <span className='text-kapwa-text-strong font-semibold'>
          Collected minus used isn&apos;t money left over.
        </span>{' '}
        The {size(difference)} between what came in and what was used is not
        cash in the treasury. COA also counts {figurePeso(earlier)} committed in{' '}
        {year.year} against earlier years&apos; budgets, which leaves a budget{' '}
        {surplus < 0n ? 'deficit' : 'surplus'} of {size(surplus)}, and even that
        counts income and commitments, not cash. For the cash the city held at
        the end of {year.year}, see{' '}
        <Link
          to={{ search, hash: 'money-left' }}
          preventScrollReset
          className='text-kapwa-text-brand font-semibold underline'
        >
          Money left
        </Link>{' '}
        under More detail.
      </p>
    </div>
  );
}

function AuditedHeadline({ year }: { year: AuditedYear }) {
  const { budget, used, collected, income_target } = year.summary;
  const notUsed = pesos(centavos(budget.amount) - centavos(used.amount));
  const usedShare = percent(shareOf(used.amount, budget.amount));
  return (
    <section aria-labelledby='headline-heading' className='space-y-4'>
      <h2 id='headline-heading' className='sr-only'>
        {year.year} at a glance
      </h2>
      <p className='text-kapwa-text-strong text-lg leading-relaxed font-semibold'>
        In {year.year} the city had a budget of {figurePeso(budget)} and used{' '}
        {figurePeso(used)} of it ({usedShare}). It collected{' '}
        {figurePeso(collected)}.
      </p>
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <StatCard
          label='Budget'
          value={figurePeso(budget)}
          subtext={`The year's final budget (${sourceShort(budget)})`}
          icon={Landmark}
          iconBg='bg-kapwa-bg-brand-weak text-kapwa-text-brand'
        />
        <StatCard
          label='Used'
          value={figurePeso(used)}
          subtext={`${usedShare} of the budget, committed to spending (${sourceShort(used)})`}
          icon={ReceiptText}
          iconBg='bg-kapwa-red-50 text-kapwa-red-600'
        />
        <StatCard
          label='Not used'
          value={pesoOf(notUsed)}
          subtext={`${percent(shareOf(notUsed, budget.amount))} of the budget`}
          icon={PiggyBank}
          iconBg='bg-kapwa-bg-surface-raised text-kapwa-text-support'
        />
        <StatCard
          label='Collected'
          value={figurePeso(collected)}
          subtext={`${percent(shareOf(collected.amount, income_target.amount))} of the ${figurePeso(income_target)} the budget expected (${sourceShort(collected)})`}
          icon={Wallet}
          iconBg='bg-kapwa-green-50 text-kapwa-green-600'
        />
      </div>
      <MoneyLeftNote year={year} />
    </section>
  );
}

function SoFarHeadline({ year }: { year: SoFarYear }) {
  const { budget, paid, collected } = year.summary;
  const period = periodLabel(year);
  return (
    <section aria-labelledby='headline-heading' className='space-y-4'>
      <h2 id='headline-heading' className='sr-only'>
        {year.year} so far
      </h2>
      <p className='text-kapwa-text-strong text-lg leading-relaxed font-semibold'>
        From {period} the city collected {figurePeso(collected)} and paid out{' '}
        {figurePeso(paid)} in cash
        {budget && (
          <>, against a budget of {figurePeso(budget)} proposed for the year</>
        )}
        . These are the city&apos;s own figures: COA hasn&apos;t audited{' '}
        {year.year} yet.
      </p>
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
        <StatCard
          label='Proposed budget'
          value={figurePeso(budget)}
          subtext={
            budget?.scope === 'general_fund'
              ? "The city's budget form for the year, General Fund only"
              : "The city's budget form for the year"
          }
          icon={Landmark}
          iconBg='bg-kapwa-bg-brand-weak text-kapwa-text-brand'
        />
        <StatCard
          label='Paid so far'
          value={figurePeso(paid)}
          subtext={`Cash, ${period} (${sourceShort(paid)})`}
          icon={ReceiptText}
          iconBg='bg-kapwa-red-50 text-kapwa-red-600'
        />
        <StatCard
          label='Collected so far'
          value={figurePeso(collected)}
          subtext={`Cash, ${period} (${sourceShort(collected)})`}
          icon={Wallet}
          iconBg='bg-kapwa-green-50 text-kapwa-green-600'
        />
      </div>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        Cash paid isn&apos;t the same as money used: COA counts spending when
        the city commits it, often months before the cash goes out. So
        there&apos;s no &ldquo;share of the budget used&rdquo; for {year.year}{' '}
        until it is audited.
      </p>
    </section>
  );
}

/** Where the money went: budget against used by service, or cash by service. */
export function Services({ year }: { year: CityBudgetYear }) {
  return (
    <Section
      id='services'
      step='Where it went'
      title={
        year.status === 'audited'
          ? `Budget and money used by service, ${year.year}`
          : `Cash paid by service, ${periodLabel(year)}`
      }
      lead={
        year.status === 'audited'
          ? "Each service's final budget against what the city committed to spending, as audited by COA. The bar is how much of its budget a service used; the tick marks the budget."
          : `What the city paid in cash for each service so far, as it reports to BLGF every quarter. The ${year.year} budget form has no split by service, so there is no budget to compare with yet.`
      }
    >
      <Panel title='Services' icon={Building2}>
        {year.status === 'audited' ? (
          <AuditedServices year={year} />
        ) : (
          <PaidServices year={year} />
        )}
        <CantTell>
          how much a single office or program spent, such as Ospital ng
          Parañaque, or how much went to cash aid (ayuda).{' '}
          {year.status === 'audited' ? 'COA' : 'BLGF'} reports spending by
          service only, so the hospital is counted inside Health and cash aid
          inside Social welfare. The city last posted its budget by office for
          2021. Answering it needs the city&apos;s budget and spending by office
          and program, through a Freedom of Information request.
        </CantTell>
      </Panel>
    </Section>
  );
}

const TD_BUDGET =
  'text-kapwa-text-support hidden px-3 py-2.5 text-right font-mono text-xs whitespace-nowrap tabular-nums sm:table-cell';
const TD_SHARE =
  'text-kapwa-text-strong py-2.5 pl-3 text-right font-mono text-xs font-bold whitespace-nowrap tabular-nums';

/**
 * Budget against used by service. A service with more than one kind of
 * spending opens to show it split into salaries, running costs and
 * buildings, equipment and projects (COA's expense classes).
 */
function AuditedServices({ year }: { year: AuditedYear }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setOpen(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const separate = year.funds.filter(
    f => !f.included_in_service && f.used && f.budget
  );
  const inside = year.funds.filter(f => f.included_in_service && f.used);
  return (
    <>
      <p className='text-kapwa-text-support text-xs'>
        Open a service to see how much went to salaries, running costs, and
        buildings, equipment and projects.
      </p>
      <div className='overflow-x-auto'>
        <table className='w-full border-collapse text-sm'>
          <caption className='sr-only'>
            Budget and money used by service, {year.year}. Each service opens to
            its split by kind of spending.
          </caption>
          <thead>
            <tr className={TH_ROW}>
              <th scope='col' className='py-2 pr-3 text-left'>
                Service
              </th>
              <th
                scope='col'
                className='hidden px-3 py-2 text-right sm:table-cell'
              >
                Budget
              </th>
              <th scope='col' className='px-3 py-2 text-right'>
                Used
              </th>
              <th scope='col' className='py-2 pl-3 text-right'>
                Of budget
              </th>
            </tr>
          </thead>
          <tbody className='divide-kapwa-border-weak divide-y'>
            {year.services.map(s => {
              const budget = Number(s.budget?.amount ?? 0);
              const used = Number(s.used?.amount ?? 0);
              const classes = s.classes ?? [];
              const opens = classes.length > 1;
              const isOpen = opens && open.has(s.id);
              const panel = `service-${s.id}-classes`;
              return (
                <Fragment key={s.id}>
                  <tr>
                    <th
                      scope='row'
                      className='text-kapwa-text-strong py-2.5 pr-3 text-left font-medium'
                    >
                      {opens ? (
                        <button
                          type='button'
                          aria-expanded={isOpen}
                          aria-controls={panel}
                          onClick={() => toggle(s.id)}
                          className='focus-visible:ring-kapwa-border-brand -ml-1 inline-flex items-center gap-1 rounded px-1 text-left hover:underline focus-visible:ring-2 focus-visible:outline-none'
                        >
                          <ChevronRight
                            className={`text-kapwa-text-brand h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`}
                            aria-hidden='true'
                          />
                          {s.label}
                        </button>
                      ) : (
                        <>
                          {s.label}
                          {classes[0] && (
                            <span className='text-kapwa-text-support block text-xs font-normal'>
                              All {classes[0].label.toLowerCase()}
                            </span>
                          )}
                        </>
                      )}
                      <Meter final={budget} actual={used} />
                    </th>
                    <td className={TD_BUDGET}>{figurePeso(s.budget)}</td>
                    <td className={`${TD_NUM} font-semibold`}>
                      {figurePeso(s.used)}
                    </td>
                    <td className={TD_SHARE}>
                      {percent(shareOf(s.used?.amount, s.budget?.amount))}
                    </td>
                  </tr>
                  {isOpen &&
                    classes.map((c, i) => (
                      <tr
                        key={c.id}
                        id={i === 0 ? panel : undefined}
                        className='bg-kapwa-bg-surface-raised'
                      >
                        <th
                          scope='row'
                          className='text-kapwa-text-support py-2 pr-3 pl-7 text-left text-xs font-medium'
                        >
                          <span className='sr-only'>{s.label}: </span>
                          {c.label}
                          <Meter
                            final={Number(c.budget.amount)}
                            actual={Number(c.used.amount)}
                          />
                        </th>
                        <td className={TD_BUDGET}>{figurePeso(c.budget)}</td>
                        <td className={`${TD_NUM} text-xs`}>
                          {figurePeso(c.used)}
                        </td>
                        <td className={`${TD_SHARE} font-semibold`}>
                          {percent(shareOf(c.used.amount, c.budget.amount))}
                        </td>
                      </tr>
                    ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className='text-kapwa-text-support text-xs leading-relaxed'>
        COA counts{' '}
        {NUMBER_WORDS[separate.length]?.toLowerCase() ?? separate.length} funds
        the law sets aside apart from the services:{' '}
        {listOf(separate.map(f => f.label))}. They are under Special funds
        below, and with the services above they make up the{' '}
        {figurePeso(year.summary.used)} used.
      </p>
      {inside.length > 0 && (
        <p className='text-kapwa-text-support text-xs leading-relaxed'>
          {inside.length === 1
            ? 'One fund'
            : `${NUMBER_WORDS[inside.length] ?? inside.length} funds`}{' '}
          the law sets aside {inside.length === 1 ? 'is' : 'are'} already
          counted inside a service, not on top of it:{' '}
          {listOf(
            inside.map(f => {
              const service = year.services.find(
                s => s.id === f.included_in_service
              );
              return `the ${f.label}'s ${figurePeso(f.budget)} budget is part of ${service?.label ?? f.included_in_service}'s ${figurePeso(service?.budget)}`;
            })
          )}
          .
        </p>
      )}
    </>
  );
}

function PaidServices({ year }: { year: SoFarYear }) {
  const max = Math.max(...year.services.map(s => Number(s.paid?.amount ?? 0)));
  return (
    <div className='overflow-x-auto'>
      <table className='w-full border-collapse text-sm'>
        <caption className='sr-only'>
          Cash paid by service, {periodLabel(year)}
        </caption>
        <thead>
          <tr className={TH_ROW}>
            <th scope='col' className='py-2 pr-3 text-left'>
              Service
            </th>
            <th scope='col' className='py-2 pl-3 text-right'>
              Paid
            </th>
          </tr>
        </thead>
        <tbody className='divide-kapwa-border-weak divide-y'>
          {year.services.map(s => {
            const paid = Number(s.paid?.amount ?? 0);
            return (
              <tr key={s.id}>
                <th
                  scope='row'
                  className='text-kapwa-text-strong py-2.5 pr-3 text-left font-medium'
                >
                  {s.label}
                  <div
                    aria-hidden='true'
                    className='bg-kapwa-bg-surface-raised mt-1.5 h-2 w-full rounded-full'
                  >
                    <div
                      className='bg-kapwa-bg-brand-default h-2 rounded-full'
                      style={{ width: `${max > 0 ? (paid / max) * 100 : 0}%` }}
                    />
                  </div>
                </th>
                <td className={`${TD_NUM} font-semibold`}>
                  {figurePeso(s.paid)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className='text-kapwa-text-support pt-2 text-xs'>
        BLGF publishes these in millions, so each is rounded to the nearest
        ₱10,000.
      </p>
    </div>
  );
}
