import { supabase } from "@/integrations/supabase/client";
import { captureCampaign, getCampaign } from "./growthAttribution";
import { analyticsEnabled } from "./analyticsEnvironment";

/**
 * First-party launch analytics for Econology.
 *
 * Writes to `public.product_events` with a strict, allow-listed event vocabulary
 * and sanitized properties. NEVER include lesson answers, AI messages, financial
 * amounts, email addresses, or free-text user content in properties.
 *
 * Unhandled errors + rejected promises are captured to `public.app_errors` with
 * a redacted message + stack.
 */

export type ProductEvent =
  | "session_started"
  | "page_viewed"
  | "ekon_message_sent"
  | "signup_completed"
  | "challenge_viewed"
  | "challenge_started"
  | "challenge_completed"
  | "challenge_share_clicked"
  | "challenge_signup_clicked"
  | "first_lesson_completed"
  | "onboarding_started"
  | "onboarding_completed"
  | "placement_completed"
  | "lesson_started"
  | "lesson_completed"
  | "news_article_opened"
  | "original_source_opened"
  | "watchlist_ticker_added"
  | "feedback_submitted"
  | "content_reported"
  | "app_error";

export const APP_VERSION =
  (import.meta.env.VITE_APP_VERSION as string | undefined) ?? "beta";

type SafeProps = Record<string, string | number | boolean | null>;

let sessionId: string | null = null;
let userId: string | null = null;
let started = false;

const SESSION_KEY = "econology_product_session";
const SESSION_STARTED_KEY = "econology_product_session_started";

