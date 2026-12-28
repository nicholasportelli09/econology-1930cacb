const MONTHS_PER_YEAR = 12;

interface SavingsPlan {
  /** Paid in at the end of every month. */
  monthly: number;
  years: number;
  /** Yearly return in percent, spread evenly over the months. */
  yearlyRate: number;
}

/**
 * What monthly savings grow to when every month's interest earns interest itself: the same rule as
 * the growth chart that the tutor draws, so the two never show different totals for one plan.
 */
export function savingsAfter({ monthly, years, yearlyRate }: SavingsPlan): number {
  const months = years * MONTHS_PER_YEAR;
  const rate = yearlyRate / 100 / MONTHS_PER_YEAR;
  if (rate === 0) return monthly * months;
  return (monthly * (Math.pow(1 + rate, months) - 1)) / rate;
}
