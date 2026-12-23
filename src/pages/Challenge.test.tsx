import { fireEvent, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Challenge from "./Challenge";

const mocks = vi.hoisted(() => ({
  trackProduct: vi.fn((_event: string, _props?: unknown) => Promise.resolve()),
  captureCampaign: vi.fn((_search: string) => null),
  auth: { user: null as null | { id: string }, isGuest: false },
}));

vi.mock("@/lib/productAnalytics", () => ({ trackProduct: mocks.trackProduct }));
vi.mock("@/lib/growthAttribution", () => ({ captureCampaign: mocks.captureCampaign }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => mocks.auth }));

// The first week's year (Rate Shock), pinned so the test plays the same year every week.
const ENTRY = "?utm_source=nust&utm_campaign=challenge_launch&week=2026-12-21";

function renderChallenge(entry = ENTRY) {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[`/challenge${entry}`]}>
        <Challenge />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

const click = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const choose = (name: RegExp) => fireEvent.click(screen.getByRole("radio", { name }));
const times = (n: number, action: () => void) => Array.from({ length: n }).forEach(action);

describe("Rate Shock challenge page", () => {
  beforeEach(() => {
    mocks.trackProduct.mockClear();
    mocks.captureCampaign.mockClear();
    mocks.auth.user = null;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("plays a year and sends an anonymous visitor to sign up for the matching lesson", () => {
    renderChallenge();
    expect(mocks.captureCampaign).toHaveBeenCalledWith(ENTRY);
    expect(screen.getByRole("heading", { level: 1, name: "Rate Shock" })).toBeInTheDocument();

    click(/start in january/i);
    times(4, () => click(/move \$300 into pay off the credit card/i));
    times(2, () => click(/move \$300 into high-yield savings/i));
    times(4, () => click(/move \$300 into index fund/i));
    expect(screen.getByRole("button", { name: /move \$300 into index fund/i })).toBeDisabled();
    click(/lock in january/i);

    expect(screen.getByRole("heading", { name: /rates rise from 4% to 5%/i })).toBeInTheDocument();
    click(/change nothing/i);

    expect(screen.getByRole("button", { name: /lock in july/i })).toBeDisabled();
    choose(/hold on/i);
    click(/lock in july/i);

    choose(/pay from cash and savings/i);
    click(/pay the bill/i);

    expect(screen.getByRole("heading", { name: "The Steady Hand" })).toBeInTheDocument();
    const lesson = screen.getByRole("link", { name: /start this lesson free/i });
    expect(lesson).toHaveAttribute("href", "/signup?next=%2Flesson%2Finterest-rates");
    expect(screen.getByRole("link", { name: /i already have an account/i })).toHaveAttribute(
      "href",
      "/login?next=%2Flesson%2Finterest-rates",
    );

    fireEvent.click(lesson);
    expect(mocks.trackProduct.mock.calls.map((call) => call[0])).toEqual([
      "challenge_viewed",
      "challenge_started",
      "challenge_completed",
      "challenge_signup_clicked",
    ]);
    // No decision, score or result ever travels with an event.
    expect(mocks.trackProduct.mock.calls.every((call) => call.length === 1)).toBe(true);
  });

  it("sends a signed-in learner straight to the lesson their mistakes point to", () => {
    mocks.auth.user = { id: "learner" };
    renderChallenge();

    click(/start in january/i);
    click(/lock in january/i);
    click(/change nothing/i);
    choose(/stay out/i);
    click(/lock in july/i);
    choose(/pay from cash and savings/i);
    click(/pay the bill/i);

    expect(screen.getByRole("heading", { name: "The Card Carrier" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start this lesson/i })).toHaveAttribute("href", "/lesson/good-debt-bad-debt");
    expect(screen.queryByRole("link", { name: /i already have an account/i })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: /start this lesson/i }));
    expect(mocks.trackProduct.mock.calls.map((call) => call[0])).not.toContain("challenge_signup_clicked");
  });

  it("plays a different year in a later week, and the same one all week", () => {
    // Only the clock is faked, so animation frames keep running.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-06T12:00:00Z"));
    renderChallenge("?utm_source=nust&utm_campaign=challenge_launch");
    expect(screen.getByRole("heading", { level: 1, name: "Price Spike" })).toBeInTheDocument();
    // The exact count depends on the machine's time zone; the unit tests pin it per zone.
    expect(screen.getByText(/the next one starts in [45] days/i)).toBeInTheDocument();

    click(/start in january/i);
    click(/lock in january/i);
    click(/change nothing/i);
    choose(/stay out/i);
    click(/lock in july/i);
    choose(/pay from cash and savings/i);
    click(/pay the bill/i);
    expect(screen.getByRole("heading", { name: "The Card Carrier" })).toBeInTheDocument();
    expect(mocks.trackProduct.mock.calls.every((call) => call.length === 1)).toBe(true);
  });

  it("opens the week a friend shared, with a way to this week's year", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-06T12:00:00Z"));
    renderChallenge();
    expect(screen.getByRole("heading", { level: 1, name: "Rate Shock" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /play this week's year/i })).toHaveAttribute("href", "/challenge");

    fireEvent.click(screen.getByRole("link", { name: /play this week's year/i }));
    const title = screen.getByRole("heading", { level: 1, name: "Price Spike" });
    // The page is replaced, so focus moves to the new year's title instead of being lost.
    expect(document.activeElement).toBe(title);
    // Moving to this week's year is not a second visit.
    expect(mocks.trackProduct.mock.calls.map((call) => call[0])).toEqual(["challenge_viewed"]);
  });
});
