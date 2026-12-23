import { describe, expect, it } from "vitest";
import { isProductionAnalyticsHost } from "./analyticsEnvironment";
describe("analytics environment isolation", () => {
  it("records only on official public domains", () => {
    expect(isProductionAnalyticsHost("www.econology.app")).toBe(true);
    expect(isProductionAnalyticsHost("econology.app")).toBe(true);
  });
  it("does not record preview, development, or lookalike domains", () => {
    for (const host of ["econology-9dmpz0v2h-nicholas-portellis-projects.vercel.app", "econology-git-main-nicholas-portellis-projects.vercel.app", "localhost", "127.0.0.1", "evil.econology.app", "econology.app.evil.example"]) {
      expect(isProductionAnalyticsHost(host)).toBe(false);
    }
  });
});
