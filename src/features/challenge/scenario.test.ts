import { describe, expect, it } from "vitest";
import { CONCEPT_BY_ID } from "@/data/conceptGraph";
import {
  CHECKPOINT,
  DUST,
  MIN_COST,
  assess,
  balancedPlan,
  cardApr,
  doNothing,
  fundPrice,
  inflationRate,
  netWorthRange,
  policyRate,
  runYear,
  savingsGrowth,
  savingsRate,
  type Allocation,
  type CompleteDecisions,
  type DipChoice,
  type EmergencySource,
  type RateMove,
  type Scenario,
} from "./model";
import { CLASSIC_SPEC, weeklyScenario, weeklySpec } from "./scenario";
import {
  aprilExplain,
  aprilHeadline,
  aprilLede,
  aprilSell,
  focusReason,
  fundStory,
  insightsFor,
  julyHeadline,
  julyLede,
  personaLine,
  septemberHeadline,
  septemberLede,
  septemberShares,
  shareMessage,
} from "./story";
import { THEMES, themeForWeek } from "./themes";
import { FIRST_WEEK, resolveWeek, timeUntilNextWeek, weekIndexOf, weekStartOf } from "./week";

/** Ten years of weekly challenges. */
const WEEKS = Array.from({ length: 520 }, (_, i) => FIRST_WEEK + i);
const SCENARIOS: readonly Scenario[] = WEEKS.map(weeklyScenario);
const finalReal = (sc: Scenario, d: CompleteDecisions): number => runYear(sc, d).months[12].realNetWorth;
const months = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe("challenge weeks", () => {
  it("start on Monday 00:00 UTC, and the first one is 21 December 2026", () => {
    expect(weekStartOf(FIRST_WEEK)).toBe("2026-12-21");
    expect(weekIndexOf(new Date("2026-12-21T00:00:00Z"))).toBe(FIRST_WEEK);
    expect(weekIndexOf(new Date("2026-12-27T23:59:59Z"))).toBe(FIRST_WEEK);
    expect(weekIndexOf(new Date("2026-12-28T00:00:00Z"))).toBe(FIRST_WEEK + 1);
    for (const week of WEEKS) expect(new Date(`${weekStartOf(week)}T00:00:00Z`).getUTCDay()).toBe(1);
  });

  it("plays a shared week only when it is a real challenge week that has started", () => {
    const now = new Date("2027-01-06T12:00:00Z");
    const current = weekIndexOf(now);
    expect(resolveWeek("", now)).toEqual({ index: current, start: "2027-01-04", isCurrent: true });
    expect(resolveWeek("?week=2026-12-21", now)).toEqual({ index: FIRST_WEEK, start: "2026-12-21", isCurrent: false });
    for (const bad of ["2027-01-11", "2026-12-14", "2026-12-22", "2026-13-01", "soon", "<script>"]) {
      expect(resolveWeek(`?week=${encodeURIComponent(bad)}`, now).index).toBe(current);
    }
    expect(resolveWeek("?week=2027-01-11", now, true).index).toBe(current + 1);
    // Before the first week, everyone gets the first week.
    expect(resolveWeek("", new Date("2026-12-01T00:00:00Z")).index).toBe(FIRST_WEEK);
  });

  it("counts down to the next Monday in the visitor's own days, and in hours when close", () => {
    const utc = () => 0;
    const zurich = () => -60;
    const newYork = () => 300;
    const at = (iso: string, zone: () => number) => timeUntilNextWeek(new Date(iso), zone);
    expect(at("2026-12-21T00:00:00Z", utc)).toBe("in 7 days");
    expect(at("2026-12-23T12:00:00Z", utc)).toBe("in 5 days");
    // Monday 09:00 in Zurich: next week's year starts next Monday at 01:00.
    expect(at("2026-12-28T08:00:00Z", zurich)).toBe("in 7 days");
    // Wednesday 07:00 in New York: it starts Sunday at 19:00 there.
    expect(at("2026-12-23T12:00:00Z", newYork)).toBe("in 4 days");
    // Friday just after midnight: three calendar days, though under three full days.
    expect(at("2027-01-01T00:00:01Z", utc)).toBe("in 3 days");
    expect(at("2026-12-26T12:00:00Z", utc)).toBe("in 36 hours");
    expect(at("2026-12-27T23:00:00Z", newYork)).toBe("in 1 hour");
    expect(at("2026-12-27T23:30:00Z", zurich)).toBe("in less than an hour");
  });
});

