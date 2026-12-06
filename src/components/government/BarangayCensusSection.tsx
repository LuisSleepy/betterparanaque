import { BarChart3Icon } from 'lucide-react';

import { PlaceCheckSource } from '@/components/statistics/PlaceCheckSource';
import { StatCard } from '@/components/ui/StatCard';

import {
  BarangayStats,
  censusYear,
  cityPopulation,
  ordinal,
  pct,
  pctLabel,
  PopulationFigures,
} from '@/lib/placecheck';

const AGE_GROUPS = [
  { key: 'age0to14', label: 'Children (0–14)', color: 'bg-kapwa-blue-300' },
  {
    key: 'age15to64',
    label: 'Working age (15–64)',
    color: 'bg-kapwa-blue-600',
  },
  { key: 'age65plus', label: 'Seniors (65+)', color: 'bg-kapwa-orange-600' },
] as const;

function AgeBar({
  label,
  figures,
}: {
  label: string;
  figures: PopulationFigures;
}) {
  return (
    <div className='space-y-1.5'>
      <p className='text-kapwa-text-support text-xs font-semibold'>{label}</p>
      <div
        className='flex h-3 w-full overflow-hidden rounded-full'
        role='img'
        aria-label={`${label}: ${AGE_GROUPS.map(
          g => `${g.label} ${pctLabel(figures[g.key], figures.total)}`
        ).join(', ')}`}
      >
        {AGE_GROUPS.map(g => (
          <div
            key={g.key}
            className={g.color}
            style={{ width: `${pct(figures[g.key], figures.total)}%` }}
          />
        ))}
      </div>
    </div>
  );
}

export function BarangayCensusSection({
  stats,
  barangayName,
}: {
  stats: BarangayStats;
  barangayName: string;
}) {
  const { population: p } = stats;

  return (
    <section aria-labelledby='census-heading' className='space-y-4'>
      <div className='border-kapwa-border-weak flex items-center gap-2 border-b pb-3'>
        <BarChart3Icon
          aria-hidden='true'
          className='text-kapwa-text-disabled h-4 w-4'
        />
        <h2
          id='census-heading'
          className='kapwa-heading-md text-kapwa-text-strong'
        >
          Population ({censusYear} Census)
        </h2>
      </div>

      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          label='Residents'
          value={p.total}
          subtext={`${ordinal(stats.rankInCity)} largest of ${cityPopulation.barangays} barangays`}
          hover={false}
        />
        <StatCard
          label='Share of city'
          value={pctLabel(p.total, cityPopulation.total)}
          subtext={`of ${cityPopulation.total.toLocaleString()} residents`}
          hover={false}
        />
        <StatCard
          label='Median age'
          value={p.medianAge.toFixed(1)}
          subtext={`City: ${cityPopulation.medianAge}`}
          hover={false}
        />
        <StatCard
          label='Seniors (65+)'
          value={pctLabel(p.age65plus, p.total)}
          subtext={`${p.age65plus.toLocaleString()} residents · City: ${pctLabel(
            cityPopulation.age65plus,
            cityPopulation.total
          )}`}
          hover={false}
        />
      </div>

      <div className='bg-kapwa-bg-surface border-kapwa-border-weak space-y-4 rounded-xl border p-5'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <h3 className='text-kapwa-text-strong text-sm font-bold'>
            Age structure
          </h3>
          <ul className='flex flex-wrap gap-3'>
            {AGE_GROUPS.map(g => (
              <li
                key={g.key}
                className='text-kapwa-text-support flex items-center gap-1.5 text-xs'
              >
                <span
                  aria-hidden='true'
                  className={`${g.color} h-2.5 w-2.5 rounded-full`}
                />
                {g.label}
              </li>
            ))}
          </ul>
        </div>
        <AgeBar label={barangayName} figures={p} />
        <AgeBar label='Parañaque City' figures={cityPopulation} />

        <dl className='border-kapwa-border-weak grid grid-cols-2 gap-3 border-t pt-4 text-sm md:grid-cols-3 xl:grid-cols-5'>
          {AGE_GROUPS.map(g => (
            <div key={g.key}>
              <dt className='text-kapwa-text-disabled text-xs'>{g.label}</dt>
              <dd className='text-kapwa-text-strong font-semibold'>
                {p[g.key].toLocaleString()}{' '}
                <span className='text-kapwa-text-disabled font-normal'>
                  ({pctLabel(p[g.key], p.total)})
                </span>
              </dd>
            </div>
          ))}
          <div>
            <dt className='text-kapwa-text-disabled text-xs'>Male</dt>
            <dd className='text-kapwa-text-strong font-semibold'>
              {p.male.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className='text-kapwa-text-disabled text-xs'>Female</dt>
            <dd className='text-kapwa-text-strong font-semibold'>
              {p.female.toLocaleString()}
            </dd>
          </div>
        </dl>
      </div>

      <PlaceCheckSource />
    </section>
  );
}
