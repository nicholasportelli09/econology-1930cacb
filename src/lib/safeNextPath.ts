const BACKSLASH = 0x5c;
const FIRST_PRINTABLE = 0x20;
const DELETE = 0x7f;

/**
 * Browsers read a backslash as a slash and drop tabs and newlines inside a URL, so "/\evil.example"
 * or "/<tab>/evil.example" leave the site even though they start with one "/".
 */
function hasUnsafeCharacter(raw: string): boolean {
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code === BACKSLASH || code < FIRST_PRINTABLE || code === DELETE) return true;
  }
  return false;
}

/** "//host" is a link to another site, whether it was written that way or "/..//host" became it. */
const leavesSite = (path: string): boolean => !path.startsWith("/") || path.startsWith("//");

/**
 * The `next=` page to open after signing in, only when it stays on this site: a path that starts
 * with a single "/", has no backslash or control character, and still names a path on this origin
 * once the browser has resolved it. Anything else gives null, so a crafted link cannot send a new
 * account to another site.
 */
export function safeNextPath(raw: string | null, origin: string = window.location.origin): string | null {
  if (!raw || leavesSite(raw) || hasUnsafeCharacter(raw)) return null;
  try {
    const url = new URL(raw, origin);
    if (url.origin !== new URL(origin).origin) return null;
    const path = `${url.pathname}${url.search}${url.hash}`;
    return leavesSite(path) ? null : path;
  } catch {
    return null;
  }
}

/** Where the link in the confirmation e-mail opens the app: the page asked for, else the placement quiz. */
export function confirmedEmailUrl(nextPath: string | null, origin: string = window.location.origin): string {
  return `${origin}${nextPath ?? "/onboarding"}`;
}

/**
 * A path the way React Router matches it: decoded, lower case and without a trailing slash, so
 * "/Verify-Email/" and "/verify%2Demail" count as the "/verify-email" page they render.
 */
export function routePath(pathname: string): string {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // A malformed escape: match on the path as written.
  }
  const lower = decoded.toLowerCase();
  return lower.length > 1 && lower.endsWith("/") ? lower.slice(0, -1) : lower;
}
