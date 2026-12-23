/**
 * The engine behind Econology's weekly money challenge.
 *
 * Each week plays one deterministic, illustrative year (not a forecast), described by a Scenario:
 * how interest rates, prices and shares move, and what surprise cost arrives in September. Every
 * number a visitor sees is computed here from that year and their own decisions, so consequences
 * really change with each choice. Nothing in this module leaves the browser.
 */
import type { Scenario } from "./scenario";

export type { Scenario } from "./scenario";

export type Bucket = "card" | "cash" | "savings" | "fund";
export type Allocation = Readonly<Record<Bucket, number>>;
export type RateMove = "cashToSavings" | "payCard" | "sellFund";
export type DipChoice = "sell" | "hold" | "buy";
export type EmergencySource = "savings" | "fund" | "card";

export interface Decisions {
  readonly allocation?: Allocation;
  readonly rateMoves?: readonly RateMove[];
  readonly dip?: DipChoice;
  readonly emergency?: EmergencySource;
}
export type DecisionKey = keyof Decisions;
export type CompleteDecisions = Required<Decisions>;

/** Below this many dollars a balance counts as empty (floating-point dust). */
export const DUST = 0.005;

export const DECISION_ORDER: readonly DecisionKey[] = ["allocation", "rateMoves", "dip", "emergency"];
/** End of the month (0 = 1 January) at which each decision is taken. */
export const CHECKPOINT: Readonly<Record<DecisionKey, number>> = {
  allocation: 0,
  rateMoves: 3,
  dip: 6,
  emergency: 8,
};

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

/** High-yield savings pays the policy rate minus this spread (percentage points). */
const SAVINGS_SPREAD = 0.5;
/** The card's APR is the policy rate plus this spread (percentage points). */
const CARD_SPREAD = 17;

const monthIndex = (month: number): number => Math.min(11, Math.max(0, month - 1));

/** Rates (%) in force during `month` (1 to 12); month 0 reads January's. */
export const policyRate = (sc: Scenario, month: number): number => sc.policy[monthIndex(month)];
export const savingsRate = (sc: Scenario, month: number): number => policyRate(sc, month) - SAVINGS_SPREAD;
export const cardApr = (sc: Scenario, month: number): number => policyRate(sc, month) + CARD_SPREAD;
/** Annualized inflation (%) during `month`. */
export const inflationRate = (sc: Scenario, month: number): number =>
  (Math.pow(1 + sc.inflation[monthIndex(month)], 12) - 1) * 100;
/** Fund price at the end of `month`, relative to 1 January (1 = unchanged). */
export const fundPrice = (sc: Scenario, month: number): number =>
  sc.fundReturns.slice(0, Math.max(0, month)).reduce((price, r) => price * (1 + r), 1);
/** Growth of $1 left in high-yield savings from the end of `from` to the end of `to`. */
export const savingsGrowth = (sc: Scenario, from: number, to: number): number => {
  let growth = 1;
  for (let m = from + 1; m <= to; m += 1) growth *= 1 + savingsRate(sc, m) / 1200;
  return growth;
};

export interface Snapshot {
  readonly month: number;
  readonly cash: number;
  readonly savings: number;
  readonly fund: number;
  readonly fundUnits: number;
  /** What is left of the original card balance, with interest. */
  readonly card: number;
  /** The surprise cost, if it went on the card, with interest. */
  readonly emergencyDebt: number;
  /** Price level, 100 on 1 January. */
  readonly cpi: number;
  readonly netWorth: number;
  /** Net worth in 1 January dollars, so inflation is counted. */
  readonly realNetWorth: number;
  /** Running totals since 1 January. */
  readonly savingsInterest: number;
  readonly cardInterest: number;
  readonly fundGain: number;
  readonly cashLossReal: number;
}

export interface Sale {
  readonly month: number;
  readonly units: number;
  readonly proceeds: number;
  readonly reason: "rate" | "dip" | "emergency";
}

export interface EmergencyPayment {
  readonly fromLiquid: number;
  readonly fromFund: number;
  readonly onCard: number;
}

