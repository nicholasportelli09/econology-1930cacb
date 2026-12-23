import { THEMES, themeForWeek, type Theme, type ThemeId } from "./themes";
import { FIRST_WEEK, weekStartOf } from "./week";

/** One week's illustrative year. Everyone playing that week gets exactly these numbers. */
export interface ScenarioSpec {
  readonly week: number;
  readonly theme: ThemeId;
  /** Money in the current account on 1 January. */
  readonly pot: number;
  /** Credit card balance on 1 January. */
  readonly cardStart: number;
  /** The surprise cost due on 1 September. */
  readonly bill: number;
  /** What the surprise cost is, in one sentence. */
  readonly billLede: string;
  /** What the cost is called once it sits on the card: "Repair", "Rent". */
  readonly billLabel: string;
  /** True when the September cost is a pay shortfall rather than a bill. */
  readonly billShort: boolean;
  /** Central bank rate (%) in force during months 1 to 12. */
  readonly policy: readonly number[];
  /** Monthly rise in prices during months 1 to 12. */
  readonly inflation: readonly number[];
  /** Monthly return of a broad index fund during months 1 to 12. */
  readonly fundReturns: readonly number[];
}

export interface Scenario extends ScenarioSpec {
  /** The Monday the week starts, as YYYY-MM-DD. */
  readonly weekStart: string;
  readonly story: Theme;
  /** The step money moves in on 1 January: a tenth of the pot. */
  readonly chip: number;
  /** How much "buy more" invests in July: about a sixth of the pot. */
  readonly dipBuy: number;
  readonly startNetWorth: number;
}

const MONTHS_IN_YEAR = 12;
const CHIPS = 10;

/** Chips a balanced plan keeps in savings: enough to cover the surprise cost. */
export const cushionChips = (bill: number, chip: number): number => Math.ceil(bill / chip);

export function createScenario(spec: ScenarioSpec): Scenario {
  const story = THEMES.find((theme) => theme.id === spec.theme);
  const chip = spec.pot / CHIPS;
  const paths = [spec.policy, spec.inflation, spec.fundReturns];
  const valid =
    story !== undefined &&
    paths.every((path) => path.length === MONTHS_IN_YEAR && path.every(Number.isFinite)) &&
    spec.inflation.every((rise) => rise > 0) &&
    Number.isInteger(chip) &&
    spec.cardStart > 0 &&
    spec.cardStart % chip === 0 &&
    spec.bill > 0 &&
    // A balanced plan must be able to clear the card, cover the cost and still invest a step.
    spec.cardStart + (cushionChips(spec.bill, chip) + 1) * chip <= spec.pot;
  if (!story || !valid) throw new Error(`Invalid challenge scenario for week ${spec.week}.`);
  return {
    ...spec,
    weekStart: weekStartOf(spec.week),
    story,
    chip,
    dipBuy: Math.round(spec.pot / 600) * 100,
    startNetWorth: spec.pot - spec.cardStart,
  };
}

/** The first week's year, kept exactly as it was first reviewed and played. */
export const CLASSIC_SPEC: ScenarioSpec = {
  week: FIRST_WEEK,
  theme: "rate-shock",
  pot: 3000,
  cardStart: 1200,
  bill: 600,
  billLede: "Your laptop breaks and the repair is due now.",
  billLabel: "Repair",
  billShort: false,
  policy: [4, 4, 4, 5, 5, 5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5],
  inflation: [0.005, 0.005, 0.005, 0.005, 0.005, 0.005, 0.0025, 0.0025, 0.0025, 0.0025, 0.0025, 0.0025],
  fundReturns: [0.01, 0.01, -0.01, -0.04, -0.05, -0.06, 0.04, 0.04, 0.035, 0.035, 0.04, 0.03],
};

// ─── Weekly generator ────────────────────────────────────────────────────────

type Rng = () => number;

