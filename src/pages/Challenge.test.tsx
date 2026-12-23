import { fireEvent, render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Challenge from "./Challenge";

const mocks = vi.hoisted(() => ({
  trackProduct: vi.fn((_event: string, _props?: unknown) => Promise.resolve()),
  captureCampaign: vi.fn((_search: string) => null),
  auth: { user: null as null | { id: string }, isGuest: false },
}));

vi.mock("@/lib/productAnalytics", () => ({ trackProduct: mocks.trackProduct }));
vi.mock("@/lib/growthAttribution", () => ({ captureCampaign: mocks.captureCampaign }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => mocks.auth }));

function renderChallenge() {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={["/challenge?utm_source=nust&utm_campaign=challenge_launch"]}>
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

  it("plays a year and sends an anonymous visitor to sign up for the matching lesson", () => {
    renderChallenge();
    expect(mocks.captureCampaign).toHaveBeenCalledWith("?utm_source=nust&utm_campaign=challenge_launch");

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
});
