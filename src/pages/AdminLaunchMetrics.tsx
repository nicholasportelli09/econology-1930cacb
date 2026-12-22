import { Navigate, Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Download, ArrowRight } from "lucide-react";

interface FunnelStep { step: string; count: number }
interface Metrics {
  new_accounts: number;
  placement_completed: number;
  lesson_started_users: number;
  activated_users: number;
  activation_rate: number;
  lessons_per_activated_user: number;
  watchlist_adopters: number;
  watchlist_adoption_rate: number;
  sessions_total: number;
  sessions_with_errors: number;
  crash_free_rate: number;
  d1_eligible: number;
  d1_returned: number;
  d1_retention_rate: number;
  d7_eligible: number;
  d7_returned: number;
  d7_retention_rate: number;
  funnel: FunnelStep[];
  top_pages: Array<{ path: string; views: number; visits: number }>;
  flows: Array<{ from: string; to: string; count: number }>;
  exit_pages: Array<{ path: string; count: number }>;
  features: Array<{ event: string; count: number; users: number; visits: number }>;
  top_errors: Array<{ message: string; route: string; count: number; last_seen: string }>;
  daily_signups: Array<{ date: string; count: number }>;
}

const PAGE_NAMES: Record<string, string> = {
  "/": "Landing page",
  "/login": "Log in",
  "/signup": "Sign up",
  "/verify-email": "Verify email",
  "/onboarding": "Placement quiz",
  "/quiz": "Placement quiz",
  "/placement": "Placement quiz (retake)",
  "/dashboard": "Dashboard",
  "/learn": "Learn",
  "/lesson/:id": "Lesson",
  "/tip/:id": "Deep dive article",
  "/market": "Market ideas",
  "/investment": "Investment detail",
  "/news": "News",
  "/ask": "Ask Ekon",
  "/progress": "Progress",
  "/settings": "Settings",
  "/budget": "Budget simulator",
  "/videos": "Videos",
  "/privacy": "Privacy policy",
  "/terms": "Terms of use",
  "/admin/launch-metrics": "Admin: analytics",
  "/admin/users": "Admin: users",
  "/oauth": "Connect an app",
  "/not-found": "Page not found",
};

const EVENT_NAMES: Record<string, string> = {
  signup_completed: "Signed up",
  onboarding_started: "Opened the placement quiz",
  onboarding_completed: "Finished onboarding",
  placement_completed: "Finished the placement quiz",
  lesson_started: "Opened a lesson",
  lesson_completed: "Completed a lesson",
  news_article_opened: "Read an article summary",
  original_source_opened: "Opened the original article",
  watchlist_ticker_added: "Added a ticker to the watchlist",
  ekon_message_sent: "Sent a message to Ekon",
  feedback_submitted: "Sent feedback",
  content_reported: "Reported content",
};

const pageName = (p: string) => PAGE_NAMES[p] ?? p;
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

