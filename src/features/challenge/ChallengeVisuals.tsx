import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  DUST,
  MONTHS,
  cardApr,
  dateLabel,
  formatMoney,
  formatSigned,
  formatSignedPct,
  fundPrice,
  inflationRate,
  policyRate,
  savingsRate,
  type Scenario,
  type Snapshot,
} from "./model";
import { BODY, BORDER, BUCKET_COLOR, CARD_SHADOW, DOWN, EASE_OUT, INK, MUTED, SOFT, UP, VIOLET } from "./theme";

const TWEEN_MS = 700;

/** Glide a number to its new value so a change reads as money moving, not a swap. */
function useTweened(target: number): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    const from = current.current;
    if (reduce || from === target || typeof window.requestAnimationFrame !== "function") {
      current.current = target;
      setValue(target);
      return undefined;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / TWEEN_MS);
      const next = from + (target - from) * (1 - Math.pow(1 - t, 3));
      current.current = next;
      setValue(next);
      if (t < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [target, reduce]);

  return value;
}

interface AnimatedMoneyProps {
  readonly value: number;
  readonly className?: string;
  readonly style?: CSSProperties;
}

export function AnimatedMoney({ value, className, style }: AnimatedMoneyProps) {
  const shown = useTweened(value);
  return (
    <span className={className} style={style}>
      {formatMoney(shown)}
    </span>
  );
}

// ─── Net worth chart ─────────────────────────────────────────────────────────

const W = 320;
const H = 150;
const PAD_X = 10;
const TOP = 14;
const BOTTOM = 26;
const TICKS = [0, 3, 6, 8, 12] as const;
const BENCHMARK_INK = "hsl(240 12% 70%)";

/** Room below the start for the surprise cost and a bad year, and a little above for a good one. */
const ROOM_BELOW = 0.2333;
const ROOM_ABOVE = 0.1;
const roundTo50 = (n: number): number => Math.round(n / 50) * 50;

interface Scale {
  readonly min: number;
  readonly max: number;
}

/** The chart's value range for a week's year: $500 to $2,100 for the first week. */
const scaleFor = (sc: Scenario): Scale => ({
  min: roundTo50(sc.startNetWorth - sc.bill - sc.pot * ROOM_BELOW),
  max: roundTo50(sc.startNetWorth + sc.pot * ROOM_ABOVE),
});

const xAt = (month: number): number => PAD_X + (month * (W - 2 * PAD_X)) / 12;
const yAt = (scale: Scale, value: number): number => {
  const clamped = Math.min(scale.max, Math.max(scale.min, value));
  return TOP + ((scale.max - clamped) * (H - TOP - BOTTOM)) / (scale.max - scale.min);
};
const linePath = (scale: Scale, values: readonly number[]): string =>
  values.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(scale, v).toFixed(1)}`).join(" ");

interface NetWorthChartProps {
  readonly sc: Scenario;
  readonly values: readonly number[];
  readonly benchmark: readonly number[];
  readonly month: number;
}

/** Real net worth month by month; the line is revealed as the year plays forward. */
export function NetWorthChart({ sc, values, benchmark, month }: NetWorthChartProps) {
  const reduce = useReducedMotion();
  const start = sc.startNetWorth;
  const scale = scaleFor(sc);
  const clipId = `nw-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const fillId = `${clipId}-fill`;
  const last = values[values.length - 1] ?? start;
  const lastX = xAt(values.length - 1);
  const floor = H - BOTTOM;
  const area = values.length > 1 ? `${linePath(scale, values)} L${lastX.toFixed(1)} ${floor} L${xAt(0)} ${floor} Z` : "";
  const benchmarkLast = benchmark[benchmark.length - 1] ?? start;
  const label = `Net worth in January dollars, month by month. Started at ${formatMoney(start)}, ${formatMoney(last)} on ${dateLabel(month)}. Changing nothing: ${formatMoney(benchmarkLast)}.`;
  const transition = { duration: reduce ? 0 : 0.9, ease: EASE_OUT };

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block h-auto w-full overflow-visible">
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={VIOLET} stopOpacity="0.2" />
            <stop offset="100%" stopColor={VIOLET} stopOpacity="0" />
          </linearGradient>
          <clipPath id={clipId}>
            <motion.rect x={0} y={0} height={H} initial={false} animate={{ width: lastX + 8 }} transition={transition} />
          </clipPath>
        </defs>
        <line x1={xAt(0)} x2={xAt(12)} y1={floor} y2={floor} stroke={BORDER} />
        <line
          x1={xAt(0)}
          x2={xAt(12)}
          y1={yAt(scale, start)}
          y2={yAt(scale, start)}
          stroke="hsl(240 15% 82%)"
          strokeDasharray="3 4"
        />
        <text x={xAt(12)} y={yAt(scale, start) - 6} textAnchor="end" fontSize="9" fontWeight={600} fill={MUTED}>
          Start {formatMoney(start)}
        </text>
        <g clipPath={`url(#${clipId})`}>
          {benchmark.length > 1 && (
            <path
              d={linePath(scale, benchmark)}
              fill="none"
              stroke={BENCHMARK_INK}
              strokeWidth={1.75}
              strokeDasharray="0.5 4"
              strokeLinecap="round"
            />
          )}
          {area && <path d={area} fill={`url(#${fillId})`} />}
          <path d={linePath(scale, values)} fill="none" stroke={VIOLET} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        </g>
        <motion.circle
          r={4.5}
          fill="white"
          stroke={VIOLET}
          strokeWidth={2.5}
          initial={false}
          animate={{ cx: lastX, cy: yAt(scale, last) }}
          transition={transition}
        />
        {TICKS.map((m) => (
          <text
            key={m}
            x={xAt(m)}
            y={H - 8}
            textAnchor={m === 0 ? "start" : m === 12 ? "end" : "middle"}
            fontSize="9.5"
            fontWeight={600}
            fill={m <= month ? INK : MUTED}
          >
            {m === 12 ? "Dec" : MONTHS[m].slice(0, 3)}
          </text>
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: BODY }}>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[3px] w-4 rounded-full" style={{ background: VIOLET }} aria-hidden />
          You
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dotted" style={{ borderColor: BENCHMARK_INK }} aria-hidden />
          If you changed nothing
        </span>
      </figcaption>
    </figure>
  );
}

