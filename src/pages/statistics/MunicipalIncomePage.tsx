import { useMemo, useState } from 'react';

import { CHART_THEME, standardAxisProps } from '@/constants/charts';
import {
  CalendarRange,
  Coins,
  Landmark,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Tooltip,
  TooltipProps,
  XAxis,
  YAxis,
} from 'recharts';

import { ResponsiveChart } from '@/components/data-display/ChartContainer';
import { StatGrid } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { DetailSection } from '@/components/layout/PageLayouts';
import { PageHero } from '@/components/layout/PageLayouts';

import FinancialPieChart from '@/pages/transparency/components/FinancialPieChart';

import { formatPesoAdaptive } from '@/lib/format';
import { lguLabels } from '@/lib/lguLabels';

import ariData from '@/data/statistics/ari.json';

const COLORS = {
  national: '#0066eb',
  local: '#cc3e00',
  special: '#059669',
  other: '#64748b',
};

type IncomeYear = (typeof ariData)[number];

const yearOf = (y: IncomeYear) => Number(y.period.replace('FY-', ''));

// Oldest first, for the chart and for finding the year before
const years = [...ariData].sort((a, b) => yearOf(a) - yearOf(b));
// Open on the latest final year; a preliminary year can still be picked.
const defaultYear = yearOf(
  [...years].reverse().find(y => !y.preliminary) ?? years[years.length - 1]
);

// BLGF figures are in millions of pesos
const millions = (value: number) =>
  formatPesoAdaptive(value, 2, true).fullString;

/** BLGF rates come as "71.4%"; show every rate to two decimals. */
const rate = (text: string) => `${parseFloat(text).toFixed(2)}%`;

/** "IRA" until BLGF's headers switched to the National Tax Allotment */
const allotmentName = (y: IncomeYear) =>
  y.allotment_name === 'IRA'
    ? 'Internal revenue allotment'
    : 'National tax allotment';

const SERIES = [
  { key: 'local', name: 'Raised by the city', color: COLORS.local },
  {
    key: 'allotment',
    name: 'National allotment (IRA, now NTA)',
    color: COLORS.national,
  },
  { key: 'shares', name: 'Other national shares', color: COLORS.special },
  { key: 'interest', name: 'Interest income', color: COLORS.other },
] as const;

const chartData = years.map(y => ({
  year: yearOf(y),
  label: y.preliminary ? `${yearOf(y)}*` : String(yearOf(y)),
  preliminary: y.preliminary,
  total: y.summary_indicators.annual_regular_income,
  local: y.locally_sourced_revenue.total_locally_sourced_revenue,
  allotment: y.other_income_sources.national_tax_allotment,
  shares: y.other_shares_from_national_tax_collection.total_other_shares,
  interest: y.other_income_sources.interest_income,
  localShare: rate(y.summary_indicators.dependency_rates.lsr_dependency),
}));
type ChartPoint = (typeof chartData)[number];

function IncomeTooltip({ active, payload }: TooltipProps<number, string>) {
  const point = payload?.[0]?.payload as ChartPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className='border-kapwa-border-weak bg-kapwa-bg-surface min-w-[220px] rounded-xl border p-3 text-xs shadow-xl'>
      <p className='text-kapwa-text-strong mb-2 border-b pb-1 font-bold'>
        FY {point.year}
        {point.preliminary && ' (preliminary)'}
      </p>
      <dl className='space-y-1'>
        {SERIES.map(s => (
          <div key={s.key} className='flex justify-between gap-4'>
            <dt className='text-kapwa-text-support flex items-center gap-1.5'>
              <span
                aria-hidden='true'
                className='h-2 w-2 rounded-full'
                style={{ backgroundColor: s.color }}
              />
              {s.name}
            </dt>
            <dd className='text-kapwa-text-strong font-semibold tabular-nums'>
              {millions(point[s.key])}
            </dd>
          </div>
        ))}
        <div className='text-kapwa-text-strong flex justify-between gap-4 border-t pt-1 font-bold'>
          <dt>Annual regular income</dt>
          <dd className='tabular-nums'>{millions(point.total)}</dd>
        </div>
        <div className='text-kapwa-text-support flex justify-between gap-4'>
          <dt>Share raised by the city</dt>
          <dd className='tabular-nums'>{point.localShare}</dd>
        </div>
      </dl>
    </div>
  );
}

