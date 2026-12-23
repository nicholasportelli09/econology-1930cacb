import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: null } }) },
    from: () => ({ insert: async () => ({ error: null }) }),
  },
}));

import { normalizePath } from "@/lib/productAnalytics";

describe("normalizePath", () => {
  it("keeps known pages as they are", () => {
    expect(normalizePath("/dashboard")).toBe("/dashboard");
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("/news/")).toBe("/news");
    expect(normalizePath("/money-challenge.html")).toBe("/money-challenge.html");
  });

  it("groups every lesson and article under one route, without its id", () => {
    expect(normalizePath("/lesson/budget-basics")).toBe("/lesson/:id");
    expect(normalizePath("/tip/42")).toBe("/tip/:id");
  });

  it("never records an unknown address a visitor typed", () => {
    expect(normalizePath("/reset/someone@example.com")).toBe("/not-found");
    expect(normalizePath("/nope")).toBe("/not-found");
  });
});