describe("weekly scenarios", () => {
  it("keep the first week exactly as it was reviewed", () => {
    expect(weeklySpec(FIRST_WEEK)).toEqual(CLASSIC_SPEC);
  });

  it("rotate through every theme, never the same kind of year twice in a row", () => {
    expect(themeForWeek(FIRST_WEEK).id).toBe("rate-shock");
    for (const week of WEEKS) expect(themeForWeek(week + 1).id).not.toBe(themeForWeek(week).id);
    expect(new Set(WEEKS.slice(0, THEMES.length).map((w) => themeForWeek(w).id)).size).toBe(THEMES.length);
  });

  it("give every visitor in a week the same year, and each week fresh numbers", () => {
    expect(weeklySpec(FIRST_WEEK + 7)).toEqual(weeklySpec(FIRST_WEEK + 7));
    const repeats = WEEKS.slice(1).map((w) => JSON.stringify({ ...weeklySpec(w), week: 0 }));
    expect(new Set(repeats).size).toBe(repeats.length);
  });

  it("only ever recommend lessons that exist", () => {
    for (const sc of SCENARIOS.slice(0, 20)) {
      for (const d of [doNothing(sc), balancedPlan(sc), { ...balancedPlan(sc), dip: "sell" as const }]) {
        const a = assess(sc, d);
        expect(CONCEPT_BY_ID[a.conceptId]).toBeDefined();
        for (const id of a.alsoWorth) expect(CONCEPT_BY_ID[id]).toBeDefined();
      }
    }
  });
});

