import { describe, expect, it } from "vitest";
import { defaultProfile } from "@/types/profile";
import { tutorProfile } from "./tutorProfile";

describe("tutorProfile", () => {
  it("tells the tutor that the savings are money the learner already has", () => {
    const profile = { ...defaultProfile, currentSavings: " $900 ", financialGoals: ["Start investing"] };
    const sent = tutorProfile(profile);
    expect(sent.currentSavings).toBe("$900 (already saved so far, not a savings goal)");
    expect(sent.financialGoals).toEqual(["Start investing"]);
    expect(profile.currentSavings).toBe(" $900 ");
  });

  it("leaves an unanswered question unanswered", () => {
    expect(tutorProfile(defaultProfile)).toEqual(defaultProfile);
    expect(tutorProfile({ ...defaultProfile, currentSavings: "  " }).currentSavings).toBe("  ");
  });

  it("survives an old stored profile without the field", () => {
    const old = { ...defaultProfile, currentSavings: undefined as unknown as string };
    expect(tutorProfile(old)).toEqual(old);
  });
});
