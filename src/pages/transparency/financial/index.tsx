import { Link } from 'react-router-dom';

import {
  ArrowRight,
  BarChart2Icon,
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
// UI Components
import { Badge } from '@/components/ui/Badge';

import { CantTell } from '@/pages/transparency/budget-vs-actual/shared';
import FinancialPieChart, {
  ChartDataPoint,
} from '@/pages/transparency/components/FinancialPieChart';
import QuarterToggle from '@/pages/transparency/components/QuarterToggle';
import SummaryCards from '@/pages/transparency/components/SummaryCards';

import { useFinancialData } from '@/hooks/useFinancialData';

import { formatLabel } from '@/lib/budgetUtils';

export default function FinancialPage() {
  const {
    years,
    selectedYear,
    setSelectedYear,
    viewMode,
    setViewMode,
    quartersInYear,
    selectedQuarter,
    setSelectedQuarter,
    displayedIncome,
    displayedExpenditure,
    displayedFundSummary,
    comparisonBaseline,
    getQuarter,
    displayedQuarter,
  } = useFinancialData();

  // BLGF quarterly figures are cumulative from January.
  const QUARTER_END = {
    Q1: 'March',
    Q2: 'June',
    Q3: 'September',
    Q4: 'December',
  };
  const periodQuarter = getQuarter(
    displayedQuarter.period
  ) as keyof typeof QUARTER_END;
  const periodLabel =
    periodQuarter === 'Q4'
      ? `Full year ${selectedYear}`
      : `January to ${QUARTER_END[periodQuarter]} ${selectedYear}`;
  const isPreliminary = Boolean(displayedQuarter.preliminary);

  // --- Transform Data for Charts ---
  const calcPct = (val: number, total: number) => (total > 0 ? val / total : 0);

  // ---------------- INCOME DATA PREP ---------------- //
  const localTotal = displayedIncome.local_sources.total_local_sources;
  const externalTotal = displayedIncome.external_sources.total_external_sources;
  const grandTotalIncome =
    displayedIncome.total_current_operating_income ||
    localTotal + externalTotal;

  const incomeChartData: ChartDataPoint[] = [
    {
      name: 'Local Sources',
      value: localTotal,
      percent: calcPct(localTotal, grandTotalIncome),
      details: [
        {
          name: 'Real Property Tax',
          value:
            displayedIncome.local_sources.tax_revenue.real_property_tax.total,
          percent: calcPct(
            displayedIncome.local_sources.tax_revenue.real_property_tax.total,
            localTotal
          ),
        },
        {
          name: 'Business Tax',
          value: displayedIncome.local_sources.tax_revenue.tax_on_business,
          percent: calcPct(
            displayedIncome.local_sources.tax_revenue.tax_on_business,
            localTotal
          ),
        },
        {
          name: 'Other Taxes',
          value: displayedIncome.local_sources.tax_revenue.other_taxes,
          percent: calcPct(
            displayedIncome.local_sources.tax_revenue.other_taxes,
            localTotal
          ),
        },
        {
          name: 'Regulatory Fees',
          value: displayedIncome.local_sources.non_tax_revenue.regulatory_fees,
          percent: calcPct(
            displayedIncome.local_sources.non_tax_revenue.regulatory_fees,
            localTotal
          ),
        },
        {
          name: 'Economic Ent.',
          value:
            displayedIncome.local_sources.non_tax_revenue
              .receipts_from_economic_enterprises,
          percent: calcPct(
            displayedIncome.local_sources.non_tax_revenue
              .receipts_from_economic_enterprises,
            localTotal
          ),
        },
        {
          name: 'Service Charges',
          value:
            displayedIncome.local_sources.non_tax_revenue.service_user_charges,
          percent: calcPct(
            displayedIncome.local_sources.non_tax_revenue.service_user_charges,
            localTotal
          ),
        },
      ],
    },
    {
      name: 'External Sources',
      value: externalTotal,
      percent: calcPct(externalTotal, grandTotalIncome),
      details: [
        {
          name: 'NTA',
          value: displayedIncome.external_sources.national_tax_allotment,
          percent: calcPct(
            displayedIncome.external_sources.national_tax_allotment,
            externalTotal
          ),
        },
        {
          name: 'Other Shares',
          value:
            displayedIncome.external_sources
              .other_shares_from_national_tax_collection,
          percent: calcPct(
            displayedIncome.external_sources
              .other_shares_from_national_tax_collection,
            externalTotal
          ),
        },
        {
          name: 'Grants/Aids',
          value:
            displayedIncome.external_sources
              .extraordinary_receipts_grants_donations_aids,
          percent: calcPct(
            displayedIncome.external_sources
              .extraordinary_receipts_grants_donations_aids,
            externalTotal
          ),
        },
      ],
    },
  ];

  // ---------------- EXPENDITURE DATA PREP ---------------- //
  const socialTotal =
    displayedExpenditure.social_services.total_social_services;
  const grandTotalExp =
    displayedExpenditure.total_current_operating_expenditures ||
    displayedExpenditure.general_public_services +
      socialTotal +
      displayedExpenditure.economic_services +
      displayedExpenditure.debt_service_interest_expense;

  const expenditureChartData: ChartDataPoint[] = [
    {
      name: 'General Public Services',
      value: displayedExpenditure.general_public_services,
      percent: calcPct(
        displayedExpenditure.general_public_services,
        grandTotalExp
      ),
    },
    {
      name: 'Social Services',
      value: socialTotal,
      percent: calcPct(socialTotal, grandTotalExp),
      details: Object.entries(displayedExpenditure.social_services)
        .filter(([key]) => key !== 'total_social_services')
        .map(([key, value]) => ({
          name: formatLabel(key),
          value,
          percent: calcPct(value, socialTotal),
        })),
    },
    {
      name: 'Economic Services',
      value: displayedExpenditure.economic_services,
      percent: calcPct(displayedExpenditure.economic_services, grandTotalExp),
    },
    {
      name: 'Debt Service',
      value: displayedExpenditure.debt_service_interest_expense,
      percent: calcPct(
        displayedExpenditure.debt_service_interest_expense,
        grandTotalExp
      ),
    },
  ];

  return (
    <div className='animate-in fade-in mx-auto max-w-7xl space-y-6 pb-20 duration-500'>
      {/* 1. Standardized Breadcrumbs */}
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
            <BreadcrumbPage>Financial Report</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* 2. Unified Header with Controls */}
      <div className='border-kapwa-border-weak bg-kapwa-bg-surface flex flex-col gap-8 rounded-3xl border p-8 shadow-sm xl:flex-row xl:items-center xl:justify-between'>
        <div className='space-y-4'>
          <div className='flex flex-wrap items-center gap-2'>
            <Badge variant='primary' dot>
              BLGF eSRE
            </Badge>
            <Badge variant='slate'>{periodLabel}</Badge>
            {isPreliminary && <Badge variant='warning'>Preliminary</Badge>}
          </div>
          <h1 className='text-kapwa-text-strong kapwa-heading-xl font-extrabold flex items-center gap-3'>
            <BarChart2Icon className='h-8 w-8 text-kapwa-text-success' />
            Financial Performance
          </h1>
          <p className='text-kapwa-text-disabled max-w-xl text-sm leading-relaxed font-medium'>
            Independent visualization of the city&apos;s income and spending, as
            reported by the city to the Bureau of Local Government Finance. Each
            quarter is a running total from January: Q2 shows January to June,
            and Q4 is the full year.
          </p>
          {displayedQuarter.note && (
            <p
              role='note'
              className='border-kapwa-border-warning bg-kapwa-bg-warning-weak text-kapwa-text-strong max-w-xl rounded-xl border px-4 py-3 text-sm leading-relaxed'
            >
              <span className='text-kapwa-text-warning font-bold'>
                Note on {displayedQuarter.period.replace('-', ' ')}:
              </span>{' '}
              {displayedQuarter.note}
            </p>
          )}
        </div>

        <div className='border-kapwa-border-weak bg-kapwa-bg-surface-raised shrink-0 rounded-2xl border p-4'>
          <QuarterToggle
            quarters={quartersInYear.map(q => getQuarter(q.period))}
            years={years}
            viewMode={viewMode}
            selectedYear={selectedYear}
            selectedQuarter={getQuarter(selectedQuarter.period)}
            coveredQuarter={periodQuarter}
            onYearChange={setSelectedYear}
            onViewModeChange={setViewMode}
            onQuarterChange={q => {
              const found = quartersInYear.find(
                x => getQuarter(x.period) === q
              );
              if (found) setSelectedQuarter(found);
            }}
          />
        </div>
      </div>

      {/* 3. KPI Cards - Uses established card patterns inside SummaryCards */}
      <div role='region' aria-label='Financial Summary Cards'>
        <SummaryCards
          income={displayedIncome}
          expenditure={displayedExpenditure}
          fundSummary={displayedFundSummary}
          prevYear={comparisonBaseline}
          comparedWith={
            periodQuarter === 'Q4'
              ? `full year ${Number(selectedYear) - 1}`
              : `January to ${QUARTER_END[periodQuarter]} ${Number(selectedYear) - 1}`
          }
        />
      </div>

      {/* 4. Charts Grid - Standardized Color Palettes */}
      <div className='grid grid-cols-1 gap-8 lg:grid-cols-2'>
        <FinancialPieChart
          title='Income Composition'
          period={periodLabel}
          icon={Landmark}
          data={incomeChartData}
          valuesInMillions
          total={grandTotalIncome}
          // BetterGov: Brand for local, Blue for national, Gray for others
          colors={[
            'var(--color-kapwa-brand-600)',
            'var(--color-kapwa-blue-600)',
            'var(--color-kapwa-gray-500)',
            'var(--color-kapwa-gray-400)',
          ]}
        />

        <FinancialPieChart
          title='Expenditure Allocation'
          period={periodLabel}
          icon={ReceiptText}
          data={expenditureChartData}
          valuesInMillions
          total={displayedExpenditure.total_current_operating_expenditures}
          // BetterGov: Red for services, Orange for economic, Yellow for debt
          colors={[
            'var(--color-kapwa-red-600)',
            'var(--color-kapwa-orange-600)',
            'var(--color-kapwa-yellow-600)',
            'var(--color-kapwa-blue-600)',
          ]}
        />
      </div>

      <CantTell>
        how much a single office or program spent, such as Ospital ng Parañaque,
        or how much went to cash aid (ayuda). BLGF reports spending by sector
        only, so the hospital is counted inside health and cash aid inside
        social welfare. For each service&apos;s salaries, running costs and
        capital spending, see City Budget&apos;s audited years. Answering the
        rest needs the city&apos;s budget and spending by office and program,
        through a Freedom of Information request.
      </CantTell>

      {/* 5. Where to compare with the budget */}
      <Link
        to='/transparency/city-budget'
        className='border-kapwa-border-weak bg-kapwa-bg-surface hover:border-kapwa-border-brand group flex items-center justify-between gap-4 rounded-2xl border p-5 transition-colors'
      >
        <span className='flex items-center gap-4'>
          <span className='bg-kapwa-bg-brand-weak text-kapwa-text-brand rounded-xl p-2.5'>
            <Scale className='h-5 w-5' aria-hidden='true' />
          </span>
          <span>
            <span className='text-kapwa-text-strong block text-sm font-bold'>
              Did the city collect and spend what it budgeted?
            </span>
            <span className='text-kapwa-text-support block text-xs'>
              See City Budget, from the Commission on Audit&apos;s yearly audit
              of the city and the city&apos;s own fund reports.
            </span>
          </span>
        </span>
        <ArrowRight
          className='text-kapwa-text-brand h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1'
          aria-hidden='true'
        />
      </Link>

      {/* 6. Accessibility Footer */}
      <footer className='pt-10 text-center'>
        <div className='border-kapwa-border-weak bg-kapwa-bg-surface inline-flex items-center gap-2 rounded-full border px-4 py-2 shadow-sm'>
          <ShieldCheck className='h-4 w-4 text-kapwa-text-success' />
          <span className='text-kapwa-text-disabled text-[10px] font-bold tracking-widest uppercase'>
            Source:{' '}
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