describe("every week's economy keeps its story true", () => {
  it("rewards holding over selling at each decision, so the rebound copy is honest", () => {
    for (const sc of SCENARIOS) {
      expect(fundPrice(sc, 12) / fundPrice(sc, 3)).toBeGreaterThan(savingsGrowth(sc, 3, 12) * 1.01);
      expect(fundPrice(sc, 12) / fundPrice(sc, 6)).toBeGreaterThan(savingsGrowth(sc, 6, 12) * 1.03);
      expect(fundPrice(sc, 12) / fundPrice(sc, 8)).toBeGreaterThan(savingsGrowth(sc, 8, 12) * 1.01);
    }
  });

  it("has shares fall from a real high before July and bounce by September", () => {
    for (const sc of SCENARIOS) {
      const story = fundStory(sc);
      expect(story.peakMonth).toBeGreaterThanOrEqual(1);
      expect(story.slide).toBeGreaterThanOrEqual(0.05);
      expect(story.bounce).toBeGreaterThanOrEqual(0.01);
    }
  });

  it("moves rates, prices and shares the way each theme says", () => {
    for (const sc of SCENARIOS) {
      const april = policyRate(sc, 4) - policyRate(sc, 3);
      const july = policyRate(sc, 7) - policyRate(sc, 6);
      for (const month of months(1, 12)) expect(cardApr(sc, month) - savingsRate(sc, month)).toBeGreaterThan(10);
      expect(months(1, 12).filter((m) => m !== 4 && m !== 7).every((m) => policyRate(sc, m) === policyRate(sc, m - 1) || m === 1)).toBe(true);
      switch (sc.theme) {
        case "rate-shock":
          expect(april).toBeGreaterThan(0);
          expect(july).toBeGreaterThan(0);
          expect(inflationRate(sc, 3)).toBeGreaterThan(5);
          break;
        case "slowdown":
          expect(april).toBeLessThan(0);
          expect(july).toBeLessThan(0);
          expect(inflationRate(sc, 3)).toBeLessThan(3.5);
          break;
        case "price-spike":
          expect(april).toBeGreaterThan(0);
          expect(july).toBeGreaterThan(0);
          expect(inflationRate(sc, 3)).toBeGreaterThanOrEqual(8.5);
          // Prices beat savings: even saved money loses buying power.
          expect(inflationRate(sc, 3)).toBeGreaterThan(savingsRate(sc, 4));
          break;
        case "boom-and-bust":
          expect(april).toBeGreaterThan(0);
          expect(fundPrice(sc, 3)).toBeGreaterThanOrEqual(1.07);
          expect(fundStory(sc).peakName).toBe("May");
          expect(sc.fundReturns[5]).toBeLessThanOrEqual(-0.15);
          break;
        case "short-month":
          expect(april).toBe(0);
          expect(july).toBe(0);
          expect(sc.billShort).toBe(true);
          break;
        default:
          throw new Error(`Untested theme ${sc.theme}`);
      }
      expect(sc.billShort).toBe(sc.theme === "short-month");
    }
  });

  it("makes every decision matter, and prices each mistake", () => {
    for (const sc of SCENARIOS) {
      const plan = balancedPlan(sc);
      const base = finalReal(sc, plan);
      expect(base - finalReal(sc, doNothing(sc))).toBeGreaterThan(MIN_COST);
      const { card, savings, fund } = plan.allocation;
      const variants: CompleteDecisions[] = [
        { ...plan, allocation: { card: card - sc.chip, cash: sc.chip, savings, fund } },
        { ...plan, rateMoves: ["sellFund"] },
        { ...plan, dip: "buy" },
        { ...plan, emergency: "card" },
      ];
      variants.forEach((variant, i) =>
        expect(Math.abs(finalReal(sc, variant) - base), `${sc.weekStart} (${sc.theme}) variant ${i}`).toBeGreaterThan(5),
      );

      expect(assess(sc, plan).persona).toBe("steady-hand");
      expect(assess(sc, doNothing(sc)).persona).toBe("card-carrier");
      const panic = assess(sc, { ...plan, dip: "sell" });
      expect(panic.costs.panic).toBeGreaterThanOrEqual(MIN_COST);
      expect(panic.persona).toBe("early-exit");
      expect(assess(sc, { ...plan, emergency: "card" }).costs.cushion).toBeGreaterThan(0);
      expect(assess(sc, { ...plan, emergency: "fund" }).costs.cushion).toBeGreaterThan(0);
    }
  });

  it("writes every sentence without a gap or a broken number", () => {
    const broken = /NaN|undefined|Infinity|null|\$-|%%|\s{2}|\.\.|,\./;
    for (const sc of SCENARIOS) {
      const plan = balancedPlan(sc);
      const texts = [
        aprilHeadline(sc), aprilLede(sc), aprilExplain(sc), aprilSell(sc, plan.allocation.fund),
        julyHeadline(sc), julyLede(sc),
        septemberHeadline(sc), septemberLede(sc), septemberShares(sc), sc.story.billExplain("$600"),
      ];
      for (const d of [plan, doNothing(sc), { ...plan, dip: "sell" as const }, { ...plan, emergency: "fund" as const }]) {
        const a = assess(sc, d);
        texts.push(personaLine(sc, a), focusReason(sc, a), shareMessage(sc, a));
        for (const insight of insightsFor(sc, a)) texts.push(insight.title, insight.body);
      }
      for (const text of texts) expect(text).not.toMatch(broken);
    }
  });
});