function isoDaysAgo(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

function Card({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-3xl font-semibold mt-2">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

export default function AdminLaunchMetrics() {
  const { user, loading: authLoading } = useAuth();
  const [params, setParams] = useSearchParams();
  const fromParam = params.get("from");
  const toParam = params.get("to");
  const startDate = fromParam && DATE_RX.test(fromParam) ? fromParam : isoDaysAgo(30);
  const endDate = toParam && DATE_RX.test(toParam) ? toParam : isoDaysAgo(0);

  const setDate = (key: "from" | "to", value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });

  // Server-side role check (never trust a client flag).
  const adminQuery = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "admin")
        .maybeSingle();
      if (error) return false;
      return !!data;
    },
  });
  const isAdmin = adminQuery.data === true;

  const metricsQuery = useQuery({
    queryKey: ["launch-metrics", startDate, endDate],
    enabled: isAdmin,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("launch_metrics", { _start: startDate, _end: endDate });
      if (error) throw new Error(error.message);
      const m = data as unknown as Metrics;
      // Sign-ups are counted from real accounts in the funnel; older click
      // records of them were duplicated, so they are left out of feature use.
      return { ...m, features: m.features.filter((f) => f.event !== "signup_completed") };
    },
  });
  const metrics = metricsQuery.data;

  if (authLoading || (!!user && adminQuery.isLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  const exportCsv = () => {
    if (!metrics) return;
    const rows: Array<Array<string | number>> = [
      ["section", "item", "value", "extra"],
      ["range", "dates", `${startDate} to ${endDate}`, ""],
      ["summary", "new_accounts", metrics.new_accounts, ""],
      ["summary", "placement_completed", metrics.placement_completed, ""],
      ["summary", "lesson_started_users", metrics.lesson_started_users, ""],
      ["summary", "activated_users", metrics.activated_users, ""],
      ["summary", "activation_rate_pct", metrics.activation_rate, ""],
      ["summary", "d1_retention_rate_pct", metrics.d1_retention_rate, `${metrics.d1_returned} of ${metrics.d1_eligible}`],
      ["summary", "d7_retention_rate_pct", metrics.d7_retention_rate, `${metrics.d7_returned} of ${metrics.d7_eligible}`],
      ["summary", "lessons_per_activated_user", metrics.lessons_per_activated_user, ""],
      ["summary", "watchlist_adoption_rate_pct", metrics.watchlist_adoption_rate, `${metrics.watchlist_adopters} users`],
      ["summary", "visits", metrics.sessions_total, ""],
      ["summary", "crash_free_rate_pct", metrics.crash_free_rate, `${metrics.sessions_with_errors} visits with errors`],
      ...metrics.funnel.map((f) => ["funnel", f.step, f.count, ""]),
      ...metrics.top_pages.map((p) => ["page", pageName(p.path), p.views, `${p.visits} visits`]),
      ...metrics.flows.map((f) => ["flow", `${pageName(f.from)} -> ${pageName(f.to)}`, f.count, ""]),
      ...metrics.exit_pages.map((p) => ["exit_page", pageName(p.path), p.count, ""]),
      ...metrics.features.map((f) => ["feature", EVENT_NAMES[f.event] ?? f.event, f.count, `${f.users} users`]),
      ...metrics.top_errors.map((e) => ["error", e.message, e.count, e.route]),
      ...metrics.daily_signups.map((d) => ["daily_signups", d.date, d.count, ""]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `econology-analytics_${startDate}_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const funnelMax = metrics ? Math.max(1, ...metrics.funnel.map((f) => f.count)) : 1;
  const updatedAt = metricsQuery.dataUpdatedAt
    ? new Date(metricsQuery.dataUpdatedAt).toLocaleTimeString()
    : null;

  return (
    <div className="min-h-screen bg-background p-4 sm:p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-end gap-4 justify-between">
          <div>
            <h1 className="text-3xl font-bold">Analytics &amp; user flow</h1>
            <p className="text-sm text-muted-foreground">
              Totals only, no individual people.{" "}
              <Link to="/admin/users" className="text-primary underline underline-offset-2">
                View users
              </Link>
            </p>
            <p className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Live, updates every minute{updatedAt ? ` · last updated ${updatedAt}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="block text-xs text-muted-foreground mb-1">Signed up from</span>
              <input
                type="date"
                value={startDate}
                max={endDate}
                onChange={(e) => setDate("from", e.target.value)}
                className="px-3 py-2 rounded-md border bg-background"
              />
            </label>
            <label className="text-sm">
              <span className="block text-xs text-muted-foreground mb-1">To</span>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setDate("to", e.target.value)}
                className="px-3 py-2 rounded-md border bg-background"
              />
            </label>
            <button
              onClick={() => void metricsQuery.refetch()}
              disabled={metricsQuery.isFetching}
              className="px-4 py-2 rounded-md gradient-bg text-primary-foreground text-sm font-semibold disabled:opacity-50"
            >
              {metricsQuery.isFetching ? "Loading…" : "Refresh"}
            </button>
            <button
              onClick={exportCsv}
              disabled={!metrics}
              className="flex items-center gap-2 px-4 py-2 rounded-md border text-sm font-semibold disabled:opacity-50"
            >
              <Download size={16} /> CSV
            </button>
          </div>
        </header>

        {metricsQuery.isError && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 text-destructive p-4 text-sm">
            Could not load the numbers: {(metricsQuery.error as Error).message}
          </div>
        )}

        {metricsQuery.isLoading && (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}

        {metrics && (
          <>
            <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card label="New accounts" value={metrics.new_accounts} sub="signed up in this period" />
              <Card
                label="Activation rate"
                value={`${metrics.activation_rate}%`}
                sub={`${metrics.activated_users} completed a first lesson`}
              />
              <Card
                label="Day 1 retention"
                value={`${metrics.d1_retention_rate}%`}
                sub={`${metrics.d1_returned} of ${metrics.d1_eligible} came back the next day`}
              />
              <Card
                label="Week 1 retention"
                value={`${metrics.d7_retention_rate}%`}
                sub={`${metrics.d7_returned} of ${metrics.d7_eligible} came back within 7 days`}
              />
              <Card label="Lessons per active learner" value={metrics.lessons_per_activated_user} />
              <Card
                label="Watchlist adoption"
                value={`${metrics.watchlist_adoption_rate}%`}
                sub={`${metrics.watchlist_adopters} added a ticker`}
              />
              <Card label="Visits" value={metrics.sessions_total} sub="including people who never signed up" />
              <Card
                label="Crash-free visits"
                value={`${metrics.crash_free_rate}%`}
                sub={`${metrics.sessions_with_errors} visits hit an error`}
              />
            </section>

            <Panel
              title="User flow"
              hint="How far people get, step by step. The percentage is how many made it from the step before."
            >
              <ol className="space-y-3" data-testid="funnel">
                {metrics.funnel.map((f, i) => {
                  const prev = i > 0 ? metrics.funnel[i - 1].count : null;
                  const pct = prev && prev > 0 ? Math.round((f.count * 100) / prev) : null;
                  return (
                    <li key={f.step} data-testid="funnel-step">
                      <div className="flex items-baseline justify-between gap-3 text-sm mb-1">
                        <span className="font-medium">{f.step}</span>
                        <span className="font-mono">
                          {f.count}
                          {pct !== null && (
                            <span className="ml-2 text-xs text-muted-foreground">{pct}% of previous</span>
                          )}
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full gradient-bg"
                          style={{ width: `${Math.max(f.count > 0 ? 2 : 0, (f.count * 100) / funnelMax)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Panel>

            <div className="grid md:grid-cols-2 gap-6">
              <Panel title="Most viewed pages" hint="Page views recorded in this period.">
                {metrics.top_pages.length === 0 ? (
                  <Empty>No page views recorded yet. They start counting from today's update.</Empty>
                ) : (
                  <ul className="text-sm divide-y">
                    {metrics.top_pages.map((p) => (
                      <li key={p.path} className="flex justify-between gap-3 py-1.5">
                        <span>{pageName(p.path)}</span>
                        <span className="font-mono text-muted-foreground">
                          {p.views} views · {p.visits} visits
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Where people go next" hint="The most common moves from one page to another.">
                {metrics.flows.length === 0 ? (
                  <Empty>No page-to-page moves recorded yet.</Empty>
                ) : (
                  <ul className="text-sm divide-y">
                    {metrics.flows.map((f) => (
                      <li key={`${f.from}>${f.to}`} className="flex justify-between gap-3 py-1.5">
                        <span className="flex items-center gap-1.5 flex-wrap">
                          {pageName(f.from)} <ArrowRight size={12} className="text-muted-foreground" /> {pageName(f.to)}
                        </span>
                        <span className="font-mono text-muted-foreground">{f.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Where visits end" hint="The last page people saw before leaving.">
                {metrics.exit_pages.length === 0 ? (
                  <Empty>No visits recorded yet.</Empty>
                ) : (
                  <ul className="text-sm divide-y">
                    {metrics.exit_pages.map((p) => (
                      <li key={p.path} className="flex justify-between gap-3 py-1.5">
                        <span>{pageName(p.path)}</span>
                        <span className="font-mono text-muted-foreground">{p.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Feature use" hint="What people actually did in this period.">
                {metrics.features.length === 0 ? (
                  <Empty>No actions recorded in this period.</Empty>
                ) : (
                  <ul className="text-sm divide-y">
                    {metrics.features.map((f) => (
                      <li key={f.event} className="flex justify-between gap-3 py-1.5">
                        <span>{EVENT_NAMES[f.event] ?? f.event}</span>
                        <span className="font-mono text-muted-foreground">
                          {f.count} times · {f.users} users
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <Panel title="Daily sign-ups">
                {metrics.daily_signups.length === 0 ? (
                  <Empty>No sign-ups in this period.</Empty>
                ) : (
                  <ul className="text-sm divide-y">
                    {metrics.daily_signups.map((d) => (
                      <li key={d.date} className="flex justify-between py-1.5">
                        <span>{d.date}</span>
                        <span className="font-mono">{d.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Most frequent errors" hint="Problems the app ran into for visitors.">
                {metrics.top_errors.length === 0 ? (
                  <Empty>No errors in this period.</Empty>
                ) : (
                  <ul className="text-sm divide-y">
                    {metrics.top_errors.map((e) => (
                      <li key={`${e.message}|${e.route}`} className="py-1.5">
                        <div className="flex justify-between gap-3">
                          <span className="break-words min-w-0">{e.message}</span>
                          <span className="font-mono text-muted-foreground shrink-0">{e.count}×</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {e.route ? `${pageName(e.route)} · ` : ""}last seen {new Date(e.last_seen).toLocaleDateString()}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
