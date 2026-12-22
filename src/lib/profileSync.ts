import { supabase } from "@/integrations/supabase/client";
import type { UserProfile } from "@/types/profile";

const PROFILE_KEY = "econology_profile";

/**
 * The profile a person fills in under Settings lives in the browser for fast
 * reads; these helpers keep a copy on their account so it follows them to
 * another device or browser.
 */
export function storeProfileLocally(profile: unknown): boolean {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) return false;
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

/** Save the profile to the signed-in account. Returns false when nothing was saved. */
export async function saveProfileToCloud(userId: string, profile: UserProfile): Promise<boolean> {
  const { data, error } = await supabase
    .from("literacy_profiles")
    .update({ onboarding: JSON.parse(JSON.stringify(profile)) })
    .eq("user_id", userId)
    .select("user_id");
  return !error && (data?.length ?? 0) > 0;
}

/** On a browser with no saved profile, bring it back from the account (at most ~4s). */
export async function restoreProfileFromCloud(userId: string): Promise<void> {
  try {
    if (localStorage.getItem(PROFILE_KEY)) return;
  } catch {
    return;
  }
  const load = supabase
    .from("literacy_profiles")
    .select("onboarding")
    .eq("user_id", userId)
    .maybeSingle()
    .then(({ data }) => {
      if (data?.onboarding) storeProfileLocally(data.onboarding);
    });
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 4000));
  try {
    await Promise.race([load, timeout]);
  } catch {
    /* offline: keep defaults */
  }
}