export default function MunicipalIncomePage() {
  const [year, setYear] = useState(defaultYear);
  const index = years.findIndex(y => yearOf(y) === year);
  const data = years[index];
  const previous = index > 0 ? years[index - 1] : undefined;
  const tax = data.locally_sourced_revenue.tax_revenue;
  const nonTax = data.locally_sourced_revenue.non_tax_revenue;

  const ari = data.summary_indicators.annual_regular_income;
  const previousAri = previous?.summary_indicators.annual_regular_income;
  const change = previousAri ? ((ari - previousAri) / previousAri) * 100 : null;
  const allotment = allotmentName(data);
  const allotmentShort = data.allotment_name === 'IRA' ? 'IRA' : 'NTA';

  const itemGroups = [
    {
      title: 'Local Taxes',
      accent: 'text-kapwa-text-accent-orange',
      total: tax.total_tax_revenue,
      items: [
        {
          name: 'Real property tax',
          value: tax.real_property_tax_general_fund,
        },
        { name: 'Business tax', value: tax.tax_on_business },
        { name: 'Other taxes', value: tax.other_taxes },
      ],
    },
    {
      title: 'Non-Tax Revenue',
      accent: 'text-kapwa-text-brand',
      total: nonTax.total_non_tax_revenue,
      items: [
        { name: 'Regulatory fees', value: nonTax.regulatory_fees },
        {
          name: 'Service and user charges',
          value: nonTax.service_user_charges,
        },
        {
          name: 'Economic enterprises',
          value: nonTax.receipts_from_economic_enterprises,
        },
      ],
    },
    {
      title: 'National Shares and Other Income',
      accent: 'text-kapwa-text-success',
      total:
        data.other_income_sources.national_tax_allotment +
        data.other_shares_from_national_tax_collection.total_other_shares +
        data.other_income_sources.interest_income,
      items: [
        {
          name: allotment,
          value: data.other_income_sources.national_tax_allotment,
        },
        {
          name: 'Other national shares',
          value:
            data.other_shares_from_national_tax_collection.total_other_shares,
        },
        {
          name: 'Interest income',
          value: data.other_income_sources.interest_income,
        },
      ],
    },
  ];

  const drillDownIncomeData = useMemo(
    () => [
      {
        name: allotment,
        value: data.other_income_sources.national_tax_allotment,
        color: COLORS.national,
      },
      {
        name: 'Locally Sourced Revenue',
        value: data.locally_sourced_revenue.total_locally_sourced_revenue,
        color: COLORS.local,
        details: [
          {
            name: 'Tax Revenue',
            value: data.locally_sourced_revenue.tax_revenue.total_tax_revenue,
          },
          {
            name: 'Non-Tax Revenue',
            value:
              data.locally_sourced_revenue.non_tax_revenue
                .total_non_tax_revenue,
          },
        ],
      },
      {
        name: 'Other National Shares',
        value:
          data.other_shares_from_national_tax_collection.total_other_shares,
        color: COLORS.special,
      },
      {
        name: 'Interest Income',
        value: data.other_income_sources.interest_income,
        color: COLORS.other,
      },
    ],
    [data, allotment]
  );

  return (
    <>
      {/* PageHero - documented pattern for layout headers */}
      <PageHero
        title={`${lguLabels.adjective} Income`}
        description='Detailed analysis of revenue sources, fiscal autonomy, and national tax dependency.'
      >
        <div className='flex flex-wrap justify-center gap-2'>
          <Badge variant='primary' dot>
            FY {year}
          </Badge>
          {data.preliminary && <Badge variant='warning'>Preliminary</Badge>}
          <Badge variant='slate'>BLGF Data</Badge>
        </div>
      </PageHero>

      {/* Year picker */}
      <div className='mb-kapwa-lg flex flex-wrap items-center gap-3'>
        <label
          htmlFor='income-year'
          className='text-kapwa-text-support flex items-center gap-2 text-sm font-semibold'
        >
          <CalendarRange aria-hidden='true' className='h-4 w-4' />
          Fiscal year
        </label>
        <select
          id='income-year'
          value={year}
          onChange={e => setYear(Number(e.target.value))}
          className='border-kapwa-border-weak bg-kapwa-bg-surface text-kapwa-text-strong focus:border-kapwa-border-brand focus:ring-kapwa-border-brand h-10 rounded-lg px-3 text-sm font-semibold'
        >
          {[...years].reverse().map(y => (
            <option key={y.period} value={yearOf(y)}>
              {yearOf(y)}
              {y.preliminary ? ' (preliminary)' : ''}
            </option>
          ))}
        </select>
        {data.preliminary && (
          <p className='text-kapwa-text-support text-xs'>
            BLGF marks FY {year} preliminary; its figures may still change.
          </p>
        )}
      </div>

      {/* KPI Cards - using StatGrid with StatCard */}
      <div className='mb-kapwa-lg'>
        <StatGrid
          columns={3}
          stats={[
            {
              label: 'Total Income',
              value: millions(ari),
              subtext:
                change === null
                  ? `Annual regular income, FY ${year}`
                  : `Annual regular income, change from FY ${year - 1}`,
              trend:
                change === null
                  ? undefined
                  : { value: Math.abs(change), positive: change >= 0 },
              variant: 'primary',
            },
            {
              label: 'Local Sufficiency',
              value: rate(
                data.summary_indicators.dependency_rates.lsr_dependency
              ),
              subtext: 'Share raised by the city itself',
              variant: 'secondary',
            },
            {
              label: `${allotmentShort} Dependency`,
              value: rate(
                data.summary_indicators.dependency_rates.nta_dependency
              ),
              subtext: `Share from the ${allotment.toLowerCase()}`,
              variant: 'slate',
              icon: Wallet,
            },
          ]}
        />
      </div>

      {/* Every year BLGF has published */}
      <div className='mb-kapwa-lg'>
        <DetailSection
          title={`Income Over Time, FY ${yearOf(years[0])} to ${yearOf(years[years.length - 1])}`}
          icon={TrendingUp}
        >
          <ResponsiveChart height={340}>
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              onClick={state => {
                const picked = chartData[Number(state?.activeTooltipIndex)];
                if (picked) setYear(picked.year);
              }}
              className='cursor-pointer'
            >
              <CartesianGrid
                vertical={false}
                stroke={CHART_THEME.grid}
                strokeDasharray='3 3'
              />
              <XAxis dataKey='label' {...standardAxisProps} />
              <YAxis
                {...standardAxisProps}
                width={56}
                tickFormatter={(v: number) => `₱${+(v / 1000).toFixed(1)} B`}
              />
              <Tooltip
                content={<IncomeTooltip />}
                cursor={{ fill: 'var(--color-kapwa-bg-hover)' }}
              />
              <Legend
                verticalAlign='top'
                iconType='circle'
                wrapperStyle={{ paddingBottom: 16, fontSize: 11 }}
              />
              {SERIES.map(s => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.name}
                  stackId='income'
                  fill={s.color}
                  fillOpacity={1}
                  isAnimationActive={false}
                  shape={(props: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                    payload: ChartPoint;
                  }) => (
                    <rect
                      x={props.x}
                      y={props.y}
                      width={props.width}
                      height={Math.max(0, props.height)}
                      fill={s.color}
                      fillOpacity={props.payload.year === year ? 1 : 0.45}
                    />
                  )}
                />
              ))}
            </BarChart>
          </ResponsiveChart>
          <p className='text-kapwa-text-disabled mt-3 text-xs'>
            Select a year to see its breakdown below; FY {year} is highlighted.
            Nominal pesos, not adjusted for inflation. The internal revenue
            allotment (IRA) became the national tax allotment (NTA) after the
            Supreme Court&rsquo;s Mandanas ruling.
            {chartData.some(d => d.preliminary) && ' * Preliminary.'}
          </p>
        </DetailSection>
      </div>

      {/* Chart wrapped in DetailSection */}
      <div className='mb-kapwa-lg'>
        <DetailSection
          title={`Revenue Composition, FY ${year}`}
          icon={Landmark}
        >
          <div className='flex justify-center'>
            <FinancialPieChart
              title='Overview'
              icon={Landmark}
              data={drillDownIncomeData}
              valuesInMillions
              total={data.summary_indicators.annual_regular_income}
              colors={[
                COLORS.national,
                COLORS.local,
                COLORS.special,
                COLORS.other,
              ]}
            />
          </div>
        </DetailSection>
      </div>

      {/* Full Financial Itemization: every line, so each group adds up */}
      <DetailSection
        title={`Full Financial Itemization, FY ${year}`}
        icon={Coins}
      >
        <div className='grid grid-cols-1 gap-8 md:grid-cols-3'>
          {itemGroups.map(group => (
            <div key={group.title} className='space-y-4'>
              <h4
                className={`${group.accent} border-b pb-2 text-[10px] font-black tracking-widest uppercase`}
              >
                {group.title}
              </h4>
              <dl className='text-kapwa-text-support space-y-2 text-sm font-bold'>
                {group.items.map(item => (
                  <div
                    key={item.name}
                    className='bg-kapwa-bg-surface-raised flex justify-between gap-3 rounded-lg p-2'
                  >
                    <dt>{item.name}</dt>
                    <dd className='text-right whitespace-nowrap'>
                      {millions(item.value)}
                    </dd>
                  </div>
                ))}
                <div className='text-kapwa-text-strong flex justify-between gap-3 border-t px-2 pt-2'>
                  <dt>Total</dt>
                  <dd className='text-right whitespace-nowrap'>
                    {millions(group.total)}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
        <p className='text-kapwa-text-disabled mt-6 text-xs'>
          The three totals add up to the annual regular income of{' '}
          {millions(ari)}. Real property tax counts the general fund only; the
          special education fund is not part of regular income.
        </p>
      </DetailSection>

      {/* Footer */}
      <footer className='border-kapwa-border-weak space-y-4 border-t pt-10 text-center'>
        <div className='bg-kapwa-bg-success-weak text-kapwa-text-success mx-auto flex h-6 w-6 items-center justify-center rounded-full'>
          <svg
            className='h-4 w-4'
            fill='none'
            viewBox='0 0 24 24'
            stroke='currentColor'
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2}
              d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z'
            />
          </svg>
        </div>
        <div className='space-y-1'>
          <p className='text-kapwa-text-strong text-[10px] font-bold tracking-widest uppercase'>
            Annual Regular Income, as reported by the city to BLGF
          </p>
          <p className='text-kapwa-text-disabled text-[10px] font-bold tracking-widest uppercase'>
            Source:{' '}
            <a
              href='https://blgf.gov.ph/lgu-fiscal-data/'
              target='_blank'
              rel='noreferrer'
              className='hover:text-kapwa-text-brand underline'
            >
              Bureau of Local Government Finance (BLGF)
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