export interface Trace {
  /** End-of-month states after that month's decision (index = month). */
  readonly months: readonly Snapshot[];
  /** States at each decision point, just before the decision was applied. */
  readonly beforeDecision: Readonly<Partial<Record<DecisionKey, Snapshot>>>;
  /** The next decision still to be made, or null when the year is complete. */
  readonly pending: DecisionKey | null;
  readonly sales: readonly Sale[];
  readonly dipBought: number;
  readonly emergency: EmergencyPayment | null;
}

interface State {
  readonly cash: number;
  readonly savings: number;
  readonly units: number;
  readonly price: number;
  readonly card: number;
  readonly emergencyDebt: number;
  readonly cpi: number;
  readonly savingsInterest: number;
  readonly cardInterest: number;
  readonly fundGain: number;
  readonly cashLossReal: number;
}

const initialState = (sc: Scenario): State => ({
  cash: sc.pot, savings: 0, units: 0, price: 1, card: sc.cardStart, emergencyDebt: 0, cpi: 100,
  savingsInterest: 0, cardInterest: 0, fundGain: 0, cashLossReal: 0,
});

function toSnapshot(s: State, month: number): Snapshot {
  const fund = s.units * s.price;
  const netWorth = s.cash + s.savings + fund - s.card - s.emergencyDebt;
  return {
    month, cash: s.cash, savings: s.savings, fund, fundUnits: s.units, card: s.card,
    emergencyDebt: s.emergencyDebt, cpi: s.cpi, netWorth, realNetWorth: (netWorth * 100) / s.cpi,
    savingsInterest: s.savingsInterest, cardInterest: s.cardInterest, fundGain: s.fundGain,
    cashLossReal: s.cashLossReal,
  };
}

function advance(sc: Scenario, s: State, month: number): State {
  const i = month - 1;
  const savingsEarned = (s.savings * savingsRate(sc, month)) / 1200;
  const cardMonthly = cardApr(sc, month) / 1200;
  const cpi = s.cpi * (1 + sc.inflation[i]);
  const fundReturn = sc.fundReturns[i];
  return {
    ...s,
    savings: s.savings + savingsEarned,
    card: s.card * (1 + cardMonthly),
    emergencyDebt: s.emergencyDebt * (1 + cardMonthly),
    price: s.price * (1 + fundReturn),
    cpi,
    savingsInterest: s.savingsInterest + savingsEarned,
    cardInterest: s.cardInterest + (s.card + s.emergencyDebt) * cardMonthly,
    fundGain: s.fundGain + s.units * s.price * fundReturn,
    cashLossReal: s.cashLossReal + s.cash * (100 / s.cpi - 100 / cpi),
  };
}

const liquid = (s: State): number => s.cash + s.savings;

/** Spend from the current account first, then from savings. */
function spendLiquid(s: State, amount: number): State {
  const fromCash = Math.min(s.cash, amount);
  const fromSavings = Math.min(s.savings, amount - fromCash);
  return { ...s, cash: s.cash - fromCash, savings: s.savings - fromSavings };
}

export function isValidAllocation(sc: Scenario, a: Allocation): boolean {
  const values = [a.card, a.cash, a.savings, a.fund];
  return (
    values.every((v) => Number.isFinite(v) && v >= 0 && v % sc.chip === 0) &&
    values.reduce((total, v) => total + v, 0) === sc.pot &&
    a.card <= sc.cardStart
  );
}

interface Outcome {
  readonly state: State;
  readonly sales: readonly Sale[];
  readonly bought: number;
  readonly payment: EmergencyPayment | null;
}

const NOTHING_ELSE = { sales: [], bought: 0, payment: null } as const;

function sellAll(s: State, month: number, reason: Sale["reason"]): Outcome {
  if (s.units <= 0) return { ...NOTHING_ELSE, state: s };
  const proceeds = s.units * s.price;
  return {
    ...NOTHING_ELSE,
    state: { ...s, units: 0, savings: s.savings + proceeds },
    sales: [{ month, units: s.units, proceeds, reason }],
  };
}

