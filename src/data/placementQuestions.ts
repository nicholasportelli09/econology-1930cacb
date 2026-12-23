import type { Dimension } from "./conceptGraph";

/**
 * Placement diagnostic — 10 questions, 2 per dimension.
 * Each question maps to a concept id. Correct answer = mastered.
 * Incorrect = weak. Skipped = unknown.
 */

export interface PlacementQuestion {
  id: string;
  dimension: Dimension;
  conceptId: string; // links to CONCEPTS
  question: string;
  options: string[];
  correct: number;
  explain: string;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  // budgeting
  {
    id: "p-budget-1",
    dimension: "budgeting",
    conceptId: "needs-vs-wants",
    question: "Under the 50/30/20 budgeting rule, what percentage of take-home pay should go to needs?",
    options: ["20%", "30%", "50%", "70%"],
    correct: 2,
    explain: "50% needs, 30% wants, 20% savings.",
  },
  {
    id: "p-budget-2",
    dimension: "budgeting",
    conceptId: "high-yield-savings",
    question: "A high-yield savings account is best described as:",
    options: [
      "A risky stock investment",
      "A savings account offering a higher interest rate than a typical account",
      "A type of bond",
      "A retirement account",
    ],
    correct: 1,
    explain: "Higher-interest savings accounts offer higher rates; check fees and local deposit protection.",
  },
  // credit
  {
    id: "p-credit-1",
    dimension: "credit",
    conceptId: "credit-score-basics",
    question: "Which habit generally helps establish a good credit history?",
    options: ["Income", "Payment history", "Credit mix", "Recent inquiries"],
    correct: 1,
    explain: "Paying bills on time helps establish good credit; scoring systems differ by country.",
  },
  {
    id: "p-credit-2",
    dimension: "credit",
    conceptId: "credit-utilization",
    question: "If your credit limit is 4,000 and your balance is 1,200, your credit utilization is:",
    options: ["12%", "30%", "40%", "75%"],
    correct: 1,
    explain: "1,200 ÷ 4,000 = 30%.",
  },
  // investing
  {
    id: "p-invest-1",
    dimension: "investing",
    conceptId: "compound-interest",
    question: "Compound interest means:",
    options: [
      "Interest paid in a lump sum at the end",
      "Interest earning interest on top of itself",
      "A penalty for early withdrawal",
      "Bank fees",
    ],
    correct: 1,
    explain: "Each period's interest is added to the principal, so the next period earns on a bigger base.",
  },
  {
    id: "p-invest-2",
    dimension: "investing",
    conceptId: "index-funds",
    question: "A broad equity index fund gives you:",
    options: [
      "A loan to one company",
      "Exposure to many companies in one fund",
      "Only government bonds",
      "A guaranteed 7% return",
    ],
    correct: 1,
    explain: "A broad equity fund holds many companies, reducing the risk concentrated in any one company.",
  },
  // macro
  {
    id: "p-macro-1",
    dimension: "macro",
    conceptId: "inflation",
    question: "If annual inflation is 3%, what happens to the purchasing power of cash sitting in a 0.5% savings account?",
    options: [
      "It grows by 3.5%",
      "It stays the same",
      "It loses about 2.5% of purchasing power per year",
      "It doubles every 10 years",
    ],
    correct: 2,
    explain: "Real return = nominal rate − inflation. 0.5% − 3% = -2.5% real return.",
  },
  {
    id: "p-macro-2",
    dimension: "macro",
    conceptId: "interest-rates",
    question: "When a central bank raises interest rates, all else equal, what may happen to stock prices?",
    options: [
      "Stocks rally strongly",
      "Stocks usually struggle, especially growth/tech",
      "No effect at all",
      "Stocks become tax-free",
    ],
    correct: 1,
    explain: "Higher rates make borrowing more expensive and reduce the present value of future earnings.",
  },
  // risk
  {
    id: "p-risk-1",
    dimension: "risk",
    conceptId: "risk-vs-reward",
    question: "If you need money in six months for an essential purchase, which option is generally more appropriate?",
    options: [
      "Aggressive growth stocks",
      "Cryptocurrency",
      "An accessible savings account with appropriate local deposit protection",
      "A 30-year bond",
    ],
    correct: 2,
    explain: "Short horizons generally call for stable, liquid savings rather than volatile investments.",
  },
  {
    id: "p-risk-2",
    dimension: "risk",
    conceptId: "asset-allocation",
    question: "Which investor generally has more capacity to take investment risk, all else equal?",
    options: ["Someone needing the money tomorrow", "Someone with no emergency savings", "Someone with a long horizon and stable finances", "Someone unable to tolerate any losses"],
    correct: 2,
    explain: "Time horizon is one factor in risk capacity; individual circumstances and tolerance also matter.",
  },
];