// ─── Money panel ─────────────────────────────────────────────────────────────

interface MoneyPanelProps {
  readonly sc: Scenario;
  readonly snapshot: Snapshot;
  readonly path: readonly Snapshot[];
  readonly benchmark: readonly Snapshot[];
}

interface BalanceRow {
  readonly label: string;
  readonly note: string;
  readonly value: number;
  readonly color: string;
}

function balanceRows(sc: Scenario, s: Snapshot): BalanceRow[] {
  const next = Math.min(12, s.month + 1);
  const surprise: BalanceRow[] =
    s.emergencyDebt > DUST
      ? [
          {
            label: `${sc.billLabel} on the card`,
            note: `${cardApr(sc, next)}% APR`,
            value: -s.emergencyDebt,
            color: BUCKET_COLOR.card,
          },
        ]
      : [];
  return [
    { label: "Current account", note: "0%", value: s.cash, color: BUCKET_COLOR.cash },
    { label: "High-yield savings", note: `${savingsRate(sc, next)}%`, value: s.savings, color: BUCKET_COLOR.savings },
    {
      label: "Index fund",
      note: s.month > 0 ? `${formatSignedPct(fundPrice(sc, s.month) - 1)} since Jan` : "Shares",
      value: s.fund,
      color: BUCKET_COLOR.fund,
    },
    {
      label: "Credit card",
      note: s.card > DUST ? `${cardApr(sc, next)}% APR` : "Paid off",
      value: -s.card,
      color: BUCKET_COLOR.card,
    },
    ...surprise,
  ];
}

/** Where every dollar sits right now, what it is really worth, and how the year has gone. */
export function MoneyPanel({ sc, snapshot, path, benchmark }: MoneyPanelProps) {
  const next = Math.min(12, snapshot.month + 1);
  const change = snapshot.realNetWorth - sc.startNetWorth;
  const rising = change >= 0;

  return (
    <div className="rounded-3xl border bg-white p-5 sm:p-6" style={{ borderColor: BORDER, boxShadow: CARD_SHADOW }}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: VIOLET }}>
          Your money
        </p>
        <p className="text-xs font-semibold" style={{ color: BODY }}>
          {dateLabel(snapshot.month)}
        </p>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <AnimatedMoney
            value={snapshot.realNetWorth}
            className="font-display text-4xl font-bold tracking-tight tabular-nums"
            style={{ color: INK }}
          />
          <p className="text-xs" style={{ color: BODY }}>
            Net worth in January dollars
          </p>
        </div>
        <span
          className="mb-5 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums"
          style={{ color: rising ? UP : DOWN, background: rising ? "hsl(150 60% 95%)" : "hsl(0 80% 96%)" }}
          aria-label={`${formatSigned(change)} since 1 January`}
        >
          {formatSigned(change)}
        </span>
      </div>

      <div className="mt-4">
        <NetWorthChart
          sc={sc}
          values={path.map((s) => s.realNetWorth)}
          benchmark={benchmark.map((s) => s.realNetWorth)}
          month={snapshot.month}
        />
      </div>

      <dl className="mt-4 divide-y divide-[hsl(240_20%_94%)]">
        {balanceRows(sc, snapshot).map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
            <dt className="flex min-w-0 items-center gap-2 text-sm" style={{ color: INK }}>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: row.color }} aria-hidden />
              <span className="truncate font-medium">{row.label}</span>
              <span className="shrink-0 text-xs" style={{ color: MUTED }}>
                {row.note}
              </span>
            </dt>
            <dd>
              <AnimatedMoney
                value={row.value}
                className="font-display text-sm font-bold tabular-nums"
                style={{ color: row.value < -DUST ? DOWN : INK }}
              />
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {[
          { label: "Central bank rate", value: `${policyRate(sc, next)}%` },
          { label: "Inflation, yearly pace", value: `${inflationRate(sc, next).toFixed(1)}%` },
        ].map((tile) => (
          <div key={tile.label} className="rounded-xl px-3 py-2" style={{ background: SOFT }}>
            <p className="text-[11px] font-semibold" style={{ color: BODY }}>
              {tile.label}
            </p>
            <p className="font-display text-base font-bold tabular-nums" style={{ color: INK }}>
              {tile.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Year track ──────────────────────────────────────────────────────────────

interface YearTrackProps {
  readonly title: string;
  readonly month: number;
  readonly label: string;
}

/** Twelve months across the top; the filled ones have already happened. */
export function YearTrack({ title, month, label }: YearTrackProps) {
  return (
    <div className="mb-5">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-display text-xl font-bold tracking-tight gradient-text">{title}</h1>
        <p className="text-xs font-semibold" style={{ color: BODY }}>
          {label}
        </p>
      </div>
      <div className="mt-2.5 grid grid-cols-12 gap-1" aria-hidden>
        {MONTHS.map((name, i) => (
          <div key={name}>
            <div
              className="h-1.5 rounded-full transition-colors duration-700"
              style={{ background: i < month ? VIOLET : "hsl(240 20% 88%)" }}
            />
            <p className="mt-1 text-center text-[10px] font-semibold" style={{ color: i < month ? INK : MUTED }}>
              {name[0]}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
