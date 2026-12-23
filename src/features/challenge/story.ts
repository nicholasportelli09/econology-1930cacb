/**
 * Every sentence about a week's year that depends on its numbers. Words that never change with
 * the numbers live in themes.ts; anything here must read true for every scenario the weekly
 * generator can produce (scenario.test.ts plays years of weeks to check it).
 */
import {
  CHECKPOINT,
  DUST,
  MONTHS,
  PERSONA_TITLE,
  balancedPlan,
  cardApr,
  formatMoney,
  formatSignedPct,
  fundPrice,
  inflationRate,
  policyRate,
  savingsRate,
  type Assessment,
  type Scenario,
} from "./model";

const pct = (fraction: number): number => Math.round(fraction * 100);

// ─── The share-price story ───────────────────────────────────────────────────

export interface FundStory {
  /** End of the month shares peaked before July; 0 means 1 January. */
  readonly peakMonth: number;
  /** "February": the month of that high. */
  readonly peakName: string;
  /** Fall from the high to 1 July, as a fraction. */
  readonly slide: number;
  /** Move from 1 July to 1 September, as a fraction. */
  readonly bounce: number;
  /** How far 1 September sits below the high, as a fraction (negative when above it). */
  readonly belowPeakInSeptember: number;
  /** Fall from the high to the year's lowest point. */
  readonly fall: number;
  /** True when shares end the year at or above the high. */
  readonly recovered: boolean;
}

export function fundStory(sc: Scenario): FundStory {
  const levels = Array.from({ length: 13 }, (_, month) => fundPrice(sc, month));
  const beforeJuly = levels.slice(0, CHECKPOINT.dip + 1);
  const peak = Math.max(...beforeJuly);
  const peakMonth = beforeJuly.indexOf(peak);
  const july = levels[CHECKPOINT.dip];
  const september = levels[CHECKPOINT.emergency];
  return {
    peakMonth,
    peakName: MONTHS[Math.max(0, peakMonth - 1)],
    slide: 1 - july / peak,
    bounce: september / july - 1,
    belowPeakInSeptember: 1 - september / peak,
    fall: 1 - Math.min(...levels.slice(peakMonth)) / peak,
    recovered: levels[12] >= peak,
  };
}

// ─── Small phrases ───────────────────────────────────────────────────────────

/** "bill", or "shortfall" when pay falls short. */
export const costNoun = (sc: Scenario): string => (sc.billShort ? "shortfall" : "bill");

/** The card's APR over the year: "21% to 22.5%", or "21%" when it never moves. */
export function aprRange(sc: Scenario): string {
  const aprs = Array.from({ length: 12 }, (_, i) => cardApr(sc, i + 1));
  const low = Math.min(...aprs);
  const high = Math.max(...aprs);
  return low === high ? `${low}%` : `${low}% to ${high}%`;
}

const rateChange = (sc: Scenario, month: number): number => policyRate(sc, month) - policyRate(sc, month - 1);

// ─── Decision steps ──────────────────────────────────────────────────────────

/** April's headline: "Rates rise from 4% to 5%". */
export function aprilHeadline(sc: Scenario): string {
  const from = policyRate(sc, CHECKPOINT.rateMoves);
  const to = policyRate(sc, CHECKPOINT.rateMoves + 1);
  if (to > from) return `Rates rise from ${from}% to ${to}%`;
  if (to < from) return `Rates are cut from ${from}% to ${to}%`;
  return `Rates hold at ${from}%`;
}

export function aprilLede(sc: Scenario): string {
  const april = CHECKPOINT.rateMoves + 1;
  const moved = rateChange(sc, april) !== 0;
  const why = sc.story.ratesWhy(inflationRate(sc, CHECKPOINT.rateMoves).toFixed(1));
  return `${why} Savings ${moved ? "now pay" : "still pay"} ${savingsRate(sc, april)}%, and your card charges ${cardApr(sc, april)}%.`;
}

/** The April option to sell the fund: where shares stand, and why they might fall from here. */
export function aprilSell(sc: Scenario, fund: number): string {
  const change = fundPrice(sc, CHECKPOINT.rateMoves) - 1;
  const shown = formatSignedPct(change);
  const flat = shown === formatSignedPct(0);
  const where = flat ? "Shares are where they started in January" : `Shares are ${shown} since January`;
  const reason = sc.story.sellReason;
  const why = reason ? `${change > 0 && !flat ? ", but" : ", and"} ${reason}` : "";
  return `${where}${why}. The ${formatMoney(fund)} would move to savings.`;
}

