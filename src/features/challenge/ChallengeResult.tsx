import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  Anchor,
  ArrowRight,
  BookOpen,
  CreditCard,
  Landmark,
  LineChart,
  LogOut,
  RotateCcw,
  Share2,
  ShoppingCart,
  TrendingUp,
  Umbrella,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import EconologyLogo from "@/components/EconologyLogo";
import { CONCEPT_BY_ID, DIMENSION_LABELS } from "@/data/conceptGraph";
import { PERSONA_TITLE, formatMoney, type Assessment, type PersonaId, type Scenario } from "./model";
import {
  benchmarkNotes,
  excerpt,
  focusReason,
  insightsFor,
  personaLine,
  verdictLine,
  type Insight,
} from "./story";
import {
  BODY,
  BORDER,
  CARD_SHADOW,
  DOWN,
  EASE_OUT,
  INK,
  MUTED,
  PAGE,
  PRIMARY_CLASS,
  SOFT,
  STEP_HEADING_ID,
  UP,
  VIOLET,
} from "./theme";

const PERSONA_ICON: Readonly<Record<PersonaId, LucideIcon>> = {
  "early-exit": LogOut,
  "card-carrier": CreditCard,
  "cash-keeper": Wallet,
  "thin-cushion": Umbrella,
  contrarian: TrendingUp,
  "steady-hand": Anchor,
};
const INSIGHT_ICON: Readonly<Record<Insight["id"], LucideIcon>> = {
  prices: ShoppingCart,
  rates: Landmark,
  markets: LineChart,
  bill: Wrench,
};
const TONE: Readonly<Record<Insight["tone"], { ink: string; wash: string }>> = {
  good: { ink: UP, wash: "hsl(150 60% 95%)" },
  cost: { ink: DOWN, wash: "hsl(0 80% 96%)" },
  neutral: { ink: BODY, wash: "hsl(240 20% 95%)" },
};
const CARD_STYLE = { borderColor: BORDER, boxShadow: CARD_SHADOW };

export interface ChallengeResultProps {
  readonly sc: Scenario;
  readonly assessment: Assessment;
  readonly lessonHref: string;
  /** Null when the visitor already has a session and goes straight to the lesson. */
  readonly loginHref: string | null;
  readonly onLessonClick: () => void;
  readonly onShare: () => void;
  readonly shareStatus: string;
  readonly onReplay: () => void;
  /** When the next weekly year starts, e.g. "A new year starts in 5 days."; null for a past week. */
  readonly nextYearNote: string | null;
}

