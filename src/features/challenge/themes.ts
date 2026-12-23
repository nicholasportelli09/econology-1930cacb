import { FIRST_WEEK, weekIndexOf } from "./week";

export type ThemeId = "rate-shock" | "slowdown" | "price-spike" | "boom-and-bust" | "short-month";

/**
 * The story of one kind of year. A week's scenario supplies the numbers; the words come from here.
 * Every sentence must stay true for any numbers the generator in scenario.ts can produce for its
 * theme, which scenario.test.ts checks across years of weeks.
 */
export interface Theme {
  readonly id: ThemeId;
  readonly title: string;
  /** Follows "You have $X in a current account and $Y on a credit card." */
  readonly tagline: string;
  /** What happens on 1 April, 1 July and 1 September, for the intro. */
  readonly moments: readonly [string, string, string];
  /** The share-price fall before July, as a verb and a noun: "Shares slide 15%", "through the slide". */
  readonly fall: string;
  /** Why the central bank acts in April, given yearly inflation as text such as "6.2". */
  readonly ratesWhy: (inflation: string) => string;
  /** The lesson of the first quarter, given the card's APR and how many times inflation it is. */
  readonly ratesExplain: (apr: string, aprToInflation: number) => string;
  /**
   * Why shares might fall, offered when the visitor thinks about selling in April: "higher rates
   * often weigh on them". story.ts joins it with "but" after a gain and "and" after a loss.
   */
  readonly sellReason: string;
  /** Why shares fell by July. Follows a sentence about July's rate decision. */
  readonly marketsWhy: string;
  readonly marketsExplain: string;
  /** Why September's surprise cost matters, given its amount as text such as "$600". */
  readonly billExplain: (bill: string) => string;
  /** The year in a phrase for the share text, given the surprise cost: "a year of rising rates, …". */
  readonly shareLine: (bill: string) => string;
}

/** "more than three times faster than prices", for how fast card debt grows. */
function fasterThanPrices(ratio: number): string {
  if (ratio >= 4) return "more than four times faster than prices";
  if (ratio >= 3) return "more than three times faster than prices";
  if (ratio >= 2) return "more than twice as fast as prices";
  return "faster than prices";
}

