import { beforeEach, describe, expect, it, vi } from "vitest";
import { captureCampaign, clearCampaign, getCampaign } from "./growthAttribution";
describe("growth campaign attribution", () => {
  const now = 1_800_000_000_000;
  const url = (source: string) => `?utm_source=${encodeURIComponent(source)}&utm_campaign=challenge_launch`;
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
  });
  it("keeps the initial source through subsequent signup and referral URLs", () => {
    expect(captureCampaign(url("org_001"), now)?.source).toBe("org_001");
    expect(captureCampaign(url("friend_share"), now + 1)?.source).toBe("org_001");
    expect(getCampaign(now + 2)?.source).toBe("org_001");
  });
  it("expires after exactly 14 days and allows fresh campaign", () => {
    captureCampaign(url("nust"), now);
    expect(getCampaign(now + 14 * 86400000)).toBeNull();
    expect(captureCampaign(url("erciyes"), now + 14 * 86400000)?.source).toBe("erciyes");
  });
  it("rejects arbitrary text and other campaigns", () => {
    expect(captureCampaign(url("someone@example.com"), now)).toBeNull();
    expect(captureCampaign(url("org_000000"), now)).toBeNull();
    expect(captureCampaign("?utm_source=nust&utm_campaign=other", now)).toBeNull();
  });
  it("signout removes the previous visitor's source", () => {
    captureCampaign(url("nust"), now);
    clearCampaign();
    expect(getCampaign(now)).toBeNull();
  });
});
