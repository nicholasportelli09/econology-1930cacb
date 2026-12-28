import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import VerifyEmail from "./VerifyEmail";

const mocks = vi.hoisted(() => ({
  resend: vi.fn((_request: unknown) => Promise.resolve({ error: null })),
  verifyOtp: vi.fn((_request: unknown) => Promise.resolve({ error: null })),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { resend: mocks.resend, verifyOtp: mocks.verifyOtp } },
}));

// The code field measures itself; jsdom has neither of these.
document.elementFromPoint = () => null;
vi.stubGlobal("ResizeObserver", class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

function renderPage(query = "?email=mia%40example.test") {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[`/verify-email${query}`]}>
        <VerifyEmail />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

describe("the page after signing up", () => {
  beforeEach(() => {
    mocks.resend.mockClear();
    mocks.verifyOtp.mockClear();
  });

  it("asks for the link that the e-mail really holds, not for a code", () => {
    renderPage();
    expect(screen.getByText(/We sent a link to/)).toHaveTextContent("mia@example.test");
    expect(screen.getByText(/Open the email and press/)).toBeInTheDocument();
    expect(screen.queryByText("Enter the 6-digit code")).toBeNull();
    expect(screen.getByRole("link", { name: "Sign in here" })).toHaveAttribute("href", "/login");
  });

  it("sends the e-mail again with a link that opens the page asked for", async () => {
    renderPage("?email=mia%40example.test&next=%2Flesson%2Finflation");
    fireEvent.click(screen.getByRole("button", { name: "Send the email again" }));
    await waitFor(() => expect(mocks.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "mia@example.test",
      options: { emailRedirectTo: `${window.location.origin}/lesson/inflation` },
    }));
    expect(screen.getByRole("link", { name: "Sign in here" })).toHaveAttribute("href", "/login?next=%2Flesson%2Finflation");
  });

  it("sends new learners to the placement quiz and never to another site", async () => {
    renderPage("?email=mia%40example.test&next=%2F%2Fevil.example");
    fireEvent.click(screen.getByRole("button", { name: "Send the email again" }));
    await waitFor(() => expect(mocks.resend).toHaveBeenCalledWith(
      expect.objectContaining({ options: { emailRedirectTo: `${window.location.origin}/onboarding` } }),
    ));
  });

  it("still takes a code when the e-mail shows one", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "My email shows a 6-digit code" }));
    expect(screen.getByRole("button", { name: "Confirm code" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm code" }));
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledWith({
      email: "mia@example.test", token: "123456", type: "email",
    }));
  });
});
