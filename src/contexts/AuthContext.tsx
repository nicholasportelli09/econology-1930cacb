import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { routePath, safeNextPath } from "@/lib/safeNextPath";
import type { User, Session } from "@supabase/supabase-js";
import { identifyUser, resetAnalytics, track } from "@/lib/analytics";
import { setAnalyticsUser, trackProduct, newSession } from "@/lib/productAnalytics";
import { clearCampaign } from "@/lib/growthAttribution";
import { restoreProfileFromCloud, storeProfileLocally } from "@/lib/profileSync";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isGuest: boolean;
  loading: boolean;
  signOut: () => Promise<void>;
  enterGuestMode: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isGuest, setIsGuest] = useState(() => localStorage.getItem("econology_guest") === "true");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isInitialLoad = true;
    let mounted = true;

    // End the first full-screen load once. A signed-in person on a browser
    // with no saved profile gets it restored from their account first, so the
    // app opens with their name and preferences instead of the defaults.
    const finishInitialLoad = (u: User | null) => {
      if (!isInitialLoad) return;
      isInitialLoad = false;
      if (!u) {
        setLoading(false);
        return;
      }
      void restoreProfileFromCloud(u.id).finally(() => {
        if (mounted) setLoading(false);
      });
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setIsGuest(false);
        localStorage.removeItem("econology_guest");
        setAnalyticsUser(session.user.id);
        identifyUser(session.user.id, {
          email: session.user.email ?? undefined,
          provider:
            (session.user.app_metadata as { provider?: string } | undefined)?.provider ?? "email",
          created_at: session.user.created_at,
        });
      }
      if (event === "SIGNED_OUT") {
        resetAnalytics();
        setAnalyticsUser(null);
        newSession();
        clearCampaign();
      }
      // Only flip loading off on the very first event to avoid re-showing the
      // full-screen loader (which causes a flicker) on subsequent token refreshes.
      finishInitialLoad(session?.user ?? null);

      // Soft-redirect on fresh sign-in from auth pages only.
      if (event === "SIGNED_IN" && session?.user) {
        // Notify admin once per new user. We treat "new" as
        // created_at within ~2 minutes of last_sign_in_at, and use a
        // localStorage guard so token refreshes don't re-fire.
        try {
          const u = session.user;
          const created = u.created_at ? new Date(u.created_at).getTime() : 0;
          const lastSignIn = u.last_sign_in_at ? new Date(u.last_sign_in_at).getTime() : Date.now();
          const isFresh = created > 0 && Math.abs(lastSignIn - created) < 120_000;
          const guardKey = `econology_signup_notified_${u.id}`;
          const provider =
            (u.app_metadata as { provider?: string } | undefined)?.provider ||
            (u.identities?.[0] as { provider?: string } | undefined)?.provider ||
            "email";
          // SIGNED_IN also fires on token refresh and tab focus: count one
          // sign-in per visit and one sign-up per account.
          const loginKey = `econology_login_tracked_${u.id}`;
          if (!sessionStorage.getItem(loginKey)) {
            sessionStorage.setItem(loginKey, "1");
            track("login_completed", { userId: u.id, provider, fresh: isFresh });
          }
          if (isFresh && !localStorage.getItem(guardKey)) {
            localStorage.setItem(guardKey, "1");
            track("signup_completed", { userId: u.id, provider });
            void trackProduct("signup_completed", { provider });
            // Fire-and-forget — don't block the redirect.
            supabase.functions
              .invoke("send-transactional-email", {
                body: {
                  templateName: "new-signup",
                  templateData: {
                    email: u.email ?? "(no email)",
                    userId: u.id,
                    signedUpAt: u.created_at ?? new Date().toISOString(),
                    provider,
                  },
                },
              })
              .catch((err) => console.warn("signup notify failed", err));
          }
        } catch (err) {
          console.warn("signup notify error", err);
        }

        // Match the page the way the router does, so /Verify-Email counts as /verify-email.
        const currentPath = routePath(window.location.pathname);
        if (currentPath === "/login" || currentPath === "/signup" || currentPath === "/verify-email") {
          // Preserve ?next=<relative path> so OAuth consent (or other
          // deep links) can round-trip through sign-in.
          const params = new URLSearchParams(window.location.search);
          const rawNext = params.get("next");
          const safeNext = safeNextPath(rawNext);

          // Determine whether this returning user has already completed the
          // placement/onboarding. Check the DB (source of truth) so we don't
          // force them through it again on a new device/browser where
          // localStorage is empty. Fall back to legacy localStorage flags.
          const hasLocalProfile =
            !!localStorage.getItem("econology_profile") ||
            localStorage.getItem("econology_placement_done") === "true";

          // Move on only after React has stored the signed-in user. A protected page drawn before
          // that sees no user and sends the visitor straight back to /login, leaving them there.
          const redirect = (target: string) => {
            window.setTimeout(() => {
              window.history.replaceState({}, "", target);
              window.dispatchEvent(new PopStateEvent("popstate"));
            }, 0);
          };

          if (safeNext) {
            redirect(safeNext);
          } else if (hasLocalProfile) {
            redirect("/dashboard");
          } else {
            // Query literacy_profiles to see if they've completed placement before.
            supabase
              .from("literacy_profiles")
              .select("user_id, onboarding")
              .eq("user_id", session.user.id)
              .maybeSingle()
              .then(({ data }) => {
                if (data) {
                  localStorage.setItem("econology_placement_done", "true");
                  if (data.onboarding) storeProfileLocally(data.onboarding);
                  redirect("/dashboard");
                } else {
                  redirect("/onboarding");
                }
              });
          }
        }
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setSession(session);
      setUser(session?.user ?? null);
      finishInitialLoad(session?.user ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsGuest(false);
    localStorage.removeItem("econology_guest");
  };

  const enterGuestMode = () => {
    setIsGuest(true);
    localStorage.setItem("econology_guest", "true");
  };

  return (
    <AuthContext.Provider value={{ user, session, isGuest, loading, signOut, enterGuestMode }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
