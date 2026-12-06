import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  Tooltip,
  TooltipContentProps,
  XAxis,
  YAxis,
} from 'recharts';

import { Legend, TooltipBox } from './shared';
import {
  COLORS,
  STEP_COLOR,
  Step,
  axisBillions,
  bridgeSteps,
  niceTicks,
  peso,
  percent,
  signedPeso,
} from './utils';

import { ResponsiveChart } from '@/components/data-display/ChartContainer';
import { CHART_THEME, standardAxisProps } from '@/constants/charts';
import {
  FourthQuarterShare,
  QuarterlySpending,
  TreasuryBridge,
  YearStartGap,
} from '@/data/transparency/blgfCash';

const GRID = <CartesianGrid vertical={false} stroke={CHART_THEME.grid} />;
const SURFACE_GAP = { stroke: 'var(--color-kapwa-bg-surface)', strokeWidth: 2 };
const LABEL_STYLE = {
  fill: 'var(--color-kapwa-text-strong)',
  fontSize: 10,
  fontWeight: 700,
};

interface LabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  index?: number;
}
const num = (v: number | string | undefined) => Number(v ?? 0);

// --- Cash spent per quarter ---------------------------------------------

interface QuarterPoint {
  label: string;
  months: string;
  operating: number;
  capital: number;
  total: number;
  share: number;
}

function QuarterTip({
  active,
  payload,
  year,
}: Partial<TooltipContentProps<number, string>> & { year: number }) {
  const p = payload?.[0]?.payload as QuarterPoint | undefined;
  if (!active || !p) return null;
  return (
    <TooltipBox
      title={`${p.months} ${year}`}
      rows={[
        {
          key: 'operating',
          label: 'Operating',
          value: peso(p.operating),
          color: COLORS.primary,
        },
        {
          key: 'capital',
          label: 'Capital',
          value: peso(p.capital),
          color: COLORS.secondary,
        },
      ]}
      footer={{
        label: `Total, ${percent(p.share)} of the year`,
        value: peso(p.total),
      }}
    />
  );
}

export function QuarterlySpendingChart({
  spending,
}: {
  spending: QuarterlySpending;
}) {
  const yearTotal = spending.total.operating + spending.total.capital;
  const data: QuarterPoint[] = spending.periods.map(p => ({
    label: p.label,
    months: p.months,
    operating: p.operating,
    capital: p.capital,
    total: p.operating + p.capital,
    share: yearTotal === 0 ? 0 : (p.operating + p.capital) / yearTotal,
  }));
  // An even pace only means something when each column is one quarter.
  const yTicks = niceTicks(Math.max(...data.map(d => d.total)));
  const evenPace =
    spending.fullYear && data.length === 4 ? yearTotal / 4 : null;
  return (
    <div className='space-y-2'>
      <Legend
        items={[
          {
            key: 'operating',
            label: 'Operating (salaries, running costs)',
            color: COLORS.primary,
          },
          {
            key: 'capital',
            label: 'Capital (projects, equipment)',
            color: COLORS.secondary,
          },
          ...(evenPace === null
            ? []
            : [
                {
                  key: 'even',
                  label: 'Even pace (a quarter of the year)',
                  color: COLORS.reference,
                  line: true,
                },
              ]),
        ]}
      />
      <ResponsiveChart height={240}>
        <BarChart
          data={data}
          margin={{ top: 20, right: 8, left: 0, bottom: 0 }}
        >
          {GRID}
          <XAxis dataKey='label' {...standardAxisProps} />
          <YAxis
            {...standardAxisProps}
            width={52}
            ticks={yTicks}
            domain={[0, yTicks[yTicks.length - 1]]}
            tickFormatter={axisBillions}
          />
          <Tooltip
            content={<QuarterTip year={spending.year} />}
            cursor={{ fill: 'var(--color-kapwa-bg-hover)' }}
          />
          {evenPace !== null && (
            <ReferenceLine
              y={evenPace}
              stroke={COLORS.reference}
              strokeWidth={1}
            />
          )}
          <Bar
            dataKey='operating'
            name='Operating'
            stackId='cash'
            fill={COLORS.primary}
            barSize={24}
            isAnimationActive={false}
            {...SURFACE_GAP}
          />
          <Bar
            dataKey='capital'
            name='Capital'
            stackId='cash'
            fill={COLORS.secondary}
            barSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
            {...SURFACE_GAP}
          >
            <LabelList
              dataKey='share'
              content={(props: LabelProps) => {
                const point = data[props.index ?? 0];
                return (
                  <text
                    x={num(props.x) + num(props.width) / 2}
                    y={num(props.y) - 6}
                    textAnchor='middle'
                    {...LABEL_STYLE}
                  >
                    {percent(point.share)}
                  </text>
                );
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveChart>
    </div>
  );
}

// --- Fourth-quarter share, every year --------------------------------------

export function FourthQuarterHistory({
  shares,
  selected,
}: {
  shares: FourthQuarterShare[];
  selected: number;
}) {
  const data = shares.map(s => ({
    year: s.year,
    label: `’${String(s.year).slice(2)}`,
    share: s.share === null ? null : s.share * 100,
  }));
  return (
    <ResponsiveChart height={240}>
      <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
        {GRID}
        <XAxis dataKey='label' {...standardAxisProps} interval={0} />
        <YAxis
          {...standardAxisProps}
          width={36}
          domain={[0, 100]}
          ticks={[0, 25, 50, 75, 100]}
          tickFormatter={(v: number) => `${v}%`}
        />
        <Tooltip
          cursor={{ fill: 'var(--color-kapwa-bg-hover)' }}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as
              (typeof data)[number] | undefined;
            if (!active || !p) return null;
            return (
              <TooltipBox
                title={String(p.year)}
                rows={[
                  {
                    key: 'share',
                    label: 'Spent in October to December',
                    value:
                      p.share === null
                        ? 'No separate Q4'
                        : `${Math.round(p.share)}%`,
                  },
                ]}
              />
            );
          }}
        />
        <ReferenceLine y={25} stroke={COLORS.reference} strokeWidth={1} />
        <Bar
          dataKey='share'
          name='Share in Q4'
          maxBarSize={24}
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        >
          {data.map(d => (
            <Cell
              key={d.year}
              fill={d.year === selected ? COLORS.primary : COLORS.muted}
            />
          ))}
          <LabelList
            dataKey='share'
            content={(props: LabelProps) => {
              const point = data[props.index ?? 0];
              if (point.year !== selected || point.share === null) return null;
              return (
                <text
                  x={num(props.x) + num(props.width) / 2}
                  y={num(props.y) - 6}
                  textAnchor='middle'
                  {...LABEL_STYLE}
                >
                  {Math.round(point.share)}%
                </text>
              );
            }}
          />
        </Bar>
      </BarChart>
    </ResponsiveChart>
  );
}

