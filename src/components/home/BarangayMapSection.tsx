import { FocusEvent, useEffect, useMemo, useState } from 'react';

import { Link, useNavigate } from 'react-router-dom';

import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PauseIcon,
  PlayIcon,
} from 'lucide-react';

import { Badge } from '@/components/ui/Badge';

import {
  MAP_HEIGHT,
  MAP_WIDTH,
  barangayShapes,
  boundaryMeta,
} from '@/lib/barangayMap';
import {
  censusYear,
  cityPopulation,
  ordinal,
  pctLabel,
  placecheck,
} from '@/lib/placecheck';
import { cn } from '@/lib/utils';

/** How long each barangay stays highlighted on the tour. */
export const TOUR_INTERVAL_MS = 15_000;

const barangayPath = (slug: string) => `/government/barangays/${slug}`;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const controlClass =
  'border-kapwa-border-weak text-kapwa-text-support hover:bg-kapwa-bg-hover hover:text-kapwa-text-strong focus-visible:ring-kapwa-border-focus inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:outline-none';

export default function BarangayMapSection() {
  const navigate = useNavigate();
  const count = barangayShapes.length;

  const [index, setIndex] = useState(0);
  // Visitors who asked for less motion start paused; they can still press play.
  const [paused, setPaused] = useState(prefersReducedMotion);
  // Hovering or focusing the section holds the tour on the current barangay.
  const [holding, setHolding] = useState(false);
  // Announce only changes made with the previous and next buttons.
  const [announce, setAnnounce] = useState(false);

  const rotating = !paused && !holding && count > 1;

  useEffect(() => {
    if (!rotating) return;
    const id = window.setInterval(() => {
      setAnnounce(false);
      setIndex(i => (i + 1) % count);
    }, TOUR_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [rotating, count]);

  const select = (i: number, announceIt = false) => {
    setAnnounce(announceIt);
    setIndex(((i % count) + count) % count);
  };

  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setHolding(false);
    }
  };

  const districts = useMemo(() => {
    const groups = new Map<string, number[]>();
    barangayShapes.forEach((b, i) => {
      const key = b.district ?? 'Barangays';
      groups.set(key, [...(groups.get(key) ?? []), i]);
    });
    return [...groups.entries()];
  }, []);

  if (count === 0) return null;
  const active = barangayShapes[index];
  const { stats } = active;

  return (
    <section
      className='container mx-auto px-4'
      aria-labelledby='barangay-map-title'
      onMouseEnter={() => setHolding(true)}
      onMouseLeave={() => setHolding(false)}
      onFocus={() => setHolding(true)}
      onBlur={onBlur}
    >
      <div className='mb-8 text-center'>
        <h2
          id='barangay-map-title'
          className='text-kapwa-text-strong kapwa-heading-lg mb-4 font-bold'
        >
          Explore our {count} barangays
        </h2>
        <p className='text-kapwa-text-support mx-auto max-w-2xl'>
          Every neighborhood in Parañaque, from the bayside to BF Homes. Select
          a barangay on the map or in the list to see its officials, contacts
          and population.
        </p>
      </div>

      <div className='grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'>
        {/* Map */}
        <figure className='border-kapwa-border-weak bg-kapwa-bg-surface-raised relative rounded-2xl border p-3 sm:p-4'>
          <svg
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            className='mx-auto block h-auto max-h-[32rem] w-full'
            role='img'
            aria-label={`Map of Parañaque's ${count} barangays, with ${active.name} highlighted. Use the list to open a barangay's page.`}
          >
            {barangayShapes.map((b, i) => (
              <path
                key={b.psgc}
                d={b.path}
                onMouseEnter={() => select(i)}
                onClick={() => navigate(barangayPath(b.slug))}
                className={cn(
                  'cursor-pointer stroke-white transition-[fill] duration-300',
                  i === index
                    ? 'fill-kapwa-brand-600'
                    : 'fill-kapwa-brand-100 hover:fill-kapwa-brand-300'
                )}
                strokeWidth={2.5}
                strokeLinejoin='round'
              >
                <title>{b.name}</title>
              </path>
            ))}
            {/* Outline the highlighted barangay above its neighbours' edges */}
            <path
              d={active.path}
              className='stroke-kapwa-brand-800 pointer-events-none fill-none'
              strokeWidth={3}
              strokeLinejoin='round'
            />
            <g className='pointer-events-none'>
              <circle
                cx={active.marker[0]}
                cy={active.marker[1]}
                r={22}
                className='fill-kapwa-orange-600/40 origin-center animate-ping [transform-box:fill-box]'
              />
              <circle
                cx={active.marker[0]}
                cy={active.marker[1]}
                r={12}
                className='fill-kapwa-orange-600 stroke-white'
                strokeWidth={3}
              />
            </g>
          </svg>
          <figcaption className='text-kapwa-text-disabled mt-3 text-xs leading-relaxed'>
            Boundaries: {boundaryMeta.boundaries} ({boundaryMeta.license}),
            prepared by{' '}
            <a
              href={boundaryMeta.sourceUrl}
              target='_blank'
              rel='noreferrer'
              className='text-kapwa-text-link underline-offset-2 hover:underline'
            >
              philippines-json-maps
              <span className='sr-only'> (opens in a new tab)</span>
            </a>
            . Population: PSA {censusYear} Census, via{' '}
            <a
              href={placecheck.city.placecheckUrl}
              target='_blank'
              rel='noreferrer'
              className='text-kapwa-text-link underline-offset-2 hover:underline'
            >
              PlaceCheck
              <span className='sr-only'> (opens in a new tab)</span>
            </a>
            .
          </figcaption>
        </figure>

        <div className='flex flex-col gap-6'>
          {/* Featured barangay */}
          <div className='border-kapwa-border-weak bg-kapwa-bg-surface overflow-hidden rounded-2xl border'>
            <div
              className='bg-kapwa-bg-brand-weak h-1 w-full'
              aria-hidden='true'
            >
              {rotating && (
                <div
                  key={index}
                  className='bg-kapwa-brand-600 h-full origin-left'
                  style={{
                    animation: `tourProgress ${TOUR_INTERVAL_MS}ms linear forwards`,
                  }}
                />
              )}
            </div>
            <div className='p-5 sm:p-6'>
              <div aria-live={announce ? 'polite' : 'off'} aria-atomic='true'>
                <div className='mb-1 flex flex-wrap items-center gap-2'>
                  <p className='text-kapwa-text-disabled text-xs font-semibold tracking-wider uppercase'>
                    Barangay {index + 1} of {count}
                  </p>
                  {active.district && (
                    <Badge variant='slate'>{active.district}</Badge>
                  )}
                </div>
                <h3 className='text-kapwa-text-strong text-2xl font-bold'>
                  {active.name}
                </h3>

                <dl className='mt-4 grid grid-cols-2 gap-x-4 gap-y-3'>
                  <div>
                    <dt className='text-kapwa-text-support text-xs'>
                      Residents ({censusYear})
                    </dt>
                    <dd className='text-kapwa-text-strong text-lg font-semibold'>
                      {stats.population.total.toLocaleString('en-PH')}
                    </dd>
                  </div>
                  <div>
                    <dt className='text-kapwa-text-support text-xs'>
                      Share of city
                    </dt>
                    <dd className='text-kapwa-text-strong text-lg font-semibold'>
                      {pctLabel(stats.population.total, cityPopulation.total)}
                    </dd>
                  </div>
                  <div>
                    <dt className='text-kapwa-text-support text-xs'>
                      Population rank
                    </dt>
                    <dd className='text-kapwa-text-strong text-lg font-semibold'>
                      {ordinal(stats.rankInCity)} of {count}
                    </dd>
                  </div>
                  <div>
                    <dt className='text-kapwa-text-support text-xs'>
                      Median age
                    </dt>
                    <dd className='text-kapwa-text-strong text-lg font-semibold'>
                      {stats.population.medianAge.toFixed(1)} years
                    </dd>
                  </div>
                </dl>
              </div>

              <div className='mt-5 flex flex-wrap items-center justify-between gap-3'>
                <Link
                  to={barangayPath(active.slug)}
                  className='bg-kapwa-bg-brand-default text-kapwa-text-inverse hover:bg-kapwa-bg-brand-hover focus-visible:ring-kapwa-border-focus inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none'
                >
                  Visit {active.name}
                  <ArrowRightIcon aria-hidden='true' className='h-4 w-4' />
                </Link>
                <div className='flex items-center gap-2'>
                  <button
                    type='button'
                    className={controlClass}
                    onClick={() => select(index - 1, true)}
                    aria-label='Previous barangay'
                  >
                    <ChevronLeftIcon aria-hidden='true' className='h-4 w-4' />
                  </button>
                  <button
                    type='button'
                    className={controlClass}
                    onClick={() => setPaused(p => !p)}
                    aria-label={
                      paused ? 'Play barangay tour' : 'Pause barangay tour'
                    }
                  >
                    {paused ? (
                      <PlayIcon aria-hidden='true' className='h-4 w-4' />
                    ) : (
                      <PauseIcon aria-hidden='true' className='h-4 w-4' />
                    )}
                  </button>
                  <button
                    type='button'
                    className={controlClass}
                    onClick={() => select(index + 1, true)}
                    aria-label='Next barangay'
                  >
                    <ChevronRightIcon aria-hidden='true' className='h-4 w-4' />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Every barangay, by district: the keyboard and screen-reader route */}
          <nav aria-label='Barangays' className='space-y-4'>
            {districts.map(([district, indices]) => (
              <div key={district}>
                <h3 className='text-kapwa-text-disabled mb-2 text-xs font-semibold tracking-wider uppercase'>
                  {district}
                </h3>
                <ul className='grid grid-cols-2 gap-1.5'>
                  {indices.map(i => {
                    const b = barangayShapes[i];
                    return (
                      <li key={b.psgc}>
                        <Link
                          to={barangayPath(b.slug)}
                          onMouseEnter={() => select(i)}
                          onFocus={() => select(i)}
                          className={cn(
                            'focus-visible:ring-kapwa-border-focus block truncate rounded-md px-2.5 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none',
                            i === index
                              ? 'bg-kapwa-bg-brand-weak text-kapwa-text-brand font-semibold'
                              : 'text-kapwa-text-support hover:bg-kapwa-bg-hover'
                          )}
                        >
                          {b.name}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
