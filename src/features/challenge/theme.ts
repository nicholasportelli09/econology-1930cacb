/** Econology's public-page palette, as used on the landing, sign-up and lesson pages. */
export const PAGE = "hsl(245 35% 96%)";
export const INK = "hsl(240 30% 20%)";
export const BODY = "hsl(240 15% 45%)";
export const MUTED = "hsl(240 15% 58%)";
export const BORDER = "hsl(240 20% 92%)";
export const SOFT = "hsl(245 40% 97.5%)";
export const VIOLET = "hsl(270 60% 50%)";
export const UP = "hsl(150 60% 40%)";
export const DOWN = "hsl(0 70% 50%)";
export const CARD_SHADOW = "0 30px 80px -20px hsla(245, 60%, 40%, 0.16)";
export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** One colour per place the money can sit, shared by the split bar, the rows and the panel. */
export const BUCKET_COLOR = {
  card: "hsl(0 70% 60%)",
  cash: "hsl(240 14% 74%)",
  savings: UP,
  fund: VIOLET,
} as const;

/** Every stage's heading carries this id, so focus can move to it when the stage changes. */
export const STEP_HEADING_ID = "challenge-step-heading";

export const PRIMARY_CLASS =
  "group inline-flex w-full items-center justify-center gap-2 rounded-xl px-7 py-3.5 font-display text-base font-semibold gradient-bg text-primary-foreground glow-shadow transition-all hover:opacity-90 hover:shadow-xl active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(270_60%_50%)] focus-visible:ring-offset-2 sm:w-auto";
