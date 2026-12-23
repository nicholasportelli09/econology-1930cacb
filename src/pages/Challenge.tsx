import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import EconologyLogo from "@/components/EconologyLogo";
import { Seo } from "@/components/Seo";
import { useAuth } from "@/contexts/AuthContext";
import { captureCampaign } from "@/lib/growthAttribution";
import { trackProduct } from "@/lib/productAnalytics";
import { ChallengeResult } from "@/features/challenge/ChallengeResult";
import { AllocationStep, DipStep, EmergencyStep, IntroStep, RateMovesStep } from "@/features/challenge/ChallengeSteps";
import { MoneyPanel, YearTrack } from "@/features/challenge/ChallengeVisuals";
import {
  CHECKPOINT,
  DECISION_ORDER,
  assess,
  dateLabel,
  doNothing,
  formatMoney,
  isComplete,
  runYear,
  stateAt,
  summarizePeriod,
  type Allocation,
  type DecisionKey,
  type Decisions,
  type DipChoice,
  type EmergencySource,
  type RateMove,
  type Scenario,
} from "@/features/challenge/model";
import { weeklyScenario } from "@/features/challenge/scenario";
import { shareMessage } from "@/features/challenge/story";
import { MUTED, PAGE, STEP_HEADING_ID } from "@/features/challenge/theme";
import { formatWeekStart, resolveWeek, timeUntilNextWeek, type ChallengeWeek } from "@/features/challenge/week";

/** Visitors who arrive without a campaign link still count as challenge-sourced. */
const DEFAULT_CAMPAIGN = "?utm_source=money_challenge&utm_campaign=challenge_launch";
const SHARE_QUERY = "?utm_source=friend_share&utm_medium=referral&utm_campaign=challenge_launch";

type Stage =
  | { readonly kind: "intro" }
  | { readonly kind: "decide"; readonly key: DecisionKey }
  | { readonly kind: "result" };

interface Drafts {
  readonly allocation: Allocation;
  readonly rateMoves: readonly RateMove[];
  readonly dip: DipChoice | null;
  readonly emergency: EmergencySource | null;
}

const emptyDrafts = (sc: Scenario): Drafts => ({
  allocation: { card: 0, cash: sc.pot, savings: 0, fund: 0 },
  rateMoves: [],
  dip: null,
  emergency: null,
});

/** The decision a stage would commit, or nothing while a choice is still missing. */
function draftDecision(key: DecisionKey, drafts: Drafts): Decisions {
  switch (key) {
    case "allocation":
      return { allocation: drafts.allocation };
    case "rateMoves":
      return { rateMoves: drafts.rateMoves };
    case "dip":
      return drafts.dip ? { dip: drafts.dip } : {};
    case "emergency":
      return drafts.emergency ? { emergency: drafts.emergency } : {};
    default:
      return {};
  }
}

/** This week's year, or the earlier week a shared link names. A new week starts a fresh game. */
export default function Challenge() {
  const { search } = useLocation();
  const week = useMemo(() => resolveWeek(search, new Date(), import.meta.env.DEV), [search]);

  // Record the visit once and keep the first-touch campaign. Nothing the visitor chooses is sent.
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    if (!captureCampaign(search)) captureCampaign(DEFAULT_CAMPAIGN);
    void trackProduct("challenge_viewed");
  }, [search]);

  // A switch to another week (e.g. from a friend's year to this week's) replaces the whole page,
  // so focus moves to the new year's title instead of being lost.
  const firstWeek = useRef(week.start);
  return <ChallengeYear key={week.start} week={week} focusOnMount={week.start !== firstWeek.current} />;
}

interface ChallengeYearProps {
  readonly week: ChallengeWeek;
  readonly focusOnMount: boolean;
}