// --- Treasury Balance, step by step ----------------------------------------

export function TreasuryWaterfall({ bridge }: { bridge: TreasuryBridge }) {
  const steps = bridgeSteps(bridge);
  const xTicks = niceTicks(Math.max(...steps.map(st => st.base + st.size)));
  return (
    <div className='space-y-2'>
      <Legend
        items={[
          { key: 'total', label: 'Balance', color: STEP_COLOR.total },
          { key: 'up', label: 'Adds to it', color: STEP_COLOR.up },
          { key: 'down', label: 'Takes from it', color: STEP_COLOR.down },
        ]}
      />
      <ResponsiveChart height={steps.length * 40 + 24}>
        <BarChart
          data={steps}
          layout='vertical'
          margin={{ top: 0, right: 72, left: 0, bottom: 0 }}
        >
          <CartesianGrid horizontal={false} stroke={CHART_THEME.grid} />
          <XAxis
            type='number'
            {...standardAxisProps}
            ticks={xTicks}
            domain={[0, xTicks[xTicks.length - 1]]}
            tickFormatter={axisBillions}
          />
          <YAxis
            type='category'
            dataKey='label'
            {...standardAxisProps}
            width={112}
            tick={{
              ...standardAxisProps.tick,
              fill: 'var(--color-kapwa-text-support)',
            }}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-kapwa-bg-hover)' }}
            content={({ active, payload }) => {
              const s = payload?.[0]?.payload as Step | undefined;
              if (!active || !s) return null;
              return (
                <TooltipBox
                  title={s.long}
                  rows={[
                    {
                      key: 'amount',
                      label: s.kind === 'total' ? 'Balance' : 'Change',
                      value:
                        s.kind === 'total'
                          ? peso(s.amount)
                          : signedPeso(s.amount),
                      color: STEP_COLOR[s.kind],
                    },
                  ]}
                />
              );
            }}
          />
          <Bar
            dataKey='base'
            stackId='step'
            fill='transparent'
            isAnimationActive={false}
            legendType='none'
          />
          <Bar
            dataKey='size'
            stackId='step'
            barSize={20}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          >
            {steps.map(s => (
              <Cell key={s.label} fill={STEP_COLOR[s.kind]} />
            ))}
            <LabelList
              dataKey='size'
              content={(props: LabelProps) => {
                const s = steps[props.index ?? 0];
                return (
                  <text
                    x={num(props.x) + num(props.width) + 6}
                    y={num(props.y) + num(props.height) / 2}
                    dominantBaseline='central'
                    {...LABEL_STYLE}
                  >
                    {s.kind === 'total' ? peso(s.amount) : signedPeso(s.amount)}
                  </text>
                );
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveChart>
    </div>
  );
}

// --- Year-start gap, every year ----------------------------------------------

export function YearStartGapChart({
  gaps,
  selected,
}: {
  gaps: YearStartGap[];
  selected: number;
}) {
  const data = gaps.map(g => ({
    year: g.year,
    label: `’${String(g.year).slice(2)}`,
    gap: g.gap,
  }));
  const yTicks = niceTicks(Math.max(...data.map(d => d.gap)));
  return (
    <ResponsiveChart height={220}>
      <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
        {GRID}
        <XAxis dataKey='label' {...standardAxisProps} interval={0} />
        <YAxis
          {...standardAxisProps}
          width={52}
          ticks={yTicks}
          domain={[0, yTicks[yTicks.length - 1]]}
          tickFormatter={axisBillions}
        />
        <Tooltip
          cursor={{ fill: 'var(--color-kapwa-bg-hover)' }}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as
              (typeof data)[number] | undefined;
            if (!active || !p) return null;
            return (
              <TooltipBox
                title={String(p.year)}
                rows={[
                  {
                    key: 'gap',
                    label: 'Start of year less end of the year before',
                    value: signedPeso(p.gap),
                  },
                ]}
              />
            );
          }}
        />
        <Bar
          dataKey='gap'
          name='Year-start gap'
          maxBarSize={24}
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        >
          {data.map(d => (
            <Cell
              key={d.year}
              fill={d.year === selected ? COLORS.primary : COLORS.muted}
            />
          ))}
          <LabelList
            dataKey='gap'
            content={(props: LabelProps) => {
              const point = data[props.index ?? 0];
              if (point.year !== selected) return null;
              return (
                <text
                  x={num(props.x) + num(props.width) / 2}
                  y={num(props.y) - 6}
                  textAnchor='middle'
                  {...LABEL_STYLE}
                >
                  {peso(point.gap)}
                </text>
              );
            }}
          />
        </Bar>
      </BarChart>
    </ResponsiveChart>
  );
}