function applyAllocation(sc: Scenario, s: State, a: Allocation): Outcome {
  if (!isValidAllocation(sc, a)) {
    throw new Error(`Allocation must split ${formatMoney(sc.pot)} in ${formatMoney(sc.chip)} steps.`);
  }
  return {
    ...NOTHING_ELSE,
    state: { ...s, cash: a.cash, savings: a.savings, units: a.fund / s.price, card: sc.cardStart - a.card },
  };
}

function applyRateMoves(s: State, moves: readonly RateMove[], month: number): Outcome {
  let state = s;
  if (moves.includes("cashToSavings")) state = { ...state, savings: state.savings + state.cash, cash: 0 };
  if (moves.includes("payCard")) {
    const pay = Math.min(state.card, liquid(state));
    state = { ...spendLiquid(state, pay), card: state.card - pay };
  }
  return moves.includes("sellFund") ? sellAll(state, month, "rate") : { ...NOTHING_ELSE, state };
}

function applyDip(sc: Scenario, s: State, choice: DipChoice, month: number): Outcome {
  if (choice === "sell") return sellAll(s, month, "dip");
  if (choice === "hold") return { ...NOTHING_ELSE, state: s };
  const bought = Math.min(sc.dipBuy, liquid(s));
  const spent = spendLiquid(s, bought);
  return { ...NOTHING_ELSE, state: { ...spent, units: spent.units + bought / s.price }, bought };
}

function applyEmergency(sc: Scenario, s: State, source: EmergencySource, month: number): Outcome {
  const bill = sc.bill;
  if (source === "card") {
    return {
      ...NOTHING_ELSE,
      state: { ...s, emergencyDebt: s.emergencyDebt + bill },
      payment: { fromLiquid: 0, fromFund: 0, onCard: bill },
    };
  }
  if (source === "savings") {
    // Whatever cash and savings cannot cover lands on the card.
    const fromLiquid = Math.min(bill, liquid(s));
    const onCard = bill - fromLiquid;
    return {
      ...NOTHING_ELSE,
      state: { ...spendLiquid(s, fromLiquid), emergencyDebt: s.emergencyDebt + onCard },
      payment: { fromLiquid, fromFund: 0, onCard },
    };
  }
  const fundValue = s.units * s.price;
  const fromFund = Math.min(bill, fundValue);
  // Selling the whole fund must leave exactly zero units, not floating-point dust.
  const unitsSold = fromFund >= fundValue ? s.units : fromFund / s.price;
  const onCard = bill - fromFund;
  return {
    state: { ...s, units: s.units - unitsSold, emergencyDebt: s.emergencyDebt + onCard },
    sales: fromFund > 0 ? [{ month, units: unitsSold, proceeds: fromFund, reason: "emergency" }] : [],
    bought: 0,
    payment: { fromLiquid: 0, fromFund, onCard },
  };
}

function applyDecision(sc: Scenario, s: State, key: DecisionKey, d: Decisions, month: number): Outcome | null {
  switch (key) {
    case "allocation":
      return d.allocation ? applyAllocation(sc, s, d.allocation) : null;
    case "rateMoves":
      return d.rateMoves ? applyRateMoves(s, d.rateMoves, month) : null;
    case "dip":
      return d.dip ? applyDip(sc, s, d.dip, month) : null;
    case "emergency":
      return d.emergency ? applyEmergency(sc, s, d.emergency, month) : null;
    default:
      return null;
  }
}

/**
 * Play the year forward with the decisions made so far. It stops at the first
 * decision still missing, so the page can show that moment's real balances.
 */
export function runYear(sc: Scenario, decisions: Decisions): Trace {
  let state = initialState(sc);
  const months: Snapshot[] = [];
  const beforeDecision: Partial<Record<DecisionKey, Snapshot>> = {};
  const sales: Sale[] = [];
  let dipBought = 0;
  let emergency: EmergencyPayment | null = null;

  for (let month = 0; month <= 12; month += 1) {
    if (month > 0) state = advance(sc, state, month);
    const key = DECISION_ORDER.find((k) => CHECKPOINT[k] === month);
    if (key) {
      beforeDecision[key] = toSnapshot(state, month);
      const outcome = applyDecision(sc, state, key, decisions, month);
      if (!outcome) {
        months.push(toSnapshot(state, month));
        return { months, beforeDecision, pending: key, sales, dipBought, emergency };
      }
      state = outcome.state;
      sales.push(...outcome.sales);
      dipBought += outcome.bought;
      emergency = outcome.payment ?? emergency;
    }
    months.push(toSnapshot(state, month));
  }
  return { months, beforeDecision, pending: null, sales, dipBought, emergency };
}