/** In rotation order: each week plays the next one. */
export const THEMES: readonly Theme[] = [
  {
    id: "rate-shock",
    title: "Rate Shock",
    tagline:
      "This year prices rise fast, interest rates go up twice, shares slide, and a bill arrives that you didn't plan for.",
    moments: ["Interest rates rise", "Share prices slide", "A bill you didn't plan for"],
    fall: "slide",
    ratesWhy: (inflation) =>
      `Inflation is running at ${inflation}% a year, so the central bank raises its rate to cool spending.`,
    ratesExplain: (apr, ratio) =>
      `Money earning 0% shrinks as prices rise, while card debt at ${apr}% grows ${fasterThanPrices(ratio)}.`,
    sellReason: "higher rates often weigh on them",
    marketsWhy: "When safe savings pay more, investors pay less for shares.",
    marketsExplain:
      "Falls like this happen often. Broad markets have historically recovered from them, but never on a schedule, and nobody can tell you when.",
    billExplain: (bill) =>
      `Markets often turn before the news does. How you pay a surprise bill decides whether it costs ${bill} or more.`,
    shareLine: (bill) => `a year of rising rates, a share-price slide and a ${bill} surprise bill`,
  },
  {
    id: "slowdown",
    title: "Slowdown",
    tagline:
      "This year the economy slows, shares fall, interest rates are cut twice, and a bill arrives that you didn't plan for.",
    moments: ["Interest rates are cut", "Share prices fall", "A bill you didn't plan for"],
    fall: "fall",
    ratesWhy: (inflation) =>
      `Inflation has cooled to ${inflation}% a year and the economy is slowing, so the central bank cuts its rate to support spending.`,
    ratesExplain: (apr) =>
      `Lower rates mean savings earn less, but card debt at ${apr}% still costs far more than any savings account pays.`,
    sellReason: "a slowing economy can weigh on them",
    marketsWhy: "Worries about a slowing economy have pushed share prices down.",
    marketsExplain:
      "Falls like this happen often. Cheaper borrowing has often helped shares recover, but never on a schedule, and nobody can tell you when.",
    billExplain: (bill) =>
      `Recoveries often start before the news improves. How you pay a surprise bill decides whether it costs ${bill} or more.`,
    shareLine: (bill) => `a year of rate cuts, falling shares and a ${bill} surprise bill`,
  },
  {
    id: "price-spike",
    title: "Price Spike",
    tagline:
      "This year prices jump, the central bank is slow to react, shares slip, and a bill arrives that you didn't plan for.",
    moments: ["Interest rates edge up", "Share prices slip", "A bill you didn't plan for"],
    fall: "slip",
    ratesWhy: (inflation) =>
      `Prices are rising ${inflation}% a year, but the central bank only nudges its rate up for now.`,
    ratesExplain: (apr) =>
      `When prices rise faster than savings pay, even saved money loses buying power, and money at 0% loses it fastest. Card debt at ${apr}% costs more still.`,
    sellReason: "rising costs can squeeze company profits",
    marketsWhy: "Rising costs squeeze company profits, and share prices slip.",
    marketsExplain:
      "In years like this, almost nothing keeps up with prices. Selling after a fall locks the fall in; it doesn't protect your buying power.",
    billExplain: (bill) =>
      `With prices this high, a surprise cost hurts more. How you pay decides whether it costs ${bill} or more.`,
    shareLine: (bill) => `a year of soaring prices, slipping shares and a ${bill} surprise bill`,
  },
  {
    id: "boom-and-bust",
    title: "Boom and Bust",
    tagline:
      "This year shares boom, then crash, interest rates edge up, and a bill arrives that you didn't plan for.",
    moments: ["Interest rates edge up", "Shares crash", "A bill you didn't plan for"],
    fall: "crash",
    ratesWhy: (inflation) =>
      `Shares are booming and inflation is at ${inflation}% a year, so the central bank nudges its rate up.`,
    ratesExplain: (apr) =>
      `Strong markets make investing feel easy. Card debt at ${apr}% is a sure cost; fund gains never are.`,
    sellReason: "nobody knows how long the boom will last",
    marketsWhy: "The boom ran ahead of itself, and in June prices fell hard.",
    marketsExplain:
      "Crashes like this feel like the end, but broad markets have historically recovered from them. Never on a schedule, and nobody can tell you when.",
    billExplain: (bill) =>
      `Selling after a crash locks the loss in. How you pay a surprise bill decides whether it costs ${bill} or more.`,
    shareLine: (bill) => `a year of booming, then crashing, shares and a ${bill} surprise bill`,
  },
  {
    id: "short-month",
    title: "Short Month",
    tagline:
      "This year looks calm: steady interest rates, a small dip in shares, and then a month when your pay falls short.",
    moments: ["Interest rates hold", "Share prices dip", "Your pay falls short"],
    fall: "dip",
    ratesWhy: (inflation) => `Inflation is steady at ${inflation}% a year, so the central bank holds its rate.`,
    ratesExplain: (apr) =>
      `Calm years are when a cushion gets built. Card debt keeps charging ${apr}% whatever markets do.`,
    sellReason: "",
    marketsWhy: "Shares dip a little, as they do in most years.",
    marketsExplain: "Small dips like this are part of owning shares. Reacting to every one rarely pays.",
    billExplain: () =>
      "This is what an emergency fund is for. Without one, a short month turns into card debt or a forced sale.",
    shareLine: (bill) => `a calm year until my pay fell ${bill} short`,
  },
];

export function themeForWeek(index: number): Theme {
  const n = THEMES.length;
  return THEMES[(((index - FIRST_WEEK) % n) + n) % n];
}

/** This week's theme, for links to the challenge. */
export function currentTheme(now: Date): Theme {
  return themeForWeek(Math.max(FIRST_WEEK, weekIndexOf(now)));
}
