import type { ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Choice, PrimaryButton, StepShell } from "./ChallengeUi";
import {
  DUST,
  cardApr,
  dateLabel,
  formatMoney,
  formatSigned,
  formatSignedPct,
  fundPrice,
  savingsRate,
  type Allocation,
  type DipChoice,
  type EmergencySource,
  type PeriodSummary,
  type RateMove,
  type Scenario,
  type Snapshot,
} from "./model";
import {
  aprilExplain,
  aprilHeadline,
  aprilLede,
  fundStory,
  julyHeadline,
  julyLede,
  septemberHeadline,
  septemberLede,
  septemberShares,
} from "./story";
import { BODY, BORDER, BUCKET_COLOR, CARD_SHADOW, DOWN, INK, MUTED, SOFT, UP, VIOLET } from "./theme";
import { formatWeekStart, type ChallengeWeek } from "./week";

const Lede = ({ children }: { readonly children: ReactNode }) => (
  <p className="text-[15px] leading-relaxed" style={{ color: BODY }}>
    {children}
  </p>
);

const Legend = ({ children }: { readonly children: ReactNode }) => (
  <legend className="font-display text-lg font-semibold" style={{ color: INK }}>
    {children}
  </legend>
);

// ─── Intro ───────────────────────────────────────────────────────────────────

const MOMENT_DATES = ["1 January", "1 April", "1 July", "1 September"] as const;

/** "Rate <accent>Shock</accent>": the title with its last word in the brand accent. */
function AccentTitle({ title }: { readonly title: string }) {
  const split = title.lastIndexOf(" ");
  if (split < 0) return <span className="gradient-text">{title}</span>;
  return (
    <>
      {title.slice(0, split)} <span className="gradient-text">{title.slice(split + 1)}</span>
    </>
  );
}

interface IntroStepProps {
  readonly sc: Scenario;
  readonly week: ChallengeWeek;
  /** Days until next Monday's year, for the current week. */
  readonly daysLeft: number;
  readonly onStart: () => void;
}

