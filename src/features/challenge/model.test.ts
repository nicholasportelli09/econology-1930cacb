import { describe, expect, it } from "vitest";
import { CONCEPT_BY_ID } from "@/data/conceptGraph";
import {
  FOCUS_CONCEPT,
  assess as assessIn,
  balancedPlan,
  doNothing,
  isComplete,
  isValidAllocation as isValidIn,
  runYear as runYearIn,
  summarizePeriod,
  type CompleteDecisions,
  type Decisions,
  type Allocation,
} from "./model";
import { CLASSIC_SPEC, createScenario } from "./scenario";

// The first week's year, exactly as it was first reviewed: these numbers were worked out by hand.
const sc = createScenario(CLASSIC_SPEC);
const POT = sc.pot;
const DO_NOTHING = doNothing(sc);
const BALANCED_PLAN = balancedPlan(sc);
const runYear = (d: Decisions) => runYearIn(sc, d);
const assess = (d: CompleteDecisions) => assessIn(sc, d);
const isValidAllocation = (a: Allocation) => isValidIn(sc, a);
const finalReal = (d: CompleteDecisions): number => runYear(d).months[12].realNetWorth;

describe("Rate Shock economy (first week)", () => {
  it("plays the year only as far as the decisions made so far", () => {
    expect(runYear({}).pending).toBe("allocation");
    expect(runYear({}).months).toHaveLength(1);
    const afterJanuary = runYear({ allocation: BALANCED_PLAN.allocation });
    expect(afterJanuary.pending).toBe("rateMoves");
    expect(afterJanuary.months).toHaveLength(4);
    expect(runYear(BALANCED_PLAN).pending).toBeNull();
    expect(runYear(BALANCED_PLAN).months).toHaveLength(13);
    expect(isComplete({ allocation: BALANCED_PLAN.allocation })).toBe(false);
    expect(isComplete(BALANCED_PLAN)).toBe(true);
  });

  it("keeps the first week's benchmark plans", () => {
    expect(BALANCED_PLAN.allocation).toEqual({ card: 1200, cash: 0, savings: 600, fund: 1200 });
    expect(DO_NOTHING.allocation).toEqual({ card: 0, cash: 3000, savings: 0, fund: 0 });
    expect(sc.dipBuy).toBe(500);
    expect(sc.chip).toBe(300);
  });

  it("matches the hand-computed benchmarks", () => {
    const nothing = runYear(DO_NOTHING).months[12];
    expect(nothing.card).toBeCloseTo(1492.3, 0);
    expect(nothing.cpi).toBeCloseTo(104.593, 1);
    expect(nothing.realNetWorth).toBeCloseTo(867.8, 0);
    expect(finalReal(BALANCED_PLAN)).toBeCloseTo(1249.5, 0);
  });

  it("rejects allocations that do not split $3,000 in $300 steps", () => {
    expect(isValidAllocation({ card: 1200, cash: 0, savings: 600, fund: 1200 })).toBe(true);
    expect(isValidAllocation({ card: 1500, cash: 0, savings: 300, fund: 1200 })).toBe(false);
    expect(isValidAllocation({ card: 0, cash: POT, savings: 300, fund: 0 })).toBe(false);
    expect(isValidAllocation({ card: 0, cash: 2950, savings: 50, fund: 0 })).toBe(false);
    expect(() => runYear({ allocation: { card: 0, cash: 0, savings: 0, fund: 0 } })).toThrow();
  });

  it("changes the outcome with every decision", () => {
    const base = finalReal(BALANCED_PLAN);
    const variants: CompleteDecisions[] = [
      { ...BALANCED_PLAN, allocation: { card: 600, cash: 600, savings: 600, fund: 1200 } },
      { ...BALANCED_PLAN, rateMoves: ["sellFund"] },
      { ...BALANCED_PLAN, dip: "buy" },
      { ...BALANCED_PLAN, emergency: "card" },
    ];
    for (const variant of variants) expect(Math.abs(finalReal(variant) - base)).toBeGreaterThan(5);
  });

  it("summarizes each period in the visitor's own numbers", () => {
    const quarter = summarizePeriod(runYear(DO_NOTHING), 0, 3);
    expect(quarter.cardInterest).toBeCloseTo(64.11, 0);
    expect(quarter.savingsInterest).toBe(0);
    expect(quarter.cashLossReal).toBeGreaterThan(40);
    expect(quarter.heldCash).toBe(true);
    expect(quarter.heldFund).toBe(false);
  });

  it("leaves no fund dust after selling the whole fund for the bill", () => {
    const trace = runYear({ ...BALANCED_PLAN, allocation: { card: 1200, cash: 0, savings: 0, fund: 1800 }, dip: "hold", emergency: "fund" });
    expect(trace.months[12].fundUnits).toBeGreaterThan(0);
    const small = runYear({ allocation: { card: 1200, cash: 1500, savings: 0, fund: 300 }, rateMoves: [], dip: "hold", emergency: "fund" });
    expect(small.months[12].fundUnits).toBe(0);
    expect(small.emergency?.onCard).toBeGreaterThan(300);
  });
});

describe("assessment", () => {
  it("steers a do-nothing year to the debt lesson", () => {
    const a = assess(DO_NOTHING);
    expect(a.costs.debt).toBeGreaterThan(270);
    expect(a.costs.debt).toBeLessThan(290);
    expect(a.costs.cash).toBeGreaterThan(115);
    expect(a.costs.cash).toBeLessThan(130);
    expect(a.focus).toBe("debt");
    expect(a.conceptId).toBe("good-debt-bad-debt");
    expect(a.alsoWorth).toEqual(["inflation"]);
    expect(a.persona).toBe("card-carrier");
    expect(a.finalReal).toBeCloseTo(a.doNothingReal, 6);
  });

  it("finds no costly mistake in the balanced plan", () => {
    const a = assess(BALANCED_PLAN);
    expect(a.focus).toBe("rates");
    expect(a.conceptId).toBe("interest-rates");
    expect(a.persona).toBe("steady-hand");
    expect(a.alsoWorth).toEqual([]);
  });

  it("prices panic selling and a missing cushion", () => {
    const panic = assess({ ...BALANCED_PLAN, dip: "sell" });
    expect(panic.costs.panic).toBeGreaterThan(200);
    expect(panic.costs.panic).toBeLessThan(230);
    expect(panic.conceptId).toBe("volatility");
    expect(panic.persona).toBe("early-exit");

    const onCard = assess({ ...BALANCED_PLAN, emergency: "card" });
    expect(onCard.costs.cushion).toBeGreaterThan(30);
    expect(onCard.costs.cushion).toBeLessThan(40);
    expect(onCard.conceptId).toBe("emergency-fund");
    expect(onCard.persona).toBe("thin-cushion");

    const fromFund = assess({ ...BALANCED_PLAN, emergency: "fund" });
    expect(fromFund.costs.cushion).toBeGreaterThan(70);
    expect(fromFund.costs.cushion).toBeLessThan(80);
    expect(fromFund.trace.sales).toHaveLength(1);
  });

  it("spots idle cash", () => {
    const a = assess({ ...DO_NOTHING, allocation: { card: 1200, cash: 1800, savings: 0, fund: 0 } });
    expect(a.persona).toBe("cash-keeper");
    expect(a.conceptId).toBe("inflation");
  });

  it("only recommends lessons that exist in the curriculum", () => {
    for (const id of Object.values(FOCUS_CONCEPT)) expect(CONCEPT_BY_ID[id]).toBeDefined();
  });
});
