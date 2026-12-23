/**
 * Rate Shock: the economy behind Econology's public money challenge.
 *
 * One deterministic, illustrative year (not a forecast): inflation runs hot,
 * the central bank raises its rate twice, share prices slide and recover, and
 * a bill arrives that nobody planned for. Every number a visitor sees is
 * computed here from their own decisions, so consequences really change with
 * each choice. Nothing in this module leaves the browser.
 */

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

export const POT = 3000;
export const CARD_START = 1200;
export const CHIP = 300;
export const DIP_BUY = 500;
export const EMERGENCY_BILL = 600;
export const START_NET_WORTH = POT - CARD_START;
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

/** Central bank rate (%) in force during months 1 to 12. */
const POLICY_RATE = [4, 4, 4, 5, 5, 5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5] as const;
/** Monthly rise in prices: about 6.2% a year, cooling to 3% after June. */
const INFLATION = [0.005, 0.005, 0.005, 0.005, 0.005, 0.005, 0.0025, 0.0025, 0.0025, 0.0025, 0.0025, 0.0025] as const;
/** Monthly return of a broad index fund: a rate-driven slide, then a recovery. */
const FUND_RETURN = [0.01, 0.01, -0.01, -0.04, -0.05, -0.06, 0.04, 0.04, 0.035, 0.035, 0.04, 0.03] as const;
/** High-yield savings pays the policy rate minus this spread (percentage points). */
const SAVINGS_SPREAD = 0.5;
/** The card's APR is the policy rate plus this spread (percentage points). */
const CARD_SPREAD = 17;

const monthIndex = (month: number): number => Math.min(11, Math.max(0, month - 1));

/** Rates (%) in force during `month` (1 to 12); month 0 reads January's. */
export const policyRate = (month: number): number => POLICY_RATE[monthIndex(month)];
export const savingsRate = (month: number): number => policyRate(month) - SAVINGS_SPREAD;
export const cardApr = (month: number): number => policyRate(month) + CARD_SPREAD;
/** Annualized inflation (%) during `month`. */
export const inflationRate = (month: number): number =>
  (Math.pow(1 + INFLATION[monthIndex(month)], 12) - 1) * 100;
/** Fund price at the end of `month`, relative to 1 January (1 = unchanged). */
export const fundPrice = (month: number): number =>
  FUND_RETURN.slice(0, Math.max(0, month)).reduce((price, r) => price * (1 + r), 1);