/** The state shown at `month`: before the decision taken then, if there is one. */
export function stateAt(trace: Trace, month: number): Snapshot {
  const key = DECISION_ORDER.find((k) => CHECKPOINT[k] === month);
  return (key && trace.beforeDecision[key]) || trace.months[Math.min(month, trace.months.length - 1)];
}

export interface PeriodSummary {
  readonly from: number;
  readonly to: number;
  /** Price rise over the period, in %. */
  readonly inflation: number;
  readonly cashLossReal: number;
  readonly savingsInterest: number;
  readonly cardInterest: number;
  readonly fundGain: number;
  readonly realNetWorthChange: number;
  readonly heldCash: boolean;
  readonly heldFund: boolean;
}

/** True once all four decisions have been made. */
export function isComplete(d: Decisions): d is CompleteDecisions {
  return DECISION_ORDER.every((key) => d[key] !== undefined);
}

/** What happened between the decision at `from` and the moment at `to`. */
export function summarizePeriod(trace: Trace, from: number, to: number): PeriodSummary {
  const start = trace.months[from];
  const end = stateAt(trace, to);
  return {
    from,
    to,
    inflation: (end.cpi / start.cpi - 1) * 100,
    cashLossReal: end.cashLossReal - start.cashLossReal,
    savingsInterest: end.savingsInterest - start.savingsInterest,
    cardInterest: end.cardInterest - start.cardInterest,
    fundGain: end.fundGain - start.fundGain,
    realNetWorthChange: end.realNetWorth - start.realNetWorth,
    heldCash: start.cash > DUST,
    heldFund: start.fund > DUST,
  };
}

// ─── Benchmarks and assessment ───────────────────────────────────────────────

/** Leave the money where it is and change nothing all year. */
export const doNothing = (sc: Scenario): CompleteDecisions => ({
  allocation: { card: 0, cash: sc.pot, savings: 0, fund: 0 },
  rateMoves: [],
  dip: "hold",
  emergency: "savings",
});

/** Clear the card, keep enough in savings for the surprise cost, invest the rest and hold. */
export function balancedPlan(sc: Scenario): CompleteDecisions {
  const savings = Math.ceil(sc.bill / sc.chip) * sc.chip;
  return {
    allocation: { card: sc.cardStart, cash: 0, savings, fund: sc.pot - sc.cardStart - savings },
    rateMoves: [],
    dip: "hold",
    emergency: "savings",
  };
}

export interface NetWorthRange {
  readonly min: number;
  readonly max: number;
}

/** The first week's chart ran from $500 to $2,100: room below for the bill and a bad year, a little above. */
const ROOM_BELOW = 0.2333;
const ROOM_ABOVE = 0.1;
const CHART_STEP = 50;

/** Plans at the edges of what anyone can play: all in shares or all in cash, card paid or not, every reaction. */
function boundingPlans(sc: Scenario): CompleteDecisions[] {
  const allocations: Allocation[] = [
    { card: 0, cash: 0, savings: 0, fund: sc.pot },
    { card: 0, cash: sc.pot, savings: 0, fund: 0 },
    { card: sc.cardStart, cash: 0, savings: 0, fund: sc.pot - sc.cardStart },
  ];
  const rateMoves: readonly (readonly RateMove[])[] = [[], ["sellFund"]];
  const dips: readonly DipChoice[] = ["sell", "hold", "buy"];
  const sources: readonly EmergencySource[] = ["savings", "fund", "card"];
  return allocations.flatMap((allocation) =>
    rateMoves.flatMap((moves) =>
      dips.flatMap((dip) => sources.map((emergency) => ({ allocation, rateMoves: moves, dip, emergency }))),
    ),
  );
}