export function IntroStep({ sc, week, daysLeft, onStart }: IntroStepProps) {
  const moments = [`Split your ${formatMoney(sc.pot)}`, ...sc.story.moments];
  const weekLabel = formatWeekStart(week.start);
  return (
    <section
      aria-labelledby="challenge-title"
      className="rounded-3xl border bg-white p-6 sm:p-9"
      style={{ borderColor: BORDER, boxShadow: CARD_SHADOW }}
    >
      <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: VIOLET }}>
        {week.isCurrent ? "This week's money challenge" : `The money challenge from ${weekLabel}`} · about 3 minutes
      </p>
      <h1
        id="challenge-title"
        className="mt-3 font-display text-5xl font-bold leading-[0.95] tracking-tight sm:text-6xl"
        style={{ color: INK }}
      >
        <AccentTitle title={sc.story.title} />
      </h1>
      <p className="mt-5 max-w-xl text-base leading-relaxed sm:text-lg" style={{ color: BODY }}>
        It&apos;s 1 January. You have <strong style={{ color: INK }}>{formatMoney(sc.pot)}</strong> in a current
        account and <strong style={{ color: INK }}>{formatMoney(sc.cardStart)}</strong> on a credit card.{" "}
        {sc.story.tagline}
      </p>
      <p className="mt-3 max-w-xl text-base leading-relaxed" style={{ color: BODY }}>
        Make four decisions. We play the year forward and show what your money is really worth by December, after
        inflation.
      </p>
      <ol className="mt-6 grid gap-2 sm:grid-cols-2">
        {moments.map((text, i) => (
          <li
            key={MOMENT_DATES[i]}
            className="flex items-center gap-3 rounded-2xl border px-3.5 py-3"
            style={{ borderColor: BORDER, background: SOFT }}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl gradient-bg font-display text-sm font-bold text-primary-foreground">
              {i + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-wider" style={{ color: VIOLET }}>
                {MOMENT_DATES[i]}
              </span>
              <span className="block text-sm font-semibold" style={{ color: INK }}>
                {text}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <PrimaryButton onClick={onStart}>Start in January</PrimaryButton>
        <p className="text-center text-xs leading-relaxed sm:text-left" style={{ color: MUTED }}>
          No account needed. Your choices stay in this browser.
        </p>
      </div>
      <p className="mt-6 border-t pt-4 text-xs leading-relaxed" style={{ borderColor: BORDER, color: MUTED }}>
        {week.isCurrent ? (
          <>
            A new year every Monday: the next one starts {daysLeft === 1 ? "tomorrow" : `in ${daysLeft} days`}.{" "}
          </>
        ) : (
          <>
            A friend shared this year. This week&apos;s is different:{" "}
            <Link to="/challenge" className="font-semibold text-primary underline-offset-4 hover:underline">
              play this week&apos;s year
            </Link>
            .{" "}
          </>
        )}
        An illustrative economy to learn from, not a forecast or financial advice.
      </p>
    </section>
  );
}

// ─── Decision 1: January split ───────────────────────────────────────────────

type MovableBucket = "card" | "savings" | "fund";

interface MovableRow {
  readonly key: MovableBucket;
  readonly title: string;
  readonly detail: string;
  readonly max: number;
}

const movableRows = (sc: Scenario): readonly MovableRow[] => [
  {
    key: "card",
    title: "Pay off the credit card",
    detail: `Clears debt charging ${cardApr(sc, 1)}% a year.`,
    max: sc.cardStart,
  },
  {
    key: "savings",
    title: "High-yield savings",
    detail: `Pays ${savingsRate(sc, 1)}% now and follows interest rates. Withdraw any time.`,
    max: sc.pot,
  },
  {
    key: "fund",
    title: "Index fund",
    detail: "Owns a slice of hundreds of companies. Can rise or fall in any month.",
    max: sc.pot,
  },
];
const CHIP_ORDER = ["card", "savings", "fund", "cash"] as const;

interface StepperButtonProps {
  readonly label: string;
  readonly disabled: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}

function StepperButton({ label, disabled, onClick, children }: StepperButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-xl border border-[hsl(240_20%_88%)] bg-white transition-all hover:border-[hsl(270_60%_50%/0.5)] hover:bg-[hsl(270_70%_98%)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[hsl(240_20%_88%)] disabled:hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(270_60%_50%/0.4)]"
      style={{ color: INK }}
    >
      {children}
    </button>
  );
}

interface AllocationRowProps {
  readonly color: string;
  readonly title: string;
  readonly detail: string;
  readonly amount: number;
  readonly children?: ReactNode;
}

function AllocationRow({ color, title, detail, amount, children }: AllocationRowProps) {
  return (
    <li
      className="grid grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-2xl border p-3.5 sm:p-4"
      style={{ borderColor: BORDER }}
    >
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden />
      <p className="font-display text-[15px] font-semibold leading-snug" style={{ color: INK }}>
        {title}
      </p>
      <output
        className="text-right font-display text-base font-bold tabular-nums"
        style={{ color: INK }}
        aria-live="polite"
        aria-label={`${title}: ${formatMoney(amount)}`}
      >
        {formatMoney(amount)}
      </output>
      <span aria-hidden />
      <p className="text-xs leading-relaxed sm:text-sm" style={{ color: BODY }}>
        {detail}
      </p>
      <div className="flex items-center justify-end gap-1.5">{children}</div>
    </li>
  );
}

interface AllocationStepProps {
  readonly sc: Scenario;
  readonly value: Allocation;
  readonly onChange: (allocation: Allocation) => void;
  readonly onSubmit: () => void;
}

export function AllocationStep({ sc, value, onChange, onSubmit }: AllocationStepProps) {
  const chip = sc.chip;
  const step = formatMoney(chip);
  const move = (key: MovableBucket, delta: number, max: number) => {
    const amount = value[key] + delta;
    const cash = value.cash - delta;
    if (amount < 0 || cash < 0 || amount > max) return;
    onChange({ ...value, [key]: amount, cash });
  };
  const chips = CHIP_ORDER.flatMap((key) => Array.from({ length: value[key] / chip }, () => key));
  const split = `${formatMoney(value.card)} to the card, ${formatMoney(value.savings)} to savings, ${formatMoney(value.fund)} to the fund, ${formatMoney(value.cash)} left in the current account`;

  return (
    <StepShell kicker="1 January · Decision 1 of 4" title={`Where does your ${formatMoney(sc.pot)} go?`}>
      <Lede>
        Move it in {step} steps. Anything you don&apos;t move stays in your current account, which pays 0%.
      </Lede>
      <div className="mt-4 flex gap-1" role="img" aria-label={`Your split: ${split}`}>
        {chips.map((key, i) => (
          <span
            key={i}
            className="h-3 flex-1 rounded-[4px] transition-colors duration-300"
            style={{ background: BUCKET_COLOR[key] }}
          />
        ))}
      </div>
      <ul className="mt-4 space-y-2.5">
        {movableRows(sc).map((bucket) => (
          <AllocationRow
            key={bucket.key}
            color={BUCKET_COLOR[bucket.key]}
            title={bucket.title}
            detail={bucket.detail}
            amount={value[bucket.key]}
          >
            <StepperButton
              label={`Move ${step} out of ${bucket.title}`}
              disabled={value[bucket.key] <= 0}
              onClick={() => move(bucket.key, -chip, bucket.max)}
            >
              <Minus size={16} aria-hidden />
            </StepperButton>
            <StepperButton
              label={`Move ${step} into ${bucket.title}`}
              disabled={value.cash < chip || value[bucket.key] >= bucket.max}
              onClick={() => move(bucket.key, chip, bucket.max)}
            >
              <Plus size={16} aria-hidden />
            </StepperButton>
          </AllocationRow>
        ))}
        <AllocationRow
          color={BUCKET_COLOR.cash}
          title="Current account"
          detail="Pays 0%. Whatever you don't move stays here."
          amount={value.cash}
        />
      </ul>
      <div className="mt-6">
        <PrimaryButton onClick={onSubmit}>Lock in January</PrimaryButton>
      </div>
    </StepShell>
  );
}

// ─── What happened since the last decision ──────────────────────────────────

interface PeriodLine {
  readonly label: string;
  readonly value: number;
}

function periodLines(s: PeriodSummary): PeriodLine[] {
  const candidates: (PeriodLine | null)[] = [
    s.cardInterest > 0.5 ? { label: "Card interest charged", value: -s.cardInterest } : null,
    s.savingsInterest > 0.5 ? { label: "Savings interest earned", value: s.savingsInterest } : null,
    s.heldFund ? { label: "Index fund", value: s.fundGain } : null,
    s.cashLossReal > 0.5 ? { label: "Idle cash lost to inflation", value: -s.cashLossReal } : null,
    { label: "Your real net worth", value: s.realNetWorthChange },
  ];
  return candidates.filter((line): line is PeriodLine => line !== null);
}

interface ConsequenceProps {
  readonly summary: PeriodSummary;
  readonly explain: string;
}

/** The visitor's own results since their last decision, with the reason behind them. */
function Consequence({ summary, explain }: ConsequenceProps) {
  return (
    <section
      aria-label={`What happened since ${dateLabel(summary.from)}`}
      className="mt-4 rounded-2xl border p-4 sm:p-5"
      style={{ background: SOFT, borderColor: BORDER }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: BODY }}>
          Since {dateLabel(summary.from)}
        </p>
        <p className="text-xs font-semibold" style={{ color: BODY }}>
          Prices +{summary.inflation.toFixed(1)}%
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 [&>*:last-child:nth-child(odd)]:col-span-2">
        {periodLines(summary).map((line) => (
          <div key={line.label} className="rounded-xl border bg-white px-3 py-2.5" style={{ borderColor: BORDER }}>
            <dt className="text-[11px] font-semibold leading-tight" style={{ color: BODY }}>
              {line.label}
            </dt>
            <dd
              className="mt-0.5 font-display text-lg font-bold tabular-nums"
              style={{ color: Math.round(line.value) === 0 ? INK : line.value > 0 ? UP : DOWN }}
            >
              {formatSigned(line.value)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm leading-relaxed" style={{ color: BODY }}>
        {explain}
      </p>
    </section>
  );
}

// ─── Decision 2: rates rise ──────────────────────────────────────────────────

interface StepProps<T> {
  readonly sc: Scenario;
  readonly before: Snapshot;
  readonly summary: PeriodSummary;
  readonly value: T;
  readonly onChange: (value: Exclude<T, null>) => void;
  readonly onSubmit: () => void;
}

interface Option<T extends string> {
  readonly value: T;
  readonly title: string;
  readonly detail: string;
  readonly available: boolean;
}

export function RateMovesStep({ sc, before, summary, value, onChange, onSubmit }: StepProps<readonly RateMove[]>) {
  const april = 4;
  const liquid = before.cash + before.savings;
  const options: Option<RateMove>[] = [
    {
      value: "cashToSavings",
      title: "Move your current-account cash into savings",
      detail:
        before.cash > DUST
          ? `${formatMoney(before.cash)} would start earning ${savingsRate(sc, april)}% instead of 0%.`
          : "Nothing is sitting in your current account.",
      available: before.cash > DUST,
    },
    {
      value: "payCard",
      title: "Pay off the rest of the card",
      detail:
        before.card <= DUST
          ? "Your card is already paid off."
          : liquid > DUST
            ? `Uses ${formatMoney(Math.min(before.card, liquid))} of your cash and savings. The card now charges ${cardApr(sc, april)}%.`
            : "You have no cash or savings left to pay it with.",
      available: before.card > DUST && liquid > DUST,
    },
    {
      value: "sellFund",
      title: "Sell your index fund",
      detail:
        before.fund > DUST
          ? `Shares are ${formatSignedPct(fundPrice(sc, 3) - 1)} since January${sc.story.sellClause}. The ${formatMoney(before.fund)} would move to savings.`
          : "You don't own any fund units.",
      available: before.fund > DUST,
    },
  ];
  const toggle = (move: RateMove, on: boolean) => {
    const others = value.filter((m) => m !== move);
    onChange(on ? [...others, move] : others);
  };

  return (
    <StepShell kicker="1 April · Decision 2 of 4" title={aprilHeadline(sc)}>
      <Lede>{aprilLede(sc)}</Lede>
      <Consequence summary={summary} explain={aprilExplain(sc)} />
      <fieldset className="mt-6">
        <Legend>Make any moves? Pick as many as you like.</Legend>
        <div className="mt-3 space-y-2.5">
          {options.map((option) => (
            <Choice
              key={option.value}
              type="checkbox"
              name="rate-moves"
              value={option.value}
              checked={value.includes(option.value)}
              disabled={!option.available}
              title={option.title}
              detail={option.detail}
              onChange={(on) => toggle(option.value, on)}
            />
          ))}
        </div>
      </fieldset>
      <div className="mt-6">
        <PrimaryButton onClick={onSubmit}>{value.length > 0 ? "Make these moves" : "Change nothing"}</PrimaryButton>
      </div>
    </StepShell>
  );
}

// ─── Decision 3: the slide ───────────────────────────────────────────────────

export function DipStep({ sc, before, summary, value, onChange, onSubmit }: StepProps<DipChoice | null>) {
  const liquid = before.cash + before.savings;
  const invested = before.fund > DUST;
  const buy = Math.min(sc.dipBuy, liquid);
  const story = fundStory(sc);
  const options: Option<DipChoice>[] = [
    invested
      ? { value: "hold", title: "Hold on", detail: `Keep your ${formatMoney(before.fund)} invested and wait.`, available: true }
      : { value: "hold", title: "Stay out", detail: "Keep your money where it is.", available: true },
    ...(invested
      ? [
          {
            value: "sell" as const,
            title: "Sell everything",
            detail: `Move ${formatMoney(before.fund)} into savings at ${savingsRate(sc, 7)}% before it falls further.`,
            available: true,
          },
        ]
      : []),
    {
      value: "buy",
      title: liquid > DUST ? `Buy ${formatMoney(buy)} more` : "Buy more",
      detail:
        liquid > DUST
          ? `Shares cost ${Math.round(story.slide * 100)}% less than in ${story.peakName}. Paid from cash first, then savings.`
          : "You have no cash or savings left to invest.",
      available: liquid > DUST,
    },
  ];

  return (
    <StepShell kicker="1 July · Decision 3 of 4" title={julyHeadline(sc)}>
      <Lede>
        {julyLede(sc)}
        {invested ? ` Your fund is worth ${formatMoney(before.fund)}.` : " You aren't invested."}
      </Lede>
      <Consequence summary={summary} explain={sc.story.marketsExplain} />
      <fieldset className="mt-6">
        <Legend>What do you do?</Legend>
        <div className="mt-3 space-y-2.5">
          {options.map((option) => (
            <Choice
              key={option.value}
              type="radio"
              name="dip"
              value={option.value}
              checked={value === option.value}
              disabled={!option.available}
              title={option.title}
              detail={option.detail}
              onChange={() => onChange(option.value)}
            />
          ))}
        </div>
      </fieldset>
      <div className="mt-6">
        <PrimaryButton onClick={onSubmit} disabled={value === null}>
          Lock in July
        </PrimaryButton>
      </div>
    </StepShell>
  );
}

// ─── Decision 4: the bill ────────────────────────────────────────────────────

export function EmergencyStep({ sc, before, summary, value, onChange, onSubmit }: StepProps<EmergencySource | null>) {
  const liquid = before.cash + before.savings;
  const bill = sc.bill;
  const coversWithCash = liquid >= bill - DUST;
  const coversWithFund = before.fund >= bill - DUST;
  const apr = cardApr(sc, 9);
  const options: Option<EmergencySource>[] = [
    {
      value: "savings",
      title: coversWithCash ? "Pay from cash and savings" : `Use your ${formatMoney(liquid)} of cash and savings`,
      detail: liquid <= DUST
        ? "You have no cash or savings left."
        : coversWithCash
          ? "Your cushion takes the hit. Nothing else changes."
          : `The other ${formatMoney(bill - liquid)} goes on the card at ${apr}%.`,
      available: liquid > DUST,
    },
    {
      value: "fund",
      title:
        before.fund <= DUST
          ? "Sell fund units"
          : coversWithFund
            ? `Sell ${formatMoney(bill)} of your fund`
            : `Sell your whole fund (${formatMoney(before.fund)})`,
      detail:
        before.fund > DUST
          ? `${septemberShares(sc)}${coversWithFund ? "" : " The rest goes on the card."}`
          : "You don't own any fund units.",
      available: before.fund > DUST,
    },
    { value: "card", title: "Put it on the credit card", detail: `It charges ${apr}% a year until you pay it off.`, available: true },
  ];

  return (
    <StepShell kicker="1 September · Decision 4 of 4" title={septemberHeadline(sc)}>
      <Lede>{septemberLede(sc)}</Lede>
      <Consequence summary={summary} explain={sc.story.billExplain(formatMoney(bill))} />
      <fieldset className="mt-6">
        <Legend>How do you pay?</Legend>
        <div className="mt-3 space-y-2.5">
          {options.map((option) => (
            <Choice
              key={option.value}
              type="radio"
              name="emergency"
              value={option.value}
              checked={value === option.value}
              disabled={!option.available}
              title={option.title}
              detail={option.detail}
              onChange={() => onChange(option.value)}
            />
          ))}
        </div>
      </fieldset>
      <div className="mt-6">
        <PrimaryButton onClick={onSubmit} disabled={value === null}>
          {sc.billShort ? "Cover the shortfall" : "Pay the bill"}
        </PrimaryButton>
      </div>
    </StepShell>
  );
}
