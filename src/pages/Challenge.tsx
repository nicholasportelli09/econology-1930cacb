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
  DO_NOTHING,
  POT,
  assess,
  dateLabel,
  isComplete,
  runYear,
  shareMessage,
  stateAt,
  summarizePeriod,
  type Allocation,
  type DecisionKey,
  type Decisions,
  type DipChoice,
  type EmergencySource,
  type RateMove,
} from "@/features/challenge/model";
import { MUTED, PAGE, STEP_HEADING_ID } from "@/features/challenge/theme";

/** Visitors who arrive without a campaign link still count as challenge-sourced. */
const DEFAULT_CAMPAIGN = "?utm_source=money_challenge&utm_campaign=challenge_launch";
const SHARE_QUERY = "?utm_source=friend_share&utm_medium=referral&utm_campaign=challenge_launch";
const START_ALLOCATION: Allocation = { card: 0, cash: POT, savings: 0, fund: 0 };
const BENCHMARK = runYear(DO_NOTHING);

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

const EMPTY_DRAFTS: Drafts = { allocation: START_ALLOCATION, rateMoves: [], dip: null, emergency: null };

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

export default function Challenge() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const { user, isGuest } = useAuth();
  const signedIn = Boolean(user) || isGuest;
  const [stage, setStage] = useState<Stage>({ kind: "intro" });
  const [decisions, setDecisions] = useState<Decisions>({});
  const [drafts, setDrafts] = useState<Drafts>(EMPTY_DRAFTS);
  const [shareStatus, setShareStatus] = useState("");

  // Record the visit once and keep the first-touch campaign. Nothing the visitor chooses is sent.
  const viewed = useRef(false);
  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    if (!captureCampaign(search)) captureCampaign(DEFAULT_CAMPAIGN);
    void trackProduct("challenge_viewed");
  }, [search]);

  // Move keyboard and screen-reader focus to each new stage's heading.
  const stageId = stage.kind === "decide" ? stage.key : stage.kind;
  const firstStage = useRef(true);
  useEffect(() => {
    if (firstStage.current) {
      firstStage.current = false;
      return;
    }
    document.getElementById(STEP_HEADING_ID)?.focus();
  }, [stageId]);

  const key = stage.kind === "decide" ? stage.key : null;
  const committed = useMemo(() => runYear(decisions), [decisions]);
  const preview = useMemo(
    () => (key ? runYear({ ...decisions, ...draftDecision(key, drafts) }) : committed),
    [key, decisions, drafts, committed],
  );
  const assessment = useMemo(
    () => (stage.kind === "result" && isComplete(decisions) ? assess(decisions) : null),
    [stage.kind, decisions],
  );

  const month = stage.kind === "result" ? 12 : key ? CHECKPOINT[key] : 0;
  const panelTrace = assessment ? assessment.trace : preview;
  const snapshot = panelTrace.months[Math.min(month, panelTrace.months.length - 1)];
  const benchmark =
    stage.kind === "result" ? BENCHMARK.months : [...BENCHMARK.months.slice(0, month), stateAt(BENCHMARK, month)];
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
    setDrafts(EMPTY_DRAFTS);
    setShareStatus("");
    setStage({ kind: "decide", key: "allocation" });
  };

  const share = useCallback(async () => {
    if (!assessment) return;
    void trackProduct("challenge_share_clicked");
    const url = `${window.location.origin}/challenge${SHARE_QUERY}`;
    const text = shareMessage(assessment);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Rate Shock · Econology", text, url });
        setShareStatus("");
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShareStatus("Link copied. Paste it anywhere.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareStatus(`Copy this link to share it: ${url}`);
    }
  }, [assessment]);

  const lessonPath = assessment ? `/lesson/${assessment.conceptId}` : "/learn";
  const lessonHref = signedIn ? lessonPath : `/signup?next=${encodeURIComponent(lessonPath)}`;
  const loginHref = signedIn ? null : `/login?next=${encodeURIComponent(lessonPath)}`;
  const onLessonClick = () => {
    if (!signedIn) void trackProduct("challenge_signup_clicked");
  };

  const renderStep = (): ReactNode => {
    if (stage.kind === "intro") return <IntroStep onStart={start} />;
    if (stage.kind === "result") {
      return assessment ? (
        <ChallengeResult
          assessment={assessment}
          lessonHref={lessonHref}
          loginHref={loginHref}
          onLessonClick={onLessonClick}
          onShare={() => void share()}
          shareStatus={shareStatus}
          onReplay={replay}
        />
      ) : null;
    }
    if (stage.key === "allocation") {
      return (
        <AllocationStep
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
        title="Rate Shock: the 3-minute money challenge — Econology"
        description="It's January. You have $3,000 and a $1,200 card bill. Rates rise twice and shares slide. Make four decisions and see what your money is really worth by December. Free, no account needed."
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
        {stage.kind !== "intro" && <YearTrack month={month} label={trackLabel} />}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:gap-8">
          <div key={stageId} className="min-w-0 space-y-5">
            {renderStep()}
          </div>
          <aside aria-label="Your money" className="lg:sticky lg:top-6">
            <MoneyPanel snapshot={snapshot} path={panelTrace.months.slice(0, month + 1)} benchmark={benchmark} />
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