/**
 * The range of real net worth a chart of this week's year must show, so no plan's line is cut off
 * at an edge. The first week keeps its $500 to $2,100; a week with a bigger boom or a deeper fall
 * gets more room.
 */
export function netWorthRange(sc: Scenario): NetWorthRange {
  const values = boundingPlans(sc).flatMap((d) => runYear(sc, d).months.map((m) => m.realNetWorth));
  const round = (n: number) => Math.round(n / CHART_STEP) * CHART_STEP;
  return {
    min: Math.min(round(sc.startNetWorth - sc.bill - sc.pot * ROOM_BELOW), Math.floor(Math.min(...values) / CHART_STEP) * CHART_STEP),
    max: Math.max(round(sc.startNetWorth + sc.pot * ROOM_ABOVE), Math.ceil(Math.max(...values) / CHART_STEP) * CHART_STEP),
  };
}

export type Mistake = "debt" | "cash" | "panic" | "cushion";
export type LessonFocus = Mistake | "rates";

/** Each blind spot opens a real first lesson from the curriculum. */
export const FOCUS_CONCEPT: Readonly<Record<LessonFocus, string>> = {
  debt: "good-debt-bad-debt",
  cash: "inflation",
  panic: "volatility",
  cushion: "emergency-fund",
  rates: "interest-rates",
};

/** A mistake must cost at least this much (January dollars) to steer the lesson. */
export const MIN_COST = 20;
const MISTAKE_PRIORITY: readonly Mistake[] = ["debt", "panic", "cushion", "cash"];

export type PersonaId = "early-exit" | "card-carrier" | "cash-keeper" | "thin-cushion" | "contrarian" | "steady-hand";

export const PERSONA_TITLE: Readonly<Record<PersonaId, string>> = {
  "early-exit": "The Early Exit",
  "card-carrier": "The Card Carrier",
  "cash-keeper": "The Cash Keeper",
  "thin-cushion": "The Thin Cushion",
  contrarian: "The Contrarian",
  "steady-hand": "The Steady Hand",
};

export interface Assessment {
  readonly trace: Trace;
  readonly finalReal: number;
  readonly doNothingReal: number;
  readonly balancedReal: number;
  readonly costs: Readonly<Record<Mistake, number>>;
  readonly focus: LessonFocus;
  readonly conceptId: string;
  readonly alsoWorth: readonly string[];
  readonly persona: PersonaId;
}

const finalReal = (sc: Scenario, d: Decisions): number => runYear(sc, d).months[12].realNetWorth;

/** What paying the card off in full on 1 January would have been worth. */
function debtCost(sc: Scenario, d: CompleteDecisions, actual: number): number {
  const need = sc.cardStart - d.allocation.card;
  if (need <= 0) return 0;
  const fromCash = Math.min(d.allocation.cash, need);
  const fromSavings = Math.min(d.allocation.savings, need - fromCash);
  const fromFund = need - fromCash - fromSavings;
  const fixed: CompleteDecisions = {
    ...d,
    allocation: {
      card: sc.cardStart,
      cash: d.allocation.cash - fromCash,
      savings: d.allocation.savings - fromSavings,
      fund: d.allocation.fund - fromFund,
    },
  };
  return Math.max(0, finalReal(sc, fixed) - actual);
}

/** What moving idle current-account cash into high-yield savings would have been worth. */
function cashCost(sc: Scenario, d: CompleteDecisions, actual: number): number {
  if (d.allocation.cash <= 0) return 0;
  const fixed: CompleteDecisions = {
    ...d,
    allocation: { ...d.allocation, cash: 0, savings: d.allocation.savings + d.allocation.cash },
    rateMoves: d.rateMoves.includes("cashToSavings") ? d.rateMoves : [...d.rateMoves, "cashToSavings"],
  };
  return Math.max(0, finalReal(sc, fixed) - actual);
}