/** Growth of $1 left in high-yield savings from the end of `from` to the end of `to`. */
export const savingsGrowth = (from: number, to: number): number => {
  let growth = 1;
  for (let m = from + 1; m <= to; m += 1) growth *= 1 + savingsRate(m) / 1200;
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
  /** The surprise bill, if it went on the card, with interest. */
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

const INITIAL: State = {
  cash: POT, savings: 0, units: 0, price: 1, card: CARD_START, emergencyDebt: 0, cpi: 100,
  savingsInterest: 0, cardInterest: 0, fundGain: 0, cashLossReal: 0,
};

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

function advance(s: State, month: number): State {
  const i = month - 1;
  const savingsEarned = (s.savings * savingsRate(month)) / 1200;
  const cardMonthly = cardApr(month) / 1200;
  const cpi = s.cpi * (1 + INFLATION[i]);
  return {
    ...s,
    savings: s.savings + savingsEarned,
    card: s.card * (1 + cardMonthly),
    emergencyDebt: s.emergencyDebt * (1 + cardMonthly),
    price: s.price * (1 + FUND_RETURN[i]),
    cpi,
    savingsInterest: s.savingsInterest + savingsEarned,
    cardInterest: s.cardInterest + (s.card + s.emergencyDebt) * cardMonthly,
    fundGain: s.fundGain + s.units * s.price * FUND_RETURN[i],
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

export function isValidAllocation(a: Allocation): boolean {
  const values = [a.card, a.cash, a.savings, a.fund];
  return (
    values.every((v) => Number.isFinite(v) && v >= 0 && v % CHIP === 0) &&
    values.reduce((total, v) => total + v, 0) === POT &&
    a.card <= CARD_START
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

function applyAllocation(s: State, a: Allocation): Outcome {
  if (!isValidAllocation(a)) throw new Error("Allocation must split $3,000 in $300 steps.");
  return {
    ...NOTHING_ELSE,
    state: { ...s, cash: a.cash, savings: a.savings, units: a.fund / s.price, card: CARD_START - a.card },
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

function applyDip(s: State, choice: DipChoice, month: number): Outcome {
  if (choice === "sell") return sellAll(s, month, "dip");
  if (choice === "hold") return { ...NOTHING_ELSE, state: s };
  const bought = Math.min(DIP_BUY, liquid(s));
  const spent = spendLiquid(s, bought);
  return { ...NOTHING_ELSE, state: { ...spent, units: spent.units + bought / s.price }, bought };
}

function applyEmergency(s: State, source: EmergencySource, month: number): Outcome {
  if (source === "card") {
    return {
      ...NOTHING_ELSE,
      state: { ...s, emergencyDebt: s.emergencyDebt + EMERGENCY_BILL },
      payment: { fromLiquid: 0, fromFund: 0, onCard: EMERGENCY_BILL },
    };
  }
  if (source === "savings") {
    // Whatever cash and savings cannot cover lands on the card.
    const fromLiquid = Math.min(EMERGENCY_BILL, liquid(s));
    const onCard = EMERGENCY_BILL - fromLiquid;
    return {
      ...NOTHING_ELSE,
      state: { ...spendLiquid(s, fromLiquid), emergencyDebt: s.emergencyDebt + onCard },
      payment: { fromLiquid, fromFund: 0, onCard },
    };
  }
  const fundValue = s.units * s.price;
  const fromFund = Math.min(EMERGENCY_BILL, fundValue);
  // Selling the whole fund must leave exactly zero units, not floating-point dust.
  const unitsSold = fromFund >= fundValue ? s.units : fromFund / s.price;
  const onCard = EMERGENCY_BILL - fromFund;
  return {
    state: { ...s, units: s.units - unitsSold, emergencyDebt: s.emergencyDebt + onCard },
    sales: fromFund > 0 ? [{ month, units: unitsSold, proceeds: fromFund, reason: "emergency" }] : [],
    bought: 0,
    payment: { fromLiquid: 0, fromFund, onCard },
  };
}

function applyDecision(s: State, key: DecisionKey, d: Decisions, month: number): Outcome | null {
  switch (key) {
    case "allocation":
      return d.allocation ? applyAllocation(s, d.allocation) : null;
    case "rateMoves":
      return d.rateMoves ? applyRateMoves(s, d.rateMoves, month) : null;
    case "dip":
      return d.dip ? applyDip(s, d.dip, month) : null;
    case "emergency":
      return d.emergency ? applyEmergency(s, d.emergency, month) : null;
    default:
      return null;
  }
}

/**
 * Play the year forward with the decisions made so far. It stops at the first
 * decision still missing, so the page can show that moment's real balances.
 */
export function runYear(decisions: Decisions): Trace {
  let state = INITIAL;
  const months: Snapshot[] = [];
  const beforeDecision: Partial<Record<DecisionKey, Snapshot>> = {};
  const sales: Sale[] = [];
  let dipBought = 0;
  let emergency: EmergencyPayment | null = null;

  for (let month = 0; month <= 12; month += 1) {
    if (month > 0) state = advance(state, month);
    const key = DECISION_ORDER.find((k) => CHECKPOINT[k] === month);
    if (key) {
      beforeDecision[key] = toSnapshot(state, month);
      const outcome = applyDecision(state, key, decisions, month);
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

/** Leave the $3,000 where it is and change nothing all year. */
export const DO_NOTHING: CompleteDecisions = {
  allocation: { card: 0, cash: POT, savings: 0, fund: 0 },
  rateMoves: [],
  dip: "hold",
  emergency: "savings",
};

/** Clear the card, keep one bill's worth in savings, invest the rest and hold. */
export const BALANCED_PLAN: CompleteDecisions = {
  allocation: { card: CARD_START, cash: 0, savings: 600, fund: 1200 },
  rateMoves: [],
  dip: "hold",
  emergency: "savings",
};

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

export const PERSONAS: Readonly<Record<PersonaId, { readonly title: string; readonly line: string }>> = {
  "early-exit": { title: "The Early Exit", line: "You sold out of shares during the slide, so the rebound happened without you." },
  "card-carrier": { title: "The Card Carrier", line: "Your card balance kept charging over 20% a year in the background." },
  "cash-keeper": { title: "The Cash Keeper", line: "Your money stayed safe but idle while prices kept rising." },
  "thin-cushion": { title: "The Thin Cushion", line: "When the $600 bill arrived, it went on the card or forced a sale instead of coming from savings." },
  contrarian: { title: "The Contrarian", line: "You bought while prices were low and held on through the slide." },
  "steady-hand": { title: "The Steady Hand", line: "You cleared the card, kept a cushion and held on through the slide." },
};

export interface Insight {
  readonly id: "prices" | "rates" | "markets" | "bill";
  readonly tone: "good" | "cost" | "neutral";
  readonly title: string;
  readonly body: string;
}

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
  readonly insights: readonly Insight[];
}

const finalReal = (d: Decisions): number => runYear(d).months[12].realNetWorth;

/** What paying the card off in full on 1 January would have been worth. */
function debtCost(d: CompleteDecisions, actual: number): number {
  const need = CARD_START - d.allocation.card;
  if (need <= 0) return 0;
  const fromCash = Math.min(d.allocation.cash, need);
  const fromSavings = Math.min(d.allocation.savings, need - fromCash);
  const fromFund = need - fromCash - fromSavings;
  const fixed: CompleteDecisions = {
    ...d,
    allocation: {
      card: CARD_START,
      cash: d.allocation.cash - fromCash,
      savings: d.allocation.savings - fromSavings,
      fund: d.allocation.fund - fromFund,
    },
  };
  return Math.max(0, finalReal(fixed) - actual);
}

/** What moving idle current-account cash into high-yield savings would have been worth. */
function cashCost(d: CompleteDecisions, actual: number): number {
  if (d.allocation.cash <= 0) return 0;
  const fixed: CompleteDecisions = {
    ...d,
    allocation: { ...d.allocation, cash: 0, savings: d.allocation.savings + d.allocation.cash },
    rateMoves: d.rateMoves.includes("cashToSavings") ? d.rateMoves : [...d.rateMoves, "cashToSavings"],
  };
  return Math.max(0, finalReal(fixed) - actual);
}

/** What holding the fund instead of selling during the slide would have been worth. */
function panicCost(d: CompleteDecisions, actual: number): number {
  if (!d.rateMoves.includes("sellFund") && d.dip !== "sell") return 0;
  const fixed: CompleteDecisions = {
    ...d,
    rateMoves: d.rateMoves.filter((m) => m !== "sellFund"),
    dip: d.dip === "sell" ? "hold" : d.dip,
  };
  return Math.max(0, finalReal(fixed) - actual);
}

/** Extra cost of the bill compared with paying it from savings. */
function cushionCost(trace: Trace): number {
  const payment = trace.emergency;
  if (!payment) return 0;
  const end = trace.months[12];
  const cardInterest = end.emergencyDebt - payment.onCard;
  const sale = trace.sales.find((s) => s.reason === "emergency");
  const upsideLost = sale ? sale.units * fundPrice(12) - sale.proceeds : 0;
  const forgone = (payment.onCard + payment.fromFund) * (savingsGrowth(CHECKPOINT.emergency, 12) - 1);
  return Math.max(0, ((cardInterest + upsideLost - forgone) * 100) / end.cpi);
}

function personaFor(d: CompleteDecisions, trace: Trace): PersonaId {
  if (trace.sales.some((s) => s.reason !== "emergency")) return "early-exit";
  if (trace.months[CHECKPOINT.rateMoves].card > DUST) return "card-carrier";
  if (d.allocation.cash >= POT / 2 && !d.rateMoves.includes("cashToSavings")) return "cash-keeper";
  if (trace.emergency && trace.emergency.fromLiquid < EMERGENCY_BILL - DUST) return "thin-cushion";
  if (trace.dipBought > 0) return "contrarian";
  return "steady-hand";
}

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

function buildInsights(trace: Trace, costs: Record<Mistake, number>): Insight[] {
  const end = trace.months[12];
  const prices: Insight = end.cashLossReal > 5
    ? { id: "prices", tone: "cost", title: `Prices rose ${(end.cpi - 100).toFixed(1)}%`, body: `Money left in your 0% current account lost ${formatMoney(end.cashLossReal)} of buying power.` }
    : { id: "prices", tone: "good", title: `Prices rose ${(end.cpi - 100).toFixed(1)}%`, body: "None of your money sat idle at 0%, so inflation had less to take." };

  const cardPaid = end.cardInterest > 0.5;
  const rates: Insight = {
    id: "rates",
    tone: end.cardInterest > end.savingsInterest ? "cost" : "good",
    title: `Rates went from ${policyRate(1)}% to ${policyRate(12)}%`,
    body: `Your savings earned ${formatMoney(end.savingsInterest)}${cardPaid ? ` while card interest cost you ${formatMoney(end.cardInterest)}.` : " and you paid no card interest."}`,
  };

  const everInvested = trace.months.some((m) => m.fund > DUST) || trace.sales.length > 0;
  const panicSale = trace.sales.find((s) => s.reason !== "emergency");
  let markets: Insight;
  if (!everInvested) {
    markets = { id: "markets", tone: "neutral", title: "Stocks fell 15%, then recovered", body: "You stayed out of the fund, so you missed both the slide and the rebound." };
  } else if (panicSale) {
    markets = { id: "markets", tone: "cost", title: `You sold at the end of ${MONTHS[panicSale.month - 1]}`, body: `Holding on would have left you about ${formatMoney(costs.panic)} better off by December, once prices recovered.` };
  } else {
    markets = {
      id: "markets",
      tone: end.fundGain >= 0 ? "good" : "cost",
      title: `Your fund ${end.fundGain >= 0 ? "gained" : "lost"} ${formatMoney(Math.abs(end.fundGain))}`,
      body: trace.dipBought > 0
        ? `Buying ${formatMoney(trace.dipBought)} more near the low paid off as prices recovered.`
        : "You held through the slide, so you were still invested for the rebound.",
    };
  }

  const payment = trace.emergency;
  let bill: Insight = { id: "bill", tone: "good", title: "Your cushion covered the bill", body: "The $600 repair came out of cash and savings, so it cost nothing extra." };
  if (payment && payment.onCard > DUST) {
    bill = { id: "bill", tone: "cost", title: "The bill went on the card", body: `At ${cardApr(CHECKPOINT.emergency + 1)}% a year, the ${formatMoney(payment.onCard)} on the card grew to ${formatMoney(end.emergencyDebt)} by December.` };
  } else if (payment && payment.fromFund > DUST) {
    bill = { id: "bill", tone: "cost", title: "You sold fund units to pay it", body: `Selling near the low cost about ${formatMoney(costs.cushion)} of the rebound, compared with paying from savings.` };
  }
  return [prices, rates, markets, bill];
}

/** Score a finished year against the same economy's benchmarks. */
export function assess(decisions: CompleteDecisions): Assessment {
  const trace = runYear(decisions);
  const actual = trace.months[12].realNetWorth;
  const costs: Record<Mistake, number> = {
    debt: debtCost(decisions, actual),
    cash: cashCost(decisions, actual),
    panic: panicCost(decisions, actual),
    cushion: cushionCost(trace),
  };
  const ranked = MISTAKE_PRIORITY.filter((m) => costs[m] >= MIN_COST).sort((a, b) => costs[b] - costs[a]);
  const focus: LessonFocus = ranked[0] ?? "rates";
  return {
    trace,
    finalReal: actual,
    doNothingReal: finalReal(DO_NOTHING),
    balancedReal: finalReal(BALANCED_PLAN),
    costs,
    focus,
    conceptId: FOCUS_CONCEPT[focus],
    alsoWorth: ranked.slice(1, 3).map((m) => FOCUS_CONCEPT[m]),
    persona: personaFor(decisions, trace),
    insights: buildInsights(trace, costs),
  };
}

/** Why this lesson, in the visitor's own numbers. */
export function focusReason(focus: LessonFocus, costs: Readonly<Record<Mistake, number>>): string {
  switch (focus) {
    case "debt":
      return `Your card balance, charging ${cardApr(1)}% to ${cardApr(12)}% a year, cost you about ${formatMoney(costs.debt)} more than clearing it in January.`;
    case "cash":
      return `Leaving money at 0% cost you about ${formatMoney(costs.cash)} that a high-yield account would have paid.`;
    case "panic":
      return `Selling during the slide cost you about ${formatMoney(costs.panic)} of the recovery.`;
    case "cushion":
      return `Paying the bill without a cushion cost you about ${formatMoney(costs.cushion)} extra.`;
    default:
      return "You avoided the costly mistakes. Next, see how one central bank rate moves savings, loans and share prices at once.";
  }
}

/** How the visitor's year compares with the two benchmarks. */
export function verdictLine(a: Assessment): string {
  const vsBalanced = a.finalReal - a.balancedReal;
  const vsNothing = a.finalReal - a.doNothingReal;
  if (vsBalanced > 5) return `You beat the balanced plan by ${formatMoney(vsBalanced)}.`;
  if (vsBalanced >= -5) return "You matched the balanced plan.";
  if (vsNothing > 5) return `${formatMoney(vsNothing)} better than changing nothing, and ${formatMoney(-vsBalanced)} behind the balanced plan.`;
  if (vsNothing >= -5) return `About the same as changing nothing, and ${formatMoney(-vsBalanced)} behind the balanced plan.`;
  return `Changing nothing would have left you ${formatMoney(-vsNothing)} better off.`;
}

/** Text for the share sheet. The visitor decides whether to send it. */
export function shareMessage(a: Assessment): string {
  return `I played Rate Shock on Econology: a year of rising rates, a share-price slide and a $600 surprise bill. I finished as ${PERSONAS[a.persona].title}, with ${formatMoney(a.finalReal)} in real terms. Can you do better?`;
}

/** The first `count` sentences of a lesson summary, for a preview. */
export function excerpt(text: string, count = 2): string {
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [text];
  return sentences.slice(0, count).join("").trim();
}
