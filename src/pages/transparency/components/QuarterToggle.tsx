import { Calendar, PieChart } from 'lucide-react';

interface QuarterToggleProps {
  quarters: string[];
  years: string[];
  viewMode: 'year' | 'quarter';
  selectedYear: string;
  selectedQuarter: string;
  /** The quarter whose figures are on screen (the latest one in Annual view). */
  coveredQuarter: string;
  onYearChange: (year: string) => void;
  onViewModeChange: (mode: 'year' | 'quarter') => void;
  onQuarterChange: (quarter: string) => void;
}

const ALL_QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];

// BLGF's quarterly figures are running totals from January, so each button
// names the months it covers, not the calendar quarter.
const QUARTER_SPAN: Record<string, { short: string; long: string }> = {
  Q1: { short: 'Jan–Mar', long: 'January to March' },
  Q2: { short: 'Jan–Jun', long: 'January to June' },
  Q3: { short: 'Jan–Sep', long: 'January to September' },
  Q4: { short: 'Full year', long: 'the full year' },
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Twelve months, filled from January to the end of the quarter on screen. */
const MonthStrip = ({ quarter, year }: { quarter: string; year: string }) => {
  const q = ALL_QUARTERS.indexOf(quarter) + 1;
  if (q === 0) return null;
  const covered = q * 3;
  const caption =
    q === 4
      ? `12 of 12 months: full year ${year}`
      : `${covered} of 12 months: ${QUARTER_SPAN[quarter].long} ${year}`;

  return (
    <div className='w-full space-y-2'>
      <div className='flex gap-0.5' aria-hidden='true'>
        {MONTHS.map((m, i) => {
          const tone =
            i < covered - 3
              ? 'bg-kapwa-brand-200 text-kapwa-brand-800'
              : i < covered
                ? 'bg-kapwa-brand-600 text-kapwa-text-inverse'
                : 'bg-kapwa-bg-hover text-kapwa-text-disabled';
          return (
            <span
              key={m}
              data-covered={i < covered}
              className={`min-w-0 flex-1 rounded py-1 text-center text-[10px] font-medium ${tone}`}
            >
              <span className='sm:hidden'>{m[0]}</span>
              <span className='hidden sm:inline'>{m}</span>
            </span>
          );
        })}
      </div>
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs'>
        <span className='text-kapwa-text-strong font-medium'>{caption}</span>
        {q > 1 && (
          <span
            className='text-kapwa-text-support flex items-center gap-3'
            aria-hidden='true'
          >
            <span className='flex items-center gap-1'>
              <span className='bg-kapwa-brand-200 inline-block h-2.5 w-2.5 rounded-sm' />
              Earlier quarters
            </span>
            <span className='flex items-center gap-1'>
              <span className='bg-kapwa-brand-600 inline-block h-2.5 w-2.5 rounded-sm' />
              Added in Q{q}
            </span>
          </span>
        )}
      </div>
    </div>
  );
};

// --- Reusable Slide Toggle Component ---
const SlideToggle = <T extends string>({
  options,
  selected,
  onChange,
  labels, // Optional map for display labels
}: {
  options: T[];
  selected: T;
  onChange: (val: T) => void;
  labels?: Record<T, string>;
}) => {
  return (
    <div className='bg-kapwa-bg-hover relative inline-flex rounded-lg p-1'>
      {options.map(option => {
        const isActive = selected === option;
        return (
          <button
            key={option}
            onClick={() => onChange(option)}
            className={`relative z-10 rounded-md px-3 py-1 text-xs font-medium transition-all duration-200 ${isActive ? 'text-kapwa-text-strong' : 'hover:text-kapwa-text-support text-kapwa-text-disabled'} `}
          >
            {labels ? labels[option] : option}

            {/* The "Slide" Background Effect */}
            {isActive && (
              <span className='animate-in fade-in zoom-in-95 border-kapwa-border-weak bg-kapwa-bg-surface absolute inset-0 -z-10 rounded-md border shadow-sm duration-200' />
            )}
          </button>
        );
      })}
    </div>
  );
};

export default function QuarterToggle({
  quarters,
  years,
  viewMode,
  selectedYear,
  selectedQuarter,
  coveredQuarter,
  onYearChange,
  onViewModeChange,
  onQuarterChange,
}: QuarterToggleProps) {
  return (
    <div className='flex flex-col items-end gap-3 md:items-center'>
      {/* Top Row: Year and View Mode Toggles */}
      <div className='flex flex-wrap items-center gap-3'>
        {/* Year picker: a dropdown, since BLGF data now spans many years */}
        <label className='flex items-center gap-2'>
          <Calendar
            className='text-kapwa-text-disabled h-4 w-4'
            aria-hidden='true'
          />
          <span className='sr-only'>Year</span>
          <select
            value={selectedYear}
            onChange={e => onYearChange(e.target.value)}
            className='border-kapwa-border-weak bg-kapwa-bg-surface text-kapwa-text-strong focus-visible:ring-kapwa-border-brand rounded-lg border py-1.5 pr-8 pl-3 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none'
          >
            {[...years].reverse().map(year => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        {/* View Mode Toggle */}
        <div className='flex items-center gap-2'>
          <PieChart className='text-kapwa-text-disabled h-4 w-4' />
          <SlideToggle
            options={['quarter', 'year']}
            selected={viewMode}
            onChange={onViewModeChange}
            labels={{ quarter: 'Quarterly', year: 'Annual' }}
          />
        </div>
      </div>

      {/* Bottom Row: Quarter Buttons (Only in Quarter View) */}
      {viewMode === 'quarter' && (
        <div className='animate-in fade-in slide-in-from-top-1 flex flex-wrap items-center justify-center gap-2 duration-200'>
          <span
            id='quarter-picker-label'
            className='text-kapwa-text-disabled mr-1 text-xs font-semibold tracking-wider uppercase'
          >
            Running total through
          </span>
          <div
            role='group'
            aria-labelledby='quarter-picker-label'
            className='border-kapwa-border-weak bg-kapwa-bg-surface-raised flex rounded-lg border p-1'
          >
            {ALL_QUARTERS.map(q => {
              const isAvailable = quarters.includes(q);
              const isSelected = q === selectedQuarter;

              return (
                <button
                  key={q}
                  type='button'
                  disabled={!isAvailable}
                  aria-pressed={isSelected}
                  aria-label={`${q}, ${QUARTER_SPAN[q].long}${isAvailable ? '' : ', not available'}`}
                  title={
                    isAvailable
                      ? undefined
                      : `No ${q} figures for this year yet`
                  }
                  onClick={() => onQuarterChange(q)}
                  className={`relative flex flex-col items-center rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                    !isAvailable
                      ? 'text-kapwa-text-disabled cursor-not-allowed bg-transparent opacity-50' // Greyed out
                      : isSelected
                        ? 'bg-kapwa-brand-600 text-kapwa-text-inverse shadow-sm' // Active & Brand
                        : 'hover:bg-kapwa-bg-surface text-kapwa-text-support hover:shadow-sm' // Available & Hover
                  } `}
                >
                  <span>{q}</span>
                  <span
                    className={`text-[10px] font-normal ${isSelected ? '' : 'text-kapwa-text-disabled'}`}
                  >
                    {QUARTER_SPAN[q].short}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <MonthStrip quarter={coveredQuarter} year={selectedYear} />
    </div>
  );
}
