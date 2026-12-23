/**
 * Challenge weeks run from Monday 00:00 to Sunday 23:59 UTC, so everyone plays the same year at the
 * same time wherever they are. A week is identified by its Monday, e.g. "2026-12-21".
 */
const DAY_MS = 86_400_000;

/** Monday-based week number. Day 0 (1 January 1970) was a Thursday, hence the + 3. */
export function weekIndexOf(date: Date): number {
  return Math.floor((Math.floor(date.getTime() / DAY_MS) + 3) / 7);
}

/** The Monday a week starts on, as YYYY-MM-DD. */
export function weekStartOf(index: number): string {
  return new Date((index * 7 - 3) * DAY_MS).toISOString().slice(0, 10);
}

/** The first week of the weekly challenge: Monday 21 December 2026. */
export const FIRST_WEEK = weekIndexOf(new Date(Date.UTC(2026, 11, 21)));

/** The week a YYYY-MM-DD Monday starts, or null for anything else. */
function parseWeekStart(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(ms)) return null;
  const index = weekIndexOf(new Date(ms));
  return weekStartOf(index) === value ? index : null;
}

export interface ChallengeWeek {
  readonly index: number;
  /** The week's Monday, as YYYY-MM-DD. */
  readonly start: string;
  /** False when a shared link opened an earlier week. */
  readonly isCurrent: boolean;
}

/**
 * The week a visitor plays: the `week` from a shared link when it names a real challenge week that
 * has already started, otherwise this week. `allowFuture` lets local development preview later weeks.
 */
export function resolveWeek(search: string, now: Date, allowFuture = false): ChallengeWeek {
  const current = Math.max(FIRST_WEEK, weekIndexOf(now));
  const asked = parseWeekStart(new URLSearchParams(search).get("week") ?? "");
  const usable = asked !== null && asked >= FIRST_WEEK && (allowFuture || asked <= current);
  const index = usable ? asked : current;
  return { index, start: weekStartOf(index), isCurrent: index === current };
}

const HOUR_MS = 3_600_000;

/**
 * When the next challenge week starts, as a duration ("in 4 days", "in 9 hours") so it reads true in
 * every time zone; a calendar word such as "tomorrow" would depend on where the visitor is.
 */
export function timeUntilNextWeek(now: Date): string {
  const next = Math.max(FIRST_WEEK, weekIndexOf(now)) + 1;
  const left = (next * 7 - 3) * DAY_MS - now.getTime();
  if (left < HOUR_MS) return "in less than an hour";
  if (left < 2 * DAY_MS) {
    const hours = Math.floor(left / HOUR_MS);
    return `in ${hours} hour${hours === 1 ? "" : "s"}`;
  }
  return `in ${Math.floor(left / DAY_MS)} days`;
}

/** "21 December" for a week's Monday. */
export function formatWeekStart(start: string): string {
  return new Date(`${start}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}