/** A small deterministic generator (mulberry32), seeded by the week, so every visitor gets the same year. */
function seeded(week: number): Rng {
  let state = (Math.imul(week, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(rng: Rng, options: readonly T[]): T => options[Math.floor(rng() * options.length)];
/** A value from `low` to `high` in steps of `step`. */
const between = (rng: Rng, low: number, high: number, step: number): number =>
  Number((low + Math.round((rng() * (high - low)) / step) * step).toFixed(6));

const monthly = (yearlyPct: number): number => Math.pow(1 + yearlyPct / 100, 1 / 12) - 1;
const halves = (firstHalfPct: number, secondHalfPct: number): number[] =>
  Array.from({ length: MONTHS_IN_YEAR }, (_, i) => monthly(i < 6 ? firstHalfPct : secondHalfPct));

/** The central bank's rate moves only at the April and July decisions. */
const policyPath = (start: number, april: number, july: number): number[] =>
  Array.from({ length: MONTHS_IN_YEAR }, (_, i) =>
    Number((start + (i >= 3 ? april : 0) + (i >= 6 ? july : 0)).toFixed(2)),
  );

type Waypoint = readonly [month: number, level: number];

/** Fund level at `month`, moving at an even pace between the waypoints around it. */
function levelAt(waypoints: readonly Waypoint[], month: number): number {
  const next = waypoints.findIndex(([m]) => m >= month);
  if (next <= 0) return waypoints[Math.max(0, next)][1];
  const [m0, l0] = waypoints[next - 1];
  const [m1, l1] = waypoints[next];
  return l0 * Math.pow(l1 / l0, (month - m0) / (m1 - m0));
}

/** Monthly noise between waypoints, small enough never to turn a fall into a climb. */
const FUND_NOISE = 0.008;

function fundPath(rng: Rng, waypoints: readonly Waypoint[]): number[] {
  const fixed = new Set(waypoints.map(([month]) => month));
  const levels = Array.from({ length: MONTHS_IN_YEAR + 1 }, (_, month) =>
    levelAt(waypoints, month) * (fixed.has(month) ? 1 : 1 + (rng() - 0.5) * FUND_NOISE),
  );
  return levels.slice(1).map((level, i) => Number((level / levels[i] - 1).toFixed(4)));
}

interface Shape {
  readonly policy: number[];
  readonly inflation: number[];
  readonly waypoints: readonly Waypoint[];
  /** The September cost as a share of the pot. */
  readonly billShare: readonly [low: number, high: number];
  readonly shortfall?: boolean;
}

/**
 * How each kind of year moves. Every shape falls before July and recovers by December, by enough
 * that holding beats selling at each decision; scenario.test.ts checks that for years of weeks.
 */
const SHAPES: Readonly<Record<ThemeId, (rng: Rng) => Shape>> = {
  "rate-shock": (rng) => {
    const february = between(rng, 1.015, 1.03, 0.001);
    return {
      policy: policyPath(pick(rng, [3.5, 4, 4.5]), pick(rng, [0.75, 1]), pick(rng, [0.25, 0.5])),
      inflation: halves(between(rng, 5.6, 7.4, 0.1), between(rng, 2.6, 3.4, 0.1)),
      waypoints: [
        [0, 1],
        [2, february],
        [6, february * (1 - between(rng, 0.13, 0.18, 0.005))],
        [12, between(rng, 1.06, 1.1, 0.005)],
      ],
      billShare: [0.15, 0.25],
    };
  },
  slowdown: (rng) => {
    const february = between(rng, 1.01, 1.025, 0.001);
    return {
      policy: policyPath(pick(rng, [4.5, 5, 5.5]), -pick(rng, [0.5, 0.75]), -pick(rng, [0.25, 0.5])),
      inflation: halves(between(rng, 2.6, 3.4, 0.1), between(rng, 2.0, 2.6, 0.1)),
      waypoints: [
        [0, 1],
        [2, february],
        [6, february * (1 - between(rng, 0.1, 0.14, 0.005))],
        [12, between(rng, 1.06, 1.1, 0.005)],
      ],
      billShare: [0.15, 0.25],
    };
  },
  "price-spike": (rng) => {
    const february = between(rng, 1.005, 1.015, 0.001);
    return {
      policy: policyPath(pick(rng, [2.5, 3]), 0.5, pick(rng, [1, 1.5])),
      inflation: halves(between(rng, 8.6, 10.4, 0.1), between(rng, 6.0, 7.4, 0.1)),
      waypoints: [
        [0, 1],
        [2, february],
        [6, february * (1 - between(rng, 0.08, 0.11, 0.005))],
        [12, between(rng, 1.04, 1.07, 0.005)],
      ],
      billShare: [0.15, 0.25],
    };
  },
  "boom-and-bust": (rng) => {
    const march = between(rng, 1.08, 1.11, 0.002);
    const may = march * between(rng, 1.04, 1.07, 0.002);
    return {
      policy: policyPath(pick(rng, [3, 3.5]), pick(rng, [0.25, 0.5]), pick(rng, [0.25, 0.5])),
      inflation: halves(between(rng, 3.6, 4.4, 0.1), between(rng, 2.8, 3.4, 0.1)),
      waypoints: [
        [0, 1],
        [3, march],
        [5, may],
        [6, may * (1 - between(rng, 0.17, 0.22, 0.005))],
        [12, march * between(rng, 1.07, 1.1, 0.005)],
      ],
      billShare: [0.15, 0.25],
    };
  },
  "short-month": (rng) => {
    const march = between(rng, 1.02, 1.035, 0.002);
    return {
      policy: policyPath(pick(rng, [4, 4.5]), 0, 0),
      inflation: halves(between(rng, 2.8, 3.6, 0.1), between(rng, 2.8, 3.6, 0.1)),
      waypoints: [
        [0, 1],
        [3, march],
        [6, march * (1 - between(rng, 0.055, 0.075, 0.005))],
        [12, between(rng, 1.1, 1.14, 0.005)],
      ],
      billShare: [0.3, 0.38],
      shortfall: true,
    };
  },
};

const POTS = [2000, 2500, 3000, 3500, 4000] as const;
const BILLS = [
  { lede: "Your laptop breaks and the repair is due now.", label: "Repair" },
  { lede: "Your car fails its inspection and needs a repair.", label: "Repair" },
  { lede: "A dental bill arrives that insurance doesn't cover.", label: "Dental bill" },
  { lede: "Your phone screen cracks and you need a new phone.", label: "Phone" },
] as const;
const SHORTFALL = { lede: "Your hours at work are cut, and rent is due.", label: "Rent" } as const;

/** The scenario for a week: the first week's classic year, then a fresh year of the week's theme. */
export function weeklySpec(week: number): ScenarioSpec {
  if (week === FIRST_WEEK) return CLASSIC_SPEC;
  const rng = seeded(week);
  const theme = themeForWeek(week).id;
  const shape = SHAPES[theme](rng);
  const pot = pick(rng, POTS);
  const chip = pot / CHIPS;
  const bill = Math.round((pot * between(rng, shape.billShare[0], shape.billShare[1], 0.01)) / 50) * 50;
  const cardChips = Math.min(pick(rng, [3, 4, 5]), CHIPS - 1 - cushionChips(bill, chip));
  const cost = shape.shortfall ? SHORTFALL : pick(rng, BILLS);
  return {
    week,
    theme,
    pot,
    cardStart: cardChips * chip,
    bill,
    billLede: cost.lede,
    billLabel: cost.label,
    billShort: Boolean(shape.shortfall),
    policy: shape.policy,
    inflation: shape.inflation,
    fundReturns: fundPath(rng, shape.waypoints),
  };
}

export function weeklyScenario(week: number): Scenario {
  return createScenario(weeklySpec(week));
}