export function aprilExplain(sc: Scenario): string {
  const apr = cardApr(sc, 1);
  return sc.story.ratesExplain(`${apr}`, apr / inflationRate(sc, CHECKPOINT.rateMoves));
}

/** July's headline: "Shares slide 15% from their February high". */
export function julyHeadline(sc: Scenario): string {
  const story = fundStory(sc);
  return `Shares ${sc.story.fall} ${pct(story.slide)}% from their ${story.peakName} high`;
}

/** July's rate decision and why shares fell: "The central bank raises rates again, to 5.5%. …" */
export function julyLede(sc: Scenario): string {
  const july = CHECKPOINT.dip + 1;
  const rate = policyRate(sc, july);
  const change = rateChange(sc, july);
  const april = rateChange(sc, CHECKPOINT.rateMoves + 1);
  let decision = `The central bank holds rates at ${rate}%.`;
  if (change > 0) decision = `The central bank raises rates${april > 0 ? " again" : ""}, to ${rate}%.`;
  if (change < 0) decision = `The central bank cuts rates${april < 0 ? " again" : ""}, to ${rate}%.`;
  return `${decision} ${sc.story.marketsWhy}`;
}

/** September's headline: "A $600 bill you didn't plan for". */
export function septemberHeadline(sc: Scenario): string {
  const bill = formatMoney(sc.bill);
  return sc.billShort ? `Your pay falls ${bill} short` : `A ${bill} bill you didn't plan for`;
}

export function septemberLede(sc: Scenario): string {
  const { bounce } = fundStory(sc);
  let shares = "Shares are about where they were in July.";
  if (bounce >= 0.01) shares = `Shares have bounced ${pct(bounce)}% since July.`;
  if (bounce <= -0.01) shares = `Shares have slipped another ${pct(-bounce)}% since July.`;
  return `${sc.billLede} ${shares}`;
}

/** Where shares stand in September, for the option to sell some. */
export function septemberShares(sc: Scenario): string {
  const { belowPeakInSeptember: below, peakName } = fundStory(sc);
  if (below >= 0.005) return `Shares are still ${pct(below)}% below ${peakName}.`;
  if (below > 0) return `Shares are almost back to their ${peakName} high.`;
  return `Shares are back above their ${peakName} high.`;
}

// ─── Result ──────────────────────────────────────────────────────────────────

export function personaLine(sc: Scenario, a: Assessment): string {
  const fall = sc.story.fall;
  // Only someone who owned fund units when July came held on through the fall.
  const heldThroughFall = (a.trace.beforeDecision.dip?.fund ?? 0) > DUST;
  switch (a.persona) {
    case "early-exit":
      return "You sold out of shares before the year was over, so the rebound happened without you.";
    case "card-carrier":
      return `Your card balance kept charging ${aprRange(sc)} a year in the background.`;
    case "cash-keeper":
      return "Your money stayed safe but idle while prices kept rising.";
    case "thin-cushion":
      return `When the ${formatMoney(sc.bill)} ${costNoun(sc)} arrived, it went on the card or forced a sale instead of coming from savings.`;
    case "contrarian":
      return heldThroughFall
        ? `You bought while prices were low and held on through the ${fall}.`
        : `You bought after the ${fall}, while prices were low.`;
    default:
      return heldThroughFall
        ? `You cleared the card, kept a cushion and held on through the ${fall}.`
        : `You cleared the card, kept a cushion and stayed out of the ${fall}.`;
  }
}

/** The two benchmark plans, in a phrase each. */
export function benchmarkNotes(sc: Scenario): { readonly balanced: string; readonly nothing: string } {
  const plan = balancedPlan(sc).allocation;
  return {
    balanced: `Clear the card, keep ${formatMoney(plan.savings)} saved, invest ${formatMoney(plan.fund)}, hold`,
    nothing: `${formatMoney(sc.pot)} left at 0%, card unpaid`,
  };
}

export interface Insight {
  readonly id: "prices" | "rates" | "markets" | "bill";
  readonly tone: "good" | "cost" | "neutral";
  readonly title: string;
  readonly body: string;
}