export function ChallengeResult({
  sc,
  assessment,
  lessonHref,
  loginHref,
  onLessonClick,
  onShare,
  shareStatus,
  onReplay,
  nextYearNote,
}: ChallengeResultProps) {
  const reduce = useReducedMotion();
  const persona = { title: PERSONA_TITLE[assessment.persona], line: personaLine(sc, assessment.persona) };
  const notes = benchmarkNotes(sc);
  const PersonaIcon = PERSONA_ICON[assessment.persona];
  const concept = CONCEPT_BY_ID[assessment.conceptId];
  const alsoWorth = assessment.alsoWorth
    .map((id) => CONCEPT_BY_ID[id]?.title)
    .filter((title): title is string => Boolean(title));
  const enter = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.45, delay, ease: EASE_OUT },
        };
  const bars = [
    { label: "You", note: persona.title, value: assessment.finalReal, you: true },
    {
      label: "Balanced plan",
      note: notes.balanced,
      value: assessment.balancedReal,
      you: false,
    },
    { label: "Changing nothing", note: notes.nothing, value: assessment.doNothingReal, you: false },
  ];
  const longest = Math.max(...bars.map((bar) => bar.value), 1);

  return (
    <>
      <motion.section
        {...enter(0)}
        aria-labelledby={STEP_HEADING_ID}
        className="rounded-3xl border bg-white p-5 sm:p-7"
        style={CARD_STYLE}
      >
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: VIOLET }}>
          31 December · Your year
        </p>
        <div className="mt-3 flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl gradient-bg glow-shadow">
            <PersonaIcon size={20} className="text-primary-foreground" aria-hidden />
          </span>
          <h2
            id={STEP_HEADING_ID}
            tabIndex={-1}
            className="font-display text-3xl font-bold tracking-tight outline-none sm:text-4xl"
            style={{ color: INK }}
          >
            {persona.title}
          </h2>
        </div>
        <p className="mt-3 text-base leading-relaxed" style={{ color: BODY }}>
          {persona.line}
        </p>

        <div className="mt-6 rounded-2xl border p-4 sm:p-5" style={{ background: SOFT, borderColor: BORDER }}>
          <p className="text-xs font-semibold" style={{ color: BODY }}>
            Your net worth on 31 December, in January dollars
          </p>
          <p className="mt-1 font-display text-5xl font-bold tracking-tight tabular-nums" style={{ color: INK }}>
            {formatMoney(assessment.finalReal)}
          </p>
          <p className="mt-2 text-sm font-semibold" style={{ color: INK }}>
            {verdictLine(assessment)}
          </p>
          <ul className="mt-4 space-y-3">
            {bars.map((bar) => (
              <li key={bar.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold" style={{ color: INK }}>
                      {bar.label}
                    </span>
                    <span className="block text-xs sm:ml-2 sm:inline" style={{ color: MUTED }}>
                      {bar.note}
                    </span>
                  </span>
                  <span className="shrink-0 font-display font-bold tabular-nums" style={{ color: bar.you ? VIOLET : INK }}>
                    {formatMoney(bar.value)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full" style={{ background: "hsl(240 20% 91%)" }}>
                  <motion.div
                    className="h-full origin-left rounded-full"
                    style={{
                      width: `${Math.max(3, (bar.value / longest) * 100)}%`,
                      background: bar.you ? VIOLET : "hsl(240 14% 72%)",
                    }}
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.8, delay: 0.15, ease: EASE_OUT }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </motion.section>

      {concept && (
        <motion.section
          {...enter(0.08)}
          aria-labelledby="challenge-lesson-title"
          className="rounded-3xl border-2 bg-white p-5 glow-shadow sm:p-7"
          style={{ borderColor: VIOLET }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl gradient-bg">
              <BookOpen size={16} className="text-primary-foreground" aria-hidden />
            </span>
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: VIOLET }}>
              Your first lesson
            </p>
            <span
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{ background: "hsl(270 70% 97%)", color: "hsl(270 60% 42%)" }}
            >
              {DIMENSION_LABELS[concept.dimension]}
            </span>
          </div>
          <h3
            id="challenge-lesson-title"
            className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-[1.75rem]"
            style={{ color: INK }}
          >
            {concept.title}
          </h3>
          <p className="mt-2 text-base font-semibold leading-relaxed" style={{ color: INK }}>
            {focusReason(sc, assessment)}
          </p>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: BODY }}>
            {excerpt(concept.summary)}
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <Link to={lessonHref} onClick={onLessonClick} className={PRIMARY_CLASS}>
              {loginHref ? "Start this lesson free" : "Start this lesson"}
              <ArrowRight size={18} aria-hidden className="transition-transform group-hover:translate-x-1" />
            </Link>
            {loginHref && (
              <Link
                to={loginHref}
                className="text-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
              >
                I already have an account
              </Link>
            )}
          </div>
          {loginHref && (
            <p className="mt-3 text-xs" style={{ color: MUTED }}>
              Free account. The lesson opens as soon as you have signed up.
            </p>
          )}
          {alsoWorth.length > 0 && (
            <p className="mt-4 border-t pt-4 text-sm" style={{ borderColor: BORDER, color: BODY }}>
              Also worth a look:{" "}
              <span className="font-semibold" style={{ color: INK }}>
                {alsoWorth.join(", ")}
              </span>
            </p>
          )}
        </motion.section>
      )}

      <motion.section
        {...enter(0.16)}
        aria-labelledby="challenge-year-title"
        className="rounded-3xl border bg-white p-5 sm:p-7"
        style={CARD_STYLE}
      >
        <h3 id="challenge-year-title" className="font-display text-xl font-bold" style={{ color: INK }}>
          How your year played out
        </h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {insightsFor(sc, assessment).map((insight) => {
            const Icon = INSIGHT_ICON[insight.id];
            const tone = TONE[insight.tone];
            return (
              <li key={insight.id} className="rounded-2xl border p-4" style={{ borderColor: BORDER }}>
                <div className="flex items-center gap-2.5">
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-xl"
                    style={{ background: tone.wash, color: tone.ink }}
                  >
                    <Icon size={15} aria-hidden />
                  </span>
                  <p className="font-display text-[15px] font-semibold leading-snug" style={{ color: INK }}>
                    {insight.title}
                  </p>
                </div>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: BODY }}>
                  {insight.body}
                </p>
              </li>
            );
          })}
        </ul>
      </motion.section>

      <motion.section
        {...enter(0.24)}
        aria-labelledby="challenge-share-title"
        className="rounded-3xl border bg-white p-5 sm:p-7"
        style={CARD_STYLE}
      >
        <h3 id="challenge-share-title" className="font-display text-xl font-bold" style={{ color: INK }}>
          Challenge a friend
        </h3>
        <p className="mt-1 text-sm" style={{ color: BODY }}>
          Same year, same surprises. See who ends up with more.{nextYearNote ? ` ${nextYearNote}` : ""}
        </p>
        <div
          className="mt-4 flex items-center gap-4 rounded-2xl border p-4"
          style={{ background: PAGE, borderColor: BORDER }}
          aria-hidden
        >
          <EconologyLogo size={44} />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: VIOLET }}>
              {sc.story.title} · Econology
            </p>
            <p className="font-display text-lg font-bold" style={{ color: INK }}>
              {persona.title}
            </p>
            <p className="text-sm tabular-nums" style={{ color: BODY }}>
              {formatMoney(assessment.finalReal)} in real terms by December
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onShare}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[hsl(240_20%_88%)] bg-white px-5 py-3 font-display text-sm font-semibold transition-all hover:-translate-y-px hover:border-[hsl(270_60%_50%/0.45)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(270_60%_50%/0.4)]"
            style={{ color: INK }}
          >
            <Share2 size={16} aria-hidden />
            Share the challenge
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(270_60%_50%/0.4)]"
          >
            <RotateCcw size={15} aria-hidden />
            Play the year again
          </button>
        </div>
        <p role="status" className="mt-3 min-h-[1.25rem] break-words text-sm" style={{ color: BODY }}>
          {shareStatus}
        </p>
      </motion.section>
    </>
  );
}
