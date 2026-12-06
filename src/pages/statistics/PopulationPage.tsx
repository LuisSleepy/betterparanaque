import { useMemo } from 'react';
import { Link } from 'react-router-dom';

import { CHART_THEME, standardAxisProps } from '@/constants/charts';
import { BarChart3, MapPin, TrendingUp, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';

import {
  ChartTooltip,
  ResponsiveChart,
} from '@/components/data-display/ChartContainer';
import { DetailSection, PageHero } from '@/components/layout/PageLayouts';
import { PlaceCheckSource } from '@/components/statistics/PlaceCheckSource';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';

import {
  barangayStats,
  censusYear,
  cityPopulation,
  cityStats,
  pctLabel,
} from '@/lib/placecheck';

const AGE_GROUPS = [
  { key: 'age0to14', label: 'Children (0–14)' },
  { key: 'age15to64', label: 'Working age (15–64)' },
  { key: 'age65plus', label: 'Seniors (65+)' },
] as const;

export default function PopulationPage() {
  const { growth } = cityStats.people;

  const history = [
    { year: 2015, population: growth.pop2015 },
    { year: 2020, population: growth.pop2020 },
    { year: 2024, population: growth.pop2024 },
  ];

  const ranked = useMemo(
    () => [...barangayStats].sort((a, b) => a.rankInCity - b.rankInCity),
    []
  );
  const largest = ranked[0]?.population.total ?? 1;

  return (
    <>
      <PageHero
        title='Population Profile'
        description='How many people live in Parañaque and its barangays, and how old they are.'
      >
        <div className='flex flex-wrap justify-center gap-2'>
          <Badge variant='primary' dot>
            Census {censusYear}
          </Badge>
          <Badge variant='slate'>{cityPopulation.barangays} Barangays</Badge>
        </div>
      </PageHero>

      <div className='mb-kapwa-lg grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <StatCard
          label='Population (2024)'
          value={growth.pop2024}
          subtext={`${censusYear}: ${growth.pop2020.toLocaleString()}`}
          variant='primary'
        />
        <StatCard
          label='Annual growth'
          value={`${growth.growth2020to2024Pct}%`}
          subtext='Per year, 2020 to 2024'
          variant='secondary'
          icon={TrendingUp}
        />
        <StatCard
          label='Median age'
          value={cityPopulation.medianAge}
          subtext={`Half of residents are younger (${censusYear})`}
          variant='slate'
        />
        <StatCard
          label='Barangays'
          value={cityPopulation.barangays}
          subtext={`Largest: ${ranked[0]?.name}`}
          variant='slate'
          icon={Users}
        />
      </div>

      <div className='space-y-6'>
        <DetailSection title='City population' icon={TrendingUp}>
          <ResponsiveChart height={300}>
            <BarChart
              data={history}
              margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                vertical={false}
                stroke={CHART_THEME.grid}
                strokeDasharray='3 3'
              />
              <XAxis dataKey='year' {...standardAxisProps} dy={10} />
              <YAxis
                {...standardAxisProps}
                tickFormatter={val => `${Math.round(val / 1000)}k`}
              />
              <Tooltip
                cursor={{ fill: 'var(--color-kapwa-gray-100)' }}
                content={<ChartTooltip formatter={v => v.toLocaleString()} />}
              />
              <Bar
                dataKey='population'
                name='Residents'
                fill='var(--color-kapwa-blue-600)'
                radius={[6, 6, 0, 0]}
                maxBarSize={80}
              />
            </BarChart>
          </ResponsiveChart>
        </DetailSection>

        <DetailSection title={`Age structure (${censusYear})`} icon={Users}>
          <dl className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
            {AGE_GROUPS.map(g => (
              <div key={g.key}>
                <dt className='text-kapwa-text-disabled text-xs'>{g.label}</dt>
                <dd className='text-kapwa-text-strong text-2xl font-black'>
                  {pctLabel(cityPopulation[g.key], cityPopulation.total)}
                </dd>
                <dd className='text-kapwa-text-support text-xs'>
                  {cityPopulation[g.key].toLocaleString()} residents
                </dd>
              </div>
            ))}
          </dl>
          <p className='text-kapwa-text-support mt-4 text-xs'>
            {cityPopulation.female.toLocaleString()} female and{' '}
            {cityPopulation.male.toLocaleString()} male residents.
          </p>
        </DetailSection>

        <DetailSection
          title={`Barangays by population (${censusYear})`}
          icon={BarChart3}
        >
          <div className='-mx-6 overflow-x-auto'>
            <table className='w-full min-w-[640px] text-sm'>
              <caption className='sr-only'>
                Population of each barangay in the {censusYear} census, largest
                first
              </caption>
              <thead>
                <tr className='text-kapwa-text-disabled border-kapwa-border-weak border-b text-left text-[10px] font-bold tracking-widest uppercase'>
                  <th scope='col' className='px-6 py-2'>
                    Barangay
                  </th>
                  <th scope='col' className='px-3 py-2 text-right'>
                    Residents
                  </th>
                  <th scope='col' className='w-1/4 px-3 py-2'>
                    <span className='sr-only'>Relative size</span>
                  </th>
                  <th scope='col' className='px-3 py-2 text-right'>
                    Share
                  </th>
                  <th scope='col' className='px-3 py-2 text-right'>
                    Median age
                  </th>
                  <th scope='col' className='px-6 py-2 text-right'>
                    65+
                  </th>
                </tr>
              </thead>
              <tbody>
                {ranked.map(b => (
                  <tr
                    key={b.psgc}
                    className='border-kapwa-border-weak border-b last:border-0'
                  >
                    <th scope='row' className='px-6 py-2.5 text-left'>
                      {b.slug ? (
                        <Link
                          to={`/government/barangays/${b.slug}`}
                          className='text-kapwa-text-link hover:text-kapwa-text-link-hover inline-flex items-center gap-1.5 font-semibold'
                        >
                          <MapPin aria-hidden='true' className='h-3.5 w-3.5' />
                          {b.name}
                        </Link>
                      ) : (
                        <span className='font-semibold'>{b.name}</span>
                      )}
                    </th>
                    <td className='text-kapwa-text-strong px-3 py-2.5 text-right font-semibold tabular-nums'>
                      {b.population.total.toLocaleString()}
                    </td>
                    <td className='px-3 py-2.5' aria-hidden='true'>
                      <div className='bg-kapwa-bg-hover h-2 w-full rounded-full'>
                        <div
                          className='bg-kapwa-blue-600 h-2 rounded-full'
                          style={{
                            width: `${(b.population.total / largest) * 100}%`,
                          }}
                        />
                      </div>
                    </td>
                    <td className='text-kapwa-text-support px-3 py-2.5 text-right tabular-nums'>
                      {pctLabel(b.population.total, cityPopulation.total)}
                    </td>
                    <td className='text-kapwa-text-support px-3 py-2.5 text-right tabular-nums'>
                      {b.population.medianAge.toFixed(1)}
                    </td>
                    <td className='text-kapwa-text-support px-6 py-2.5 text-right tabular-nums'>
                      {pctLabel(b.population.age65plus, b.population.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DetailSection>

        <PlaceCheckSource primarySource='Philippine Statistics Authority (PSA) 2015 and 2020 censuses; 2024 population from PSA figures compiled by CrimeWatch (BetterGov.PH)' />
      </div>
    </>
  );
}
