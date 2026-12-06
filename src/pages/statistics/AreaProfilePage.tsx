import type { ReactNode } from 'react';

import { CHART_THEME, standardAxisProps } from '@/constants/charts';
import {
  Building2,
  ExternalLink,
  HeartPulse,
  Home,
  Mail,
  School,
  Scale,
  ShieldAlert,
  Wind,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { ResponsiveChart } from '@/components/data-display/ChartContainer';
import { DetailSection, PageHero } from '@/components/layout/PageLayouts';
import { PlaceCheckSource } from '@/components/statistics/PlaceCheckSource';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';

import { formatPeso } from '@/lib/format';
import { cityStats } from '@/lib/placecheck';

const FACILITY_ROWS = [
  { key: 'schools', label: 'Schools' },
  { key: 'hospitals', label: 'Hospitals' },
  { key: 'healthFacilities', label: 'Health facilities' },
] as const;

const AIR_LEVELS = [
  { key: 'good', label: 'Good', color: 'bg-kapwa-green-500' },
  { key: 'fair', label: 'Fair', color: 'bg-kapwa-blue-300' },
  { key: 'moderate', label: 'Moderate', color: 'bg-kapwa-yellow-400' },
  { key: 'poor', label: 'Poor', color: 'bg-kapwa-orange-600' },
  { key: 'veryPoor', label: 'Very poor', color: 'bg-kapwa-red-700' },
] as const;

function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00+08:00`).toLocaleDateString('en-PH', {
    month: 'short',
    year: '2-digit',
  });
}

function formatIndicator(value: number, unit: string): string {
  return unit === 'percent' ? `${value}%` : value.toLocaleString();
}

/** Shares of hours, all to one decimal so they read alike and add up. */
const pct1 = (value: number) => `${value.toFixed(1)}%`;

function Note({ children }: { children: ReactNode }) {
  return (
    <p className='text-kapwa-text-disabled mt-4 text-xs leading-relaxed'>
      {children}
    </p>
  );
}

export default function AreaProfilePage() {
  const { facilities, poverty, airQuality, housing, crime, zipCodes } =
    cityStats;
  // Hazard maps and boundaries are not shown on this page.
  const shownSources = cityStats.sources.filter(
    s => !/hazard|boundaries/i.test(s.name)
  );
  const district = facilities.compare[0];
  const philippines = facilities.compare[facilities.compare.length - 1];

  const pm25 = Object.entries(airQuality.monthlyPm25UgM3).map(
    ([month, value]) => ({ month, label: monthLabel(month), value })
  );

  return (
    <>
      <PageHero
        title='Area Profile'
        description='Schools, health care, poverty, air quality, housing prices and safety in Parañaque, compared with Metro Manila and the whole country.'
      >
        <div className='flex flex-wrap justify-center gap-2'>
          <Badge variant='primary' dot>
            Open data
          </Badge>
          <Badge variant='slate'>{cityStats.place.name}</Badge>
        </div>
      </PageHero>

      <div className='mb-kapwa-lg grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <StatCard
          label={`Poverty incidence (${poverty.year})`}
          value={`${poverty.incidencePct}%`}
          subtext={`Less poor than ${poverty.lessPoorThanSharePct}% of ${poverty.comparedWith.toLocaleString()} cities and towns`}
          icon={Scale}
        />
        <StatCard
          label='Schools'
          value={facilities.here.schools}
          subtext={`${facilities.here.per10k.schools} per 10,000 residents`}
          icon={School}
        />
        <StatCard
          label='Hospitals'
          value={facilities.here.hospitals}
          subtext={`${facilities.here.healthFacilities} health facilities in all`}
          icon={HeartPulse}
        />
        <StatCard
          label='Air quality'
          value={pct1(
            airQuality.pctOfHoursByLevel.good +
              airQuality.pctOfHoursByLevel.fair
          )}
          subtext='Of hours rated good or fair, past 12 months'
          icon={Wind}
        />
      </div>

      <div className='space-y-6'>
        <DetailSection title='Schools and health care' icon={Building2}>
          <div className='-mx-6 overflow-x-auto'>
            <table className='w-full min-w-[560px] text-sm'>
              <caption className='sr-only'>
                Facilities in Parañaque compared with its district and the
                Philippines, as counts and per 10,000 residents
              </caption>
              <thead>
                <tr className='text-kapwa-text-disabled border-kapwa-border-weak border-b text-left text-[10px] font-bold tracking-widest uppercase'>
                  <th scope='col' className='px-6 py-2'>
                    Facility
                  </th>
                  <th scope='col' className='px-3 py-2 text-right'>
                    Parañaque
                  </th>
                  <th scope='col' className='px-3 py-2 text-right'>
                    {district.name.replace(' (Not a Province)', '')}
                  </th>
                  <th scope='col' className='px-6 py-2 text-right'>
                    Philippines
                  </th>
                </tr>
              </thead>
              <tbody>
                {FACILITY_ROWS.map(row => (
                  <tr
                    key={row.key}
                    className='border-kapwa-border-weak border-b last:border-0'
                  >
                    <th
                      scope='row'
                      className='text-kapwa-text-strong px-6 py-2.5 text-left font-semibold'
                    >
                      {row.label}
                    </th>
                    {[facilities.here, district, philippines].map((area, i) => (
                      <td
                        key={i}
                        className='px-3 py-2.5 text-right tabular-nums last:pr-6'
                      >
                        <span className='text-kapwa-text-strong font-semibold'>
                          {area[row.key].toLocaleString()}
                        </span>
                        <span className='text-kapwa-text-disabled block text-xs'>
                          {area.per10k[row.key]} per 10k
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Note>
            {facilities.note} Health facilities include hospitals, rural health
            units and barangay health stations.
          </Note>
        </DetailSection>

        <DetailSection title='Air quality (PM2.5, monthly average)' icon={Wind}>
          <ResponsiveChart height={280}>
            <BarChart
              data={pm25}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                vertical={false}
                stroke={CHART_THEME.grid}
                strokeDasharray='3 3'
              />
              <XAxis dataKey='label' {...standardAxisProps} dy={10} />
              <YAxis {...standardAxisProps} unit=' µg' width={50} />
              <Tooltip
                cursor={{ fill: 'var(--color-kapwa-gray-100)' }}
                formatter={value => [`${value} µg/m³`, 'PM2.5']}
              />
              <ReferenceLine
                y={airQuality.pm25AnnualGuidelineUgM3.who}
                stroke='var(--color-kapwa-orange-600)'
                strokeDasharray='4 4'
              />
              <Bar
                dataKey='value'
                name='PM2.5'
                fill='var(--color-kapwa-blue-600)'
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveChart>

          <p className='text-kapwa-text-support mt-3 flex items-center gap-2 text-xs'>
            <span
              aria-hidden='true'
              className='border-kapwa-orange-600 w-5 border-t-2 border-dashed'
            />
            WHO annual guideline ({airQuality.pm25AnnualGuidelineUgM3.who}{' '}
            µg/m³)
          </p>

          <div className='mt-6 space-y-2'>
            <p className='text-kapwa-text-support text-xs font-semibold'>
              Share of hours by air quality level
            </p>
            <div
              className='flex h-3 w-full overflow-hidden rounded-full'
              role='img'
              aria-label={AIR_LEVELS.map(
                l => `${l.label} ${pct1(airQuality.pctOfHoursByLevel[l.key])}`
              ).join(', ')}
            >
              {AIR_LEVELS.map(l => (
                <div
                  key={l.key}
                  className={l.color}
                  style={{
                    width: `${airQuality.pctOfHoursByLevel[l.key]}%`,
                  }}
                />
              ))}
            </div>
            <ul className='flex flex-wrap gap-x-4 gap-y-1'>
              {AIR_LEVELS.map(l => (
                <li
                  key={l.key}
                  className='text-kapwa-text-support flex items-center gap-1.5 text-xs'
                >
                  <span
                    aria-hidden='true'
                    className={`${l.color} h-2.5 w-2.5 rounded-full`}
                  />
                  {l.label} {pct1(airQuality.pctOfHoursByLevel[l.key])}
                </li>
              ))}
            </ul>
          </div>

          <Note>
            Average PM2.5 over the year: {airQuality.meanUgM3.pm2_5} µg/m³. The
            annual guideline is {airQuality.pm25AnnualGuidelineUgM3.who} µg/m³
            from the WHO and {airQuality.pm25AnnualGuidelineUgM3.denr} µg/m³
            from the DENR. {airQuality.note}
          </Note>
        </DetailSection>

        <DetailSection
          title={`Housing prices (${housing.quarter})`}
          icon={Home}
        >
          <dl className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
            {(['all', 'condo', 'house'] as const).map(type => (
              <div key={type}>
                <dt className='text-kapwa-text-disabled text-xs'>
                  Median price, {type === 'all' ? 'all homes' : `${type}s`}
                </dt>
                <dd className='text-kapwa-text-strong text-xl font-black'>
                  {formatPeso(housing.bspArea.medianPricePhp[type]).replace(
                    /\.00$/,
                    ''
                  )}
                </dd>
                <dd className='text-kapwa-text-support text-xs'>
                  Philippines:{' '}
                  {formatPeso(housing.philippines.medianPricePhp[type]).replace(
                    /\.00$/,
                    ''
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <Note>
            Figures are for {housing.bspArea.name} ({housing.bspArea.covers}),
            up {housing.bspArea.yoyPct}% from a year earlier. {housing.note}{' '}
            {housing.basis}
          </Note>
        </DetailSection>

        <DetailSection title='Safety (Metro Manila, 2024)' icon={ShieldAlert}>
          <ul className='divide-kapwa-border-weak divide-y'>
            {crime.indicators.map(ind => (
              <li key={ind.id} className='py-3 first:pt-0 last:pb-0'>
                <div className='flex flex-wrap items-baseline justify-between gap-2'>
                  <span className='text-kapwa-text-strong text-sm font-semibold'>
                    {ind.label}
                  </span>
                  <span className='text-sm tabular-nums'>
                    <span className='text-kapwa-text-strong font-bold'>
                      {formatIndicator(ind.value, ind.unit)}
                    </span>
                    <span className='text-kapwa-text-disabled'>
                      {' '}
                      · Philippines {formatIndicator(ind.philippines, ind.unit)}
                    </span>
                  </span>
                </div>
                <p className='text-kapwa-text-disabled mt-1 text-xs'>
                  {ind.caveat}
                </p>
              </li>
            ))}
          </ul>
          <Note>
            {crime.note}{' '}
            <a
              href={crime.crimewatchUrl}
              target='_blank'
              rel='noreferrer'
              className='text-kapwa-text-link inline-flex items-center gap-0.5 hover:underline'
            >
              More on CrimeWatch
              <ExternalLink aria-hidden='true' className='h-3 w-3' />
              <span className='sr-only'>(opens in a new tab)</span>
            </a>
          </Note>
        </DetailSection>

        <DetailSection title='ZIP codes' icon={Mail}>
          <ul className='grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'>
            {zipCodes.map(z => (
              <li key={z.zip} className='flex gap-3 text-sm'>
                <span className='text-kapwa-text-strong font-bold tabular-nums'>
                  {z.zip}
                </span>
                <span className='text-kapwa-text-support'>
                  {'postOfficeArea' in z ? z.postOfficeArea : 'Parañaque'}
                </span>
              </li>
            ))}
          </ul>
        </DetailSection>

        <DetailSection
          title='Where these figures come from'
          icon={ExternalLink}
        >
          <ul className='space-y-1.5 text-xs'>
            {shownSources.map(s => (
              <li key={s.url}>
                <a
                  href={s.url}
                  target='_blank'
                  rel='noreferrer'
                  className='text-kapwa-text-link hover:underline'
                >
                  {s.name}
                </a>
              </li>
            ))}
          </ul>
          <PlaceCheckSource
            className='mt-4'
            primarySource='the publishers listed above'
            showLicense={false}
          />
        </DetailSection>
      </div>
    </>
  );
}