describe("weekly story text", () => {
  it("says only what each week's numbers show", () => {
    for (const sc of SCENARIOS) {
      const story = fundStory(sc);
      const sinceJanuary = fundPrice(sc, CHECKPOINT.rateMoves) - 1;
      // "Shares are up, but ..." only when shares really are up by April.
      if (aprilSell(sc, 1000).includes(", but")) expect(sinceJanuary).toBeGreaterThan(0);

      const september = septemberShares(sc);
      if (story.belowPeakInSeptember >= 0.005) expect(september).toMatch(/still \d+% below/);
      else if (story.belowPeakInSeptember > 0) expect(september).toMatch(/almost back/);
      else expect(september).toMatch(/back above/);

      expect(septemberLede(sc).includes("bounced")).toBe(story.bounce >= 0.01);

      // July says "again" only when April moved rates the same way.
      const july = julyLede(sc);
      if (july.includes("raises rates again")) expect(aprilHeadline(sc)).toMatch(/^Rates rise/);
      if (july.includes("cuts rates again")) expect(aprilHeadline(sc)).toMatch(/^Rates are cut/);
    }
  });

  it("says a player held on through the fall only when they owned shares in July", () => {
    for (const sc of SCENARIOS.slice(0, 40)) {
      const plan = balancedPlan(sc);
      const noShares: Allocation = { card: sc.cardStart, cash: 0, savings: sc.pot - sc.cardStart, fund: 0 };
      const variants: CompleteDecisions[] = [
        plan,
        { ...plan, dip: "buy" },
        { ...plan, allocation: noShares, dip: "hold" },
        { ...plan, allocation: noShares, dip: "buy" },
        { ...plan, rateMoves: ["sellFund"], dip: "buy" },
      ];
      for (const d of variants) {
        const a = assess(sc, d);
        const held = (a.trace.beforeDecision.dip?.fund ?? 0) > DUST;
        const line = personaLine(sc, a);
        if (line.includes("held on")) expect(held).toBe(true);
        if (a.persona === "steady-hand" || a.persona === "contrarian") expect(line.includes("held on")).toBe(held);
      }
    }
  });
});

describe("net worth chart range", () => {
  /** Every allocation in chip steps, with the card never paid down past what is owed. */
  function allocations(sc: Scenario): Allocation[] {
    const chips = Math.round(sc.pot / sc.chip);
    const cardChips = Math.round(sc.cardStart / sc.chip);
    const out: Allocation[] = [];
    for (let card = 0; card <= cardChips; card++)
      for (let cash = 0; cash <= chips - card; cash++)
        for (let savings = 0; savings <= chips - card - cash; savings++) {
          const fund = chips - card - cash - savings;
          out.push({ card: card * sc.chip, cash: cash * sc.chip, savings: savings * sc.chip, fund: fund * sc.chip });
        }
    return out;
  }
  const MOVES: readonly RateMove[] = ["cashToSavings", "payCard", "sellFund"];
  const MOVE_SETS: RateMove[][] = Array.from({ length: 8 }, (_, mask) => MOVES.filter((_, i) => mask & (1 << i)));
  const DIPS: readonly DipChoice[] = ["sell", "hold", "buy"];
  const SOURCES: readonly EmergencySource[] = ["savings", "fund", "card"];
  const toIndex = (iso: string): number => weekIndexOf(new Date(`${iso}T12:00:00Z`));
  // The first weeks, plus the weeks a review found reaching past the old fixed range.
  const CHECKED = [
    ...months(FIRST_WEEK, FIRST_WEEK + 9),
    ...["2027-01-11", "2027-03-01", "2027-04-26", "2027-12-27", "2029-11-05", "2031-07-28"].map(toIndex),
  ];

  it("keeps the first week's $500 to $2,100", () => {
    expect(netWorthRange(weeklyScenario(FIRST_WEEK))).toEqual({ min: 500, max: 2100 });
  });

  it("has room for every plan anyone can play", () => {
    for (const index of CHECKED) {
      const sc = weeklyScenario(index);
      const { min, max } = netWorthRange(sc);
      let low = Infinity;
      let high = -Infinity;
      for (const allocation of allocations(sc))
        for (const rateMoves of MOVE_SETS)
          for (const dip of DIPS)
            for (const emergency of SOURCES)
              for (const m of runYear(sc, { allocation, rateMoves, dip, emergency }).months) {
                low = Math.min(low, m.realNetWorth);
                high = Math.max(high, m.realNetWorth);
              }
      expect(low, weekStartOf(index)).toBeGreaterThanOrEqual(min);
      expect(high, weekStartOf(index)).toBeLessThanOrEqual(max);
    }
  });
});
