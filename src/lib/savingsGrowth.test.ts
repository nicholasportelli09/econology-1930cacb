import { describe, expect, it } from "vitest";
import { savingsAfter } from "./savingsGrowth";

/** The slow way: month by month, as the tutor's growth chart does it. */
function monthByMonth(monthly: number, years: number, yearlyRate: number): number {
  return Array.from({ length: years * 12 }).reduce<number>(
    (balance) => balance * (1 + yearlyRate / 100 / 12) + monthly,
    0,
  );
}

describe("savingsAfter", () => {
  it("compounds every month instead of adding the yearly return once", () => {
    expect(Math.round(savingsAfter({ monthly: 78, years: 5, yearlyRate: 7 }))).toBe(5584);
  });

  it("gives the same total as the tutor's growth chart", () => {
    [[50, 10, 7], [400, 5, 7], [25, 40, 12]].forEach(([monthly, years, yearlyRate]) => {
      expect(savingsAfter({ monthly, years, yearlyRate })).toBeCloseTo(monthByMonth(monthly, years, yearlyRate), 4);
    });
  });

  it("is just the deposits without a return, and nothing without deposits", () => {
    expect(savingsAfter({ monthly: 100, years: 5, yearlyRate: 0 })).toBe(6000);
    expect(savingsAfter({ monthly: 0, years: 5, yearlyRate: 7 })).toBe(0);
  });
});
