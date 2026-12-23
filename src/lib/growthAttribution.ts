/** Bounded first-touch source for the opt-in money challenge. No answers or PII. */
const KEY = "econology_growth_first_touch_v1";
const WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const SOURCES = new Set(["linkedin", "sideproject", "friend_share", "money_challenge", "producthunt", "nust", "erciyes"]);
type Campaign = { source: string; expiresAt: number };
function validSource(value: unknown): value is string {
  return typeof value === "string" && (SOURCES.has(value) || /^org_[0-9]{3}$/.test(value));
}
export function getCampaign(now = Date.now()): Campaign | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "null") as Campaign | null;
    if (value && validSource(value.source) && Number.isFinite(value.expiresAt) && value.expiresAt > now && value.expiresAt <= now + WINDOW_MS) return value;
    localStorage.removeItem(KEY);
  } catch { /* analytics must never prevent learning */ }
  return null;
}
export function captureCampaign(search: string, now = Date.now()): Campaign | null {
  const existing = getCampaign(now);
  if (existing) return existing;
  const params = new URLSearchParams(search);
  const source = params.get("utm_source");
  if (params.get("utm_campaign") !== "challenge_launch" || !validSource(source)) return null;
  const value = { source, expiresAt: now + WINDOW_MS };
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* storage blocked */ }
  return value;
}
export function clearCampaign(): void {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}
