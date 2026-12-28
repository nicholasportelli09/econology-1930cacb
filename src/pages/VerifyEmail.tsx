import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { confirmedEmailUrl, safeNextPath } from "@/lib/safeNextPath";
import EconologyLogo from "@/components/EconologyLogo";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Mail } from "lucide-react";
import { Seo } from "@/components/Seo";

/**
 * The confirmation e-mail always holds a link; it holds a 6-digit code only while the custom e-mail
 * template is switched on. So the page asks for the link and keeps the code as a second way in.
 * A link opened in this browser signs this tab in too, and AuthContext then moves it on.
 */
export default function VerifyEmail() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") || "";
  const rawNext = searchParams.get("next");
  // Same-site paths only, so a crafted link cannot send a new account elsewhere.
  const nextPath = safeNextPath(rawNext);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const signInPath = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";

  const handleVerify = async () => {
    if (code.length !== 6) return;
    setLoading(true);
    let error;
    try {
      ({ error } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "email",
      }));
    } catch {
      // Verification threw instead of returning an error: say so rather than failing silently.
      toast({ title: "Verification failed", description: "Something went wrong. Please try again.", variant: "destructive" });
      return;
    } finally {
      setLoading(false);
    }
    if (error) {
      toast({ title: "Verification failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Email verified!", description: "Welcome to Econology." });
      navigate(nextPath ?? "/onboarding");
    }
  };

  const handleResend = async () => {
    setResending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: confirmedEmailUrl(nextPath) },
    });
    setResending(false);
    if (error) {
      toast({ title: "Could not resend", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Email sent again", description: "Open the newest email and use the link in it." });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative overflow-hidden" style={{ background: "hsl(245 35% 96%)" }}>
      <Seo title="Verify email — Econology" description="Confirm your email address to finish setting up your Econology account." path="/verify-email" type="website" />

      <div className="relative z-10 w-full max-w-md space-y-8">
        <div className="flex flex-col items-center gap-3">
          <EconologyLogo size={64} />
          <h1 className="text-3xl font-display font-bold gradient-text">Check your email</h1>
          <p className="text-sm text-center" style={{ color: "hsl(240 15% 45%)" }}>
            <Mail className="inline h-4 w-4 mr-1.5 align-text-bottom" aria-hidden />
            We sent a link to{" "}
            <strong className="break-all" style={{ color: "hsl(240 20% 25%)" }}>{email || "your address"}</strong>
          </p>
        </div>

        <div className="space-y-6 rounded-xl border border-[hsl(240_20%_90%)] bg-white shadow-[0_10px_40px_-16px_hsl(245_40%_40%/0.14)] p-6">
          <div className="space-y-2 text-sm text-center" style={{ color: "hsl(240 15% 40%)" }}>
            <p>Open the email and press <strong>Verify Email</strong>. Your account is then ready.</p>
            <p>Nothing there after a minute? Look in your spam folder.</p>
          </div>

          <Button
            type="button"
            onClick={handleResend}
            disabled={resending || !email}
            className="w-full gradient-bg text-primary-foreground hover:opacity-90"
          >
            {resending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send the email again"}
          </Button>

          {showCode ? (
            <div className="flex flex-col items-center gap-4">
              <p className="text-sm" style={{ color: "hsl(240 15% 45%)" }}>Enter the 6-digit code</p>
              <InputOTP maxLength={6} value={code} onChange={setCode} aria-label="6-digit code" autoFocus>
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((index) => <InputOTPSlot key={index} index={index} />)}
                </InputOTPGroup>
              </InputOTP>
              <Button type="button" variant="outline" onClick={handleVerify} disabled={loading || code.length !== 6} className="w-full">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm code"}
              </Button>
            </div>
          ) : (
            <div className="text-center">
              <button type="button" onClick={() => setShowCode(true)} className="text-sm text-primary hover:underline font-medium">
                My email shows a 6-digit code
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-sm" style={{ color: "hsl(240 15% 45%)" }}>
          Pressed the link on another device?{" "}
          <Link to={signInPath} className="text-primary hover:underline font-semibold">Sign in here</Link>
        </p>
      </div>
    </div>
  );
}
