import type { UserProfile } from "@/types/profile";

/**
 * The profile as the tutor should read it. Its instructions list the answer under the one word
 * "Savings", next to the goals, and with a bare amount there the model often took money the learner
 * already has for a target to reach. Said in words, the amount cannot be read that way.
 */
export function tutorProfile(profile: UserProfile): UserProfile {
  const saved = (profile.currentSavings ?? "").trim();
  if (!saved) return profile;
  return { ...profile, currentSavings: `${saved} (already saved so far, not a savings goal)` };
}
