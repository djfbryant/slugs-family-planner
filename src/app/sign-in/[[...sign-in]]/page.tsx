import { CalendarDays } from "lucide-react";
import { shouldRenderClerkAuthUI } from "@/auth/viewer-gate";

export default async function SignInPage() {
  const authUI = shouldRenderClerkAuthUI() ? await import("@clerk/nextjs") : null;

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="sign-in-title">
        <div className="brand-mark" aria-hidden="true">
          <CalendarDays size={26} strokeWidth={2.4} />
        </div>
        <div>
          <h1 id="sign-in-title">Family Planner</h1>
          <p>Sign in to view the household dashboard.</p>
        </div>
        {authUI ? (
          <authUI.SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
        ) : (
          <div className="auth-placeholder" role="status">
            Clerk sign-in will appear here when development keys are configured.
          </div>
        )}
      </section>
    </main>
  );
}