function marketsInsight(sc: Scenario, a: Assessment): Insight {
  const { trace, costs } = a;
  const end = trace.months[12];
  const everInvested = trace.months.some((m) => m.fund > DUST) || trace.sales.length > 0;
  const panicSale = trace.sales.find((s) => s.reason !== "emergency");
  if (!everInvested) {
    const story = fundStory(sc);
    return {
      id: "markets",
      tone: "neutral",
      title: `Shares fell ${pct(story.fall)}%, then ${story.recovered ? "recovered" : "partly recovered"}`,
      body: `You stayed out of the fund, so you missed both the ${sc.story.fall} and the rebound.`,
    };
  }
  if (panicSale) {
    return {
      id: "markets",
      tone: "cost",
      title: `You sold at the end of ${MONTHS[panicSale.month - 1]}`,
      body:
        costs.panic >= 1
          ? `Holding on would have left you about ${formatMoney(costs.panic)} better off by December, once prices recovered.`
          : "Selling made little difference by December this time, but you were out of the fund for the rebound.",
    };
  }
  return {
    id: "markets",
    tone: end.fundGain >= 0 ? "good" : "cost",
    title: `Your fund ${end.fundGain >= 0 ? "gained" : "lost"} ${formatMoney(Math.abs(end.fundGain))}`,
    body:
      trace.dipBought > 0
        ? `Buying ${formatMoney(trace.dipBought)} more near the low paid off as prices recovered.`
        : `You held through the ${sc.story.fall}, so you were still invested for the rebound.`,
  };
}

function billInsight(sc: Scenario, a: Assessment): Insight {
  const payment = a.trace.emergency;
  const end = a.trace.months[12];
  const noun = costNoun(sc);
  if (payment && payment.onCard > DUST) {
    return {
      id: "bill",
      tone: "cost",
      title: `The ${noun} went on the card`,
      body: `At ${cardApr(sc, CHECKPOINT.emergency + 1)}% a year, the ${formatMoney(payment.onCard)} on the card grew to ${formatMoney(end.emergencyDebt)} by December.`,
    };
  }
  if (payment && payment.fromFund > DUST) {
    return {
      id: "bill",
      tone: "cost",
      title: "You sold fund units to pay it",
      body: `Selling near the low cost about ${formatMoney(a.costs.cushion)} of the rebound, compared with paying from savings.`,
    };
  }
  return {
    id: "bill",
    tone: "good",
    title: `Your cushion covered the ${noun}`,
    body: `The ${formatMoney(sc.bill)} ${sc.billLabel.toLowerCase()} came out of cash and savings, so it cost nothing extra.`,
  };
}

/** Four short cards on how the visitor's year played out, in their own numbers. */
export function insightsFor(sc: Scenario, a: Assessment): Insight[] {
  const end = a.trace.months[12];
  const priceRise = `Prices rose ${(end.cpi - 100).toFixed(1)}%`;
  const prices: Insight =
    end.cashLossReal > 5
      ? { id: "prices", tone: "cost", title: priceRise, body: `Money left in your 0% current account lost ${formatMoney(end.cashLossReal)} of buying power.` }
      : { id: "prices", tone: "good", title: priceRise, body: "None of your money sat idle at 0%, so inflation had less to take." };

  const first = policyRate(sc, 1);
  const last = policyRate(sc, 12);
  const cardPaid = end.cardInterest > 0.5;
  const rates: Insight = {
    id: "rates",
    tone: end.cardInterest > end.savingsInterest ? "cost" : "good",
    title: first === last ? `Rates held at ${first}%` : `Rates went from ${first}% to ${last}%`,
    body: `Your savings earned ${formatMoney(end.savingsInterest)}${cardPaid ? ` while card interest cost you ${formatMoney(end.cardInterest)}.` : " and you paid no card interest."}`,
  };
  return [prices, rates, marketsInsight(sc, a), billInsight(sc, a)];
}

/** Why this lesson, in the visitor's own numbers. */
export function focusReason(sc: Scenario, a: Assessment): string {
  const { costs } = a;
  switch (a.focus) {
    case "debt":
      return `Your card balance, charging ${aprRange(sc)} a year, cost you about ${formatMoney(costs.debt)} more than clearing it in January.`;
    case "cash":
      return `Leaving money at 0% cost you about ${formatMoney(costs.cash)} that a high-yield account would have paid.`;
    case "panic":
      return `Selling your shares cost you about ${formatMoney(costs.panic)} of the recovery.`;
    case "cushion":
      return `Paying the ${costNoun(sc)} without a cushion cost you about ${formatMoney(costs.cushion)} extra.`;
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
export function shareMessage(sc: Scenario, a: Assessment): string {
  return `I played ${sc.story.title} on Econology: ${sc.story.shareLine(formatMoney(sc.bill))}. I finished as ${PERSONA_TITLE[a.persona]}, with ${formatMoney(a.finalReal)} in real terms. Can you do better?`;
}

/** The first `count` sentences of a lesson summary, for a preview. */
export function excerpt(text: string, count = 2): string {
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [text];
  return sentences.slice(0, count).join("").trim();
}