function genSession(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getSessionId(): string {
  if (sessionId) return sessionId;
  // One id per visit (tab): sessionStorage survives reloads and the sign-in
  // redirect, and a new visit gets a new id.
  try {
    sessionId = sessionStorage.getItem(SESSION_KEY) ?? genSession();
    sessionStorage.setItem(SESSION_KEY, sessionId);
  } catch {
    sessionId = genSession();
  }
  return sessionId;
}

/** Allow-listed keys per event. Anything else is dropped. */
const ALLOWED_KEYS: Record<ProductEvent, readonly string[]> = {
  session_started: ["referrer_host"],
  page_viewed: [],
  ekon_message_sent: [],
  signup_completed: ["provider"],
  challenge_viewed: [],
  challenge_started: [],
  challenge_completed: [],
  challenge_share_clicked: [],
  challenge_signup_clicked: [],
  first_lesson_completed: ["concept_id"],
  onboarding_started: [],
  onboarding_completed: ["goals_count", "topics_count"],
  placement_completed: ["score_bucket"],
  lesson_started: ["concept_id"],
  lesson_completed: ["concept_id", "duration_bucket"],
  news_article_opened: ["source_bucket"],
  original_source_opened: ["source_bucket"],
  watchlist_ticker_added: [],
  feedback_submitted: ["surface"],
  content_reported: ["surface", "reason_bucket"],
  app_error: ["source"],
};

const REDACT_RX = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})|(\b\d{6,}\b)|(sk-[A-Za-z0-9-_]+)|(eyJ[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+)/g;

function redact(str: string | undefined | null, maxLen = 500): string {
  if (!str) return "";
  return str.replace(REDACT_RX, "[redacted]").slice(0, maxLen);
}

function sanitize(event: ProductEvent, props: SafeProps): SafeProps {
  const allowed = ALLOWED_KEYS[event] ?? [];
  const out: SafeProps = {};
  for (const key of allowed) {
    const v = props[key];
    if (v === undefined) continue;
    if (typeof v === "string") out[key] = redact(v, 80);
    else out[key] = v;
  }
  return out;
}

const KNOWN_PATHS = new Set([
  "/", "/login", "/signup", "/verify-email", "/privacy", "/terms", "/onboarding",
  "/quiz", "/placement", "/dashboard", "/learn", "/market", "/investment", "/news",
  "/ask", "/progress", "/settings", "/budget", "/videos", "/admin/launch-metrics",
  "/admin/users", "/challenge", "/money-challenge.html",
]);

/**
 * Reduce a pathname to its route, so page reports group cleanly and never
 * carry ids, tokens or anything a visitor typed into the address bar.
 */
export function normalizePath(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (KNOWN_PATHS.has(path)) return path;
  if (path.startsWith("/lesson/")) return "/lesson/:id";
  if (path.startsWith("/tip/")) return "/tip/:id";
  if (path.startsWith("/.lovable/")) return "/oauth";
  return "/not-found";
}

function pagePath(): string | null {
  if (typeof window === "undefined") return null;
  return normalizePath(window.location.pathname);
}

/** The signed-in user's id, so events fired before the auth listener runs still carry it. */
async function currentUserId(): Promise<string | null> {
  if (userId) return userId;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

function newRequestId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function setAnalyticsUser(id: string | null): void {
  userId = id;
}

export function newSession(): void {
  sessionId = genSession();
  try {
    sessionStorage.setItem(SESSION_KEY, sessionId);
    sessionStorage.setItem(SESSION_STARTED_KEY, sessionId);
  } catch {
    /* noop */
  }
}

let lastPageViewed: string | null = null;

/** Record a page view once per navigation (called on every route change). */
export function trackPageView(pathname: string): void {
  const path = normalizePath(pathname);
  // Admin screens are not part of the product's user flow.
  if (path.startsWith("/admin/")) return;
  if (path === lastPageViewed) return;
  lastPageViewed = path;
  void trackProduct("page_viewed", {}, path);
}

export async function trackProduct(
  event: ProductEvent,
  props: SafeProps = {},
  path: string | null = pagePath()
): Promise<void> {
  if (!analyticsEnabled()) return;
  const campaign = getCampaign();
  const campaignEvents = new Set<ProductEvent>(["challenge_viewed", "challenge_started", "challenge_completed", "challenge_share_clicked", "challenge_signup_clicked", "signup_completed", "placement_completed", "lesson_started", "lesson_completed", "first_lesson_completed", "page_viewed", "session_started"]);
  const properties = sanitize(event, props);
  if (campaign && campaignEvents.has(event)) {
    properties.campaign_source = campaign.source;
    properties.campaign_name = "challenge_launch";
  }
  const payload = {
    user_id: await currentUserId(),
    session_id: getSessionId(),
    event_name: event,
    page_path: path,
    properties,
    app_version: APP_VERSION,
  };
  if (import.meta.env.DEV) {
    console.debug("[product]", event, payload);
  }
  try {
    // Cast: generated types may lag. Table exists in DB.
    const { error } = await (
      supabase as unknown as {
        from: (t: string) => { insert: (v: unknown) => Promise<{ error: unknown }> };
      }
    )
      .from("product_events")
      .insert(payload);
    // A rejected insert does not throw, so surface it instead of losing the event silently.
    if (error) console.warn("[product] insert rejected", event, error);
  } catch (err) {
    if (import.meta.env.DEV) console.warn("[product] insert failed", err);
  }
}

export async function reportAppError(
  err: unknown,
  context: { source?: string; route?: string } = {}
): Promise<void> {
  if (!analyticsEnabled()) return;
  const e = err instanceof Error ? err : new Error(String(err));
  const requestId = newRequestId();
  const payload = {
    user_id: await currentUserId(),
    session_id: getSessionId(),
    route: context.route ?? pagePath(),
    message: redact(e.message, 500),
    stack: redact(e.stack, 2000),
    app_version: APP_VERSION,
    request_id: requestId,
    user_agent:
      typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : null,
  };
  if (import.meta.env.DEV) console.error("[app_error]", e, context);
  try {
    await (
      supabase as unknown as {
        from: (t: string) => { insert: (v: unknown) => Promise<{ error: unknown }> };
      }
    )
      .from("app_errors")
      .insert(payload);
  } catch {
    /* noop */
  }
  // Also emit a product-stream signal (no PII).
  void trackProduct("app_error", { source: context.source ?? "unknown" });
}

export function initProductAnalytics(): void {
  if (started) return;
  started = true;
  captureCampaign(window.location.search);
  if (!analyticsEnabled()) return;
  getSessionId();

  const referrerHost = (() => {
    try {
      return document.referrer ? new URL(document.referrer).hostname : "";
    } catch {
      return "";
    }
  })();
  // Once per visit, not once per page load.
  const sid = getSessionId();
  let alreadyStarted = false;
  try {
    alreadyStarted = sessionStorage.getItem(SESSION_STARTED_KEY) === sid;
    sessionStorage.setItem(SESSION_STARTED_KEY, sid);
  } catch {
    /* noop */
  }
  if (!alreadyStarted) {
    void trackProduct("session_started", { referrer_host: referrerHost });
  }

  if (typeof window !== "undefined") {
    window.addEventListener("error", (e) => {
      const err = e.error instanceof Error ? e.error : new Error(e.message ?? "window.error");
      void reportAppError(err, { source: "window.error" });
    });
    window.addEventListener("unhandledrejection", (e) => {
      const reason = (e as PromiseRejectionEvent).reason;
      const err = reason instanceof Error ? reason : new Error(String(reason));
      void reportAppError(err, { source: "unhandledrejection" });
    });
  }
}