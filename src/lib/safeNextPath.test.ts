import { describe, expect, it } from "vitest";
import { routePath, safeNextPath } from "./safeNextPath";

const ORIGIN = "https://www.econology.app";

describe("safeNextPath", () => {
  it("keeps pages on this site", () => {
    expect(safeNextPath("/lesson/inflation", ORIGIN)).toBe("/lesson/inflation");
    expect(safeNextPath("/lesson/inflation?from=challenge#start", ORIGIN)).toBe("/lesson/inflation?from=challenge#start");
    expect(safeNextPath("/oauth/consent?client_id=abc", ORIGIN)).toBe("/oauth/consent?client_id=abc");
  });

  it("refuses anything that could leave the site", () => {
    const attacks = [
      null,
      "",
      "lesson/inflation",
      "//evil.example",
      "/\\evil.example",
      "/\\/evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "/\r/evil.example",
      "\\/evil.example",
      "https://evil.example",
      "javascript:alert(1)",
      "/\u0000/evil.example",
      "/..//evil.example",
      "/.//evil.example",
      "/a/../..//evil.example",
    ];
    for (const raw of attacks) expect(safeNextPath(raw, ORIGIN), JSON.stringify(raw)).toBeNull();
  });

  it("never returns a path a browser would read as another host", () => {
    const tricky = ["/%5Cevil.example", "/%2F%2Fevil.example", "/./\u00a0/evil.example", "/..//evil.example", "/@evil.example"];
    for (const raw of tricky) {
      const safe = safeNextPath(raw, ORIGIN);
      if (safe !== null) expect(new URL(safe, ORIGIN).origin, raw).toBe(ORIGIN);
    }
  });
});

describe("routePath", () => {
  it("matches paths the way the router does", () => {
    expect(routePath("/verify-email")).toBe("/verify-email");
    expect(routePath("/Verify-Email")).toBe("/verify-email");
    expect(routePath("/verify%2Demail")).toBe("/verify-email");
    expect(routePath("/signup/")).toBe("/signup");
    expect(routePath("/")).toBe("/");
    expect(routePath("/%E0%A4%A")).toBe("/%e0%a4%a");
  });
});
