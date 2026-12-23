import { lazy, type ComponentType, type LazyExoticComponent } from "react";

const RELOADED_KEY = "econology_chunk_reloaded";

function readFlag(): string | null {
  try {
    return window.sessionStorage.getItem(RELOADED_KEY);
  } catch {
    return "storage unavailable";
  }
}

/** True when the change was stored; without storage there is no safe way to reload only once. */
function writeFlag(value: string | null): boolean {
  try {
    if (value === null) window.sessionStorage.removeItem(RELOADED_KEY);
    else window.sessionStorage.setItem(RELOADED_KEY, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Load a page's code. A tab opened before a newer deployment asks for a file that deployment no
 * longer has; reload the page once to pick up the new files. A second failure in the same tab is
 * thrown, so the error boundary shows it as before and the page never reloads in a loop.
 */
export async function loadOrReload<T>(load: () => Promise<T>, reload: () => void = () => window.location.reload()): Promise<T> {
  try {
    const loaded = await load();
    writeFlag(null);
    return loaded;
  } catch (error) {
    if (readFlag() !== null) throw error;
    // Reload only once the flag is really stored (storage can be readable but full), so a page whose
    // code keeps failing goes to the error boundary instead of reloading forever.
    if (!writeFlag("1") || readFlag() !== "1") throw error;
    reload();
    return new Promise<T>(() => {});
  }
}

/** React.lazy that survives a deployment replacing the page's code while a tab is open. */
export function lazyWithReload<T extends ComponentType<unknown>>(load: () => Promise<{ default: T }>): LazyExoticComponent<T> {
  return lazy(() => loadOrReload(load));
}
