import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  enabled: false,
  getSession: vi.fn(async () => ({ data: { session: null } })),
  insert: vi.fn(async (_payload: unknown) => ({ error: null })),
  from: vi.fn(),
}));
vi.mock("./analyticsEnvironment", () => ({ analyticsEnabled: () => mocks.enabled }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: mocks.getSession },
    from: mocks.from,
  },
}));
import { trackProduct, reportAppError } from "./productAnalytics";
import { captureCampaign, clearCampaign } from "./growthAttribution";

describe("growth product telemetry", () => {
  beforeEach(() => {
    mocks.enabled = false;
    mocks.from.mockClear();
    mocks.from.mockReturnValue({ insert: mocks.insert });
    mocks.insert.mockClear();
    mocks.getSession.mockClear();
    clearCampaign();
  });
  it("never reads auth or writes events/errors on preview", async () => {
    captureCampaign("?utm_source=nust&utm_campaign=challenge_launch");
    await trackProduct("challenge_viewed");
    await trackProduct("challenge_completed", { score: 6 });
    await reportAppError(new Error("test"));
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("sends only allowed campaign fields for public challenge events", async () => {
    mocks.enabled = true;
    captureCampaign("?utm_source=org_012&utm_campaign=challenge_launch");
    await trackProduct("challenge_completed", { score: 6, answers: "2,1,2,0,1,1" });
    expect(mocks.from).toHaveBeenCalledWith("product_events");
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
      event_name: "challenge_completed",
      properties: { campaign_source: "org_012", campaign_name: "challenge_launch" },
    }));
  });
  it("preserves the main placement score-bucket and first real lesson", async () => {
    mocks.enabled = true;
    captureCampaign("?utm_source=nust&utm_campaign=challenge_launch");
    await trackProduct("placement_completed", { score_bucket: "mid" });
    await trackProduct("first_lesson_completed", { concept_id: "compound-interest", raw_answers: "private" });
    expect(mocks.insert).toHaveBeenNthCalledWith(1, expect.objectContaining({
      event_name: "placement_completed",
      properties: { score_bucket: "mid", campaign_name: "challenge_launch", campaign_source: "nust" },
    }));
    expect(mocks.insert).toHaveBeenNthCalledWith(2, expect.objectContaining({
      event_name: "first_lesson_completed",
      properties: { concept_id: "compound-interest", campaign_name: "challenge_launch", campaign_source: "nust" },
    }));
  });
});
