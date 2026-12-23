import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, useEffect } from "react";
import { lazyWithReload } from "@/lib/lazyWithReload";
import { BrowserRouter, Navigate, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { OfflineBanner } from "@/components/OfflineBanner";
import ProtectedRoute from "@/components/ProtectedRoute";
import { trackPageView } from "@/lib/productAnalytics";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import VerifyEmail from "./pages/VerifyEmail";
import Onboarding from "./pages/Onboarding";
import Quiz from "./pages/Quiz";
import Dashboard from "./pages/Dashboard";
import TipArticle from "./pages/TipArticle";
import Learn from "./pages/Learn";
import Placement from "./pages/Placement";
import Lesson from "./pages/Lesson";
import MarketIdeas from "./pages/MarketIdeas";
import InvestmentDetail from "./pages/InvestmentDetail";
import EconomicNews from "./pages/EconomicNews";
import AskEkon from "./pages/AskEkon";
import Progress from "./pages/Progress";
import Settings from "./pages/Settings";
import BudgetSimulator from "./pages/BudgetSimulator";
import Videos from "./pages/Videos";
import OAuthConsent from "./pages/OAuthConsent";
import NotFound from "./pages/NotFound";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import AdminLaunchMetrics from "./pages/AdminLaunchMetrics";
import AdminUsers from "./pages/AdminUsers";

// Loaded on demand so the public challenge adds nothing to the landing page's bundle.
const Challenge = lazyWithReload(() => import("./pages/Challenge"));

const queryClient = new QueryClient();

/** Old challenge links (and the challenge's share-preview file) open the challenge route. */
const ChallengeRedirect = () => {
  const { search } = useLocation();
  return <Navigate to={`/challenge${search}`} replace />;
};

/** Records each page a visitor moves to, for the admin user-flow report. */
const PageViewTracker = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <PageViewTracker />
          <OfflineBanner />
          <main>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/tip/:tipId" element={<TipArticle />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route
              path="/challenge"
              element={
                <Suspense fallback={<div className="min-h-screen" style={{ background: "hsl(245 35% 96%)" }} />}>
                  <Challenge />
                </Suspense>
              }
            />
            <Route path="/challenge.html" element={<ChallengeRedirect />} />
            <Route path="/money-challenge.html" element={<ChallengeRedirect />} />

            {/* OAuth consent for external MCP clients */}
            <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />

            {/* Legacy onboarding/quiz routes redirect into placement */}
            <Route path="/onboarding" element={<ProtectedRoute><Placement /></ProtectedRoute>} />
            <Route path="/quiz" element={<ProtectedRoute><Placement /></ProtectedRoute>} />

            {/* Protected routes */}
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/learn" element={<ProtectedRoute><Learn /></ProtectedRoute>} />
            <Route path="/placement" element={<ProtectedRoute><Placement /></ProtectedRoute>} />
            <Route path="/lesson/:conceptId" element={<ProtectedRoute><Lesson /></ProtectedRoute>} />
            <Route path="/market" element={<ProtectedRoute><MarketIdeas /></ProtectedRoute>} />
            <Route path="/investment" element={<ProtectedRoute><InvestmentDetail /></ProtectedRoute>} />
            <Route path="/news" element={<ProtectedRoute><EconomicNews /></ProtectedRoute>} />
            <Route path="/ask" element={<ProtectedRoute><AskEkon /></ProtectedRoute>} />
            <Route path="/progress" element={<ProtectedRoute><Progress /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/budget" element={<ProtectedRoute><BudgetSimulator /></ProtectedRoute>} />
            <Route path="/videos" element={<ProtectedRoute><Videos /></ProtectedRoute>} />

            {/* Admin (server-side role check inside the page) */}
            <Route path="/admin/launch-metrics" element={<ProtectedRoute><AdminLaunchMetrics /></ProtectedRoute>} />
            <Route path="/admin/users" element={<ProtectedRoute><AdminUsers /></ProtectedRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
          </main>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