function ChallengeYear({ week, focusOnMount }: ChallengeYearProps) {
  const navigate = useNavigate();
  const { user, isGuest } = useAuth();
  const signedIn = Boolean(user) || isGuest;
  const sc = useMemo(() => weeklyScenario(week.index), [week.index]);
  const benchmarkYear = useMemo(() => runYear(sc, doNothing(sc)), [sc]);
  const nextYearIn = useMemo(() => timeUntilNextWeek(new Date()), []);
  const [stage, setStage] = useState<Stage>({ kind: "intro" });
  const [decisions, setDecisions] = useState<Decisions>({});
  const [drafts, setDrafts] = useState<Drafts>(() => emptyDrafts(sc));
  const [shareStatus, setShareStatus] = useState("");

  // Move keyboard and screen-reader focus to each new stage's heading.
  const stageId = stage.kind === "decide" ? stage.key : stage.kind;
  useEffect(() => {
    if (focusOnMount) document.getElementById("challenge-title")?.focus();
  }, [focusOnMount]);
  const firstStage = useRef(true);
  useEffect(() => {
    if (firstStage.current) {
      firstStage.current = false;
      return;
    }
    document.getElementById(STEP_HEADING_ID)?.focus();
  }, [stageId]);

  const key = stage.kind === "decide" ? stage.key : null;
  const committed = useMemo(() => runYear(sc, decisions), [sc, decisions]);
  const preview = useMemo(
    () => (key ? runYear(sc, { ...decisions, ...draftDecision(key, drafts) }) : committed),
    [sc, key, decisions, drafts, committed],
  );
  const assessment = useMemo(
    () => (stage.kind === "result" && isComplete(decisions) ? assess(sc, decisions) : null),
    [sc, stage.kind, decisions],
  );

  const month = stage.kind === "result" ? 12 : key ? CHECKPOINT[key] : 0;
  const panelTrace = assessment ? assessment.trace : preview;
  const snapshot = panelTrace.months[Math.min(month, panelTrace.months.length - 1)];
  const benchmark =
    stage.kind === "result"
      ? benchmarkYear.months
      : [...benchmarkYear.months.slice(0, month), stateAt(benchmarkYear, month)];
  const stepIndex = key ? DECISION_ORDER.indexOf(key) : -1;
  const summary =
    key && stepIndex > 0 ? summarizePeriod(committed, CHECKPOINT[DECISION_ORDER[stepIndex - 1]], CHECKPOINT[key]) : null;
  const before = key ? stateAt(committed, CHECKPOINT[key]) : committed.months[0];

  const start = () => {
    void trackProduct("challenge_started");
    setStage({ kind: "decide", key: "allocation" });
  };

  const commit = (current: DecisionKey) => {
    const decision = draftDecision(current, drafts);
    if (Object.keys(decision).length === 0) return;
    setDecisions((made) => ({ ...made, ...decision }));
    const next = DECISION_ORDER[DECISION_ORDER.indexOf(current) + 1];
    if (next) {
      setStage({ kind: "decide", key: next });
      return;
    }
    setStage({ kind: "result" });
    void trackProduct("challenge_completed");
  };

  const replay = () => {
    setDecisions({});
    setDrafts(emptyDrafts(sc));
    setShareStatus("");
    setStage({ kind: "decide", key: "allocation" });
  };

  const share = useCallback(async () => {
    if (!assessment) return;
    void trackProduct("challenge_share_clicked");
    // The friend plays the same week's year, so their result compares with this one.
    const url = `${window.location.origin}/challenge${SHARE_QUERY}&week=${week.start}`;
    const text = shareMessage(sc, assessment);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: `${sc.story.title} · Econology`, text, url });
        setShareStatus("");
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShareStatus("Link copied. Paste it anywhere.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareStatus(`Copy this link to share it: ${url}`);
    }
  }, [assessment, sc, week.start]);

  const lessonPath = assessment ? `/lesson/${assessment.conceptId}` : "/learn";
  const lessonHref = signedIn ? lessonPath : `/signup?next=${encodeURIComponent(lessonPath)}`;
  const loginHref = signedIn ? null : `/login?next=${encodeURIComponent(lessonPath)}`;
  const onLessonClick = () => {
    if (!signedIn) void trackProduct("challenge_signup_clicked");
  };

  const renderStep = (): ReactNode => {
    if (stage.kind === "intro") return <IntroStep sc={sc} week={week} nextYearIn={nextYearIn} onStart={start} />;
    if (stage.kind === "result") {
      return assessment ? (
        <ChallengeResult
          sc={sc}
          assessment={assessment}
          lessonHref={lessonHref}
          loginHref={loginHref}
          onLessonClick={onLessonClick}
          onShare={() => void share()}
          shareStatus={shareStatus}
          onReplay={replay}
          nextYearNote={
            week.isCurrent ? `A new year starts ${nextYearIn}.` : null
          }
        />
      ) : null;
    }
    if (stage.key === "allocation") {
      return (
        <AllocationStep
          sc={sc}
          value={drafts.allocation}
          onChange={(allocation) => setDrafts((d) => ({ ...d, allocation }))}
          onSubmit={() => commit("allocation")}
        />
      );
    }
    if (!summary) return null;
    if (stage.key === "rateMoves") {
      return (
        <RateMovesStep
          sc={sc}
          before={before}
          summary={summary}
          value={drafts.rateMoves}
          onChange={(rateMoves) => setDrafts((d) => ({ ...d, rateMoves }))}
          onSubmit={() => commit("rateMoves")}
        />
      );
    }
    if (stage.key === "dip") {
      return (
        <DipStep
          sc={sc}
          before={before}
          summary={summary}
          value={drafts.dip}
          onChange={(dip) => setDrafts((d) => ({ ...d, dip }))}
          onSubmit={() => commit("dip")}
        />
      );
    }
    return (
      <EmergencyStep
        sc={sc}
        before={before}
        summary={summary}
        value={drafts.emergency}
        onChange={(emergency) => setDrafts((d) => ({ ...d, emergency }))}
        onSubmit={() => commit("emergency")}
      />
    );
  };

  const trackLabel =
    stage.kind === "result" ? "Year complete · 31 December" : `Decision ${stepIndex + 1} of 4 · ${dateLabel(month)}`;

  return (
    <div className="min-h-screen" style={{ background: PAGE }}>
      <Seo
        title={
          week.isCurrent
            ? `${sc.story.title}: this week's money challenge — Econology`
            : `${sc.story.title}: the money challenge from ${formatWeekStart(week.start)} — Econology`
        }
        description={`It's January. You have ${formatMoney(sc.pot)} and a ${formatMoney(sc.cardStart)} card bill. ${sc.story.tagline} Make four decisions and see what your money is really worth by December. A new year every Monday. Free, no account needed.`}
        path="/challenge"
        type="website"
      />

      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6" aria-label="Econology">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <EconologyLogo size={40} />
          <span className="font-display text-xl font-bold gradient-text">Econology</span>
        </Link>
        <button
          type="button"
          onClick={() => navigate(signedIn ? "/dashboard" : "/login")}
          className="rounded-xl px-5 py-2.5 text-sm font-semibold gradient-bg text-primary-foreground transition-all hover:opacity-90 hover:shadow-lg glow-shadow active:scale-[0.98]"
        >
          {signedIn ? "Go to Dashboard" : "Sign In"}
        </button>
      </nav>

      <div className="mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6">
        {stage.kind !== "intro" && <YearTrack title={sc.story.title} month={month} label={trackLabel} />}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:gap-8">
          <div key={stageId} className="min-w-0 space-y-5">
            {renderStep()}
          </div>
          <aside aria-label="Your money" className="lg:sticky lg:top-6">
            <MoneyPanel sc={sc} snapshot={snapshot} path={panelTrace.months.slice(0, month + 1)} benchmark={benchmark} />
          </aside>
        </div>
        <footer className="mt-12 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs" style={{ color: MUTED }}>
          <span>An illustrative economy. Not financial advice.</span>
          <Link to="/privacy" className="hover:underline">
            Privacy
          </Link>
          <Link to="/terms" className="hover:underline">
            Terms
          </Link>
        </footer>
      </div>
    </div>
  );
}