/** What holding the fund instead of selling during the fall would have been worth. */
function panicCost(sc: Scenario, d: CompleteDecisions, actual: number): number {
  if (!d.rateMoves.includes("sellFund") && d.dip !== "sell") return 0;
  const fixed: CompleteDecisions = {
    ...d,
    rateMoves: d.rateMoves.filter((m) => m !== "sellFund"),
    dip: d.dip === "sell" ? "hold" : d.dip,
  };
  return Math.max(0, finalReal(sc, fixed) - actual);
}

/** Extra cost of the surprise compared with paying it from savings. */
function cushionCost(sc: Scenario, trace: Trace): number {
  const payment = trace.emergency;
  if (!payment) return 0;
  const end = trace.months[12];
  const cardInterest = end.emergencyDebt - payment.onCard;
  const sale = trace.sales.find((s) => s.reason === "emergency");
  const upsideLost = sale ? sale.units * fundPrice(sc, 12) - sale.proceeds : 0;
  const forgone = (payment.onCard + payment.fromFund) * (savingsGrowth(sc, CHECKPOINT.emergency, 12) - 1);
  return Math.max(0, ((cardInterest + upsideLost - forgone) * 100) / end.cpi);
}

function personaFor(sc: Scenario, d: CompleteDecisions, trace: Trace): PersonaId {
  if (trace.sales.some((s) => s.reason !== "emergency")) return "early-exit";
  if (trace.months[CHECKPOINT.rateMoves].card > DUST) return "card-carrier";
  if (d.allocation.cash >= sc.pot / 2 && !d.rateMoves.includes("cashToSavings")) return "cash-keeper";
  if (trace.emergency && trace.emergency.fromLiquid < sc.bill - DUST) return "thin-cushion";
  if (trace.dipBought > 0) return "contrarian";
  return "steady-hand";
}

/** Score a finished year against the same economy's benchmarks. */
export function assess(sc: Scenario, decisions: CompleteDecisions): Assessment {
  const trace = runYear(sc, decisions);
  const actual = trace.months[12].realNetWorth;
  const costs: Record<Mistake, number> = {
    debt: debtCost(sc, decisions, actual),
    cash: cashCost(sc, decisions, actual),
    panic: panicCost(sc, decisions, actual),
    cushion: cushionCost(sc, trace),
  };
  const ranked = MISTAKE_PRIORITY.filter((m) => costs[m] >= MIN_COST).sort((a, b) => costs[b] - costs[a]);
  const focus: LessonFocus = ranked[0] ?? "rates";
  return {
    trace,
    finalReal: actual,
    doNothingReal: finalReal(sc, doNothing(sc)),
    balancedReal: finalReal(sc, balancedPlan(sc)),
    costs,
    focus,
    conceptId: FOCUS_CONCEPT[focus],
    alsoWorth: ranked.slice(1, 3).map((m) => FOCUS_CONCEPT[m]),
    persona: personaFor(sc, decisions, trace),
  };
}

// ─── Formatting ──────────────────────────────────────────────────────────────

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Whole dollars, with a true minus sign for negatives. */
export function formatMoney(n: number): string {
  const r = Math.round(n);
  if (r === 0) return usd.format(0);
  return r < 0 ? `−${usd.format(-r)}` : usd.format(r);
}

/** Whole dollars with an explicit sign: "+$45", "−$45". */
export function formatSigned(n: number): string {
  const r = Math.round(n);
  if (r === 0) return usd.format(0);
  return `${r > 0 ? "+" : "−"}${usd.format(Math.abs(r))}`;
}

/** A percentage change with an explicit sign, e.g. "−6.4%". */
export function formatSignedPct(fraction: number, digits = 1): string {
  const pct = fraction * 100;
  const rounded = Number(pct.toFixed(digits));
  if (rounded === 0) return `${(0).toFixed(digits)}%`;
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded).toFixed(digits)}%`;
}

/** "1 April" for the moment after `month` ends; "31 December" at year end. */
export function dateLabel(month: number): string {
  if (month <= 0) return "1 January";
  if (month >= 12) return "31 December";
  return `1 ${MONTHS[month]}`;
}
