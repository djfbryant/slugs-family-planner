import { CalendarDays } from "lucide-react";
import { shouldRenderClerkAuthUI } from "@/auth/viewer-gate";

export default async function SignUpPage() {
  const authUI = shouldRenderClerkAuthUI() ? await import("@clerk/nextjs") : null;

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="sign-up-title">
        <div className="brand-mark" aria-hidden="true">
          <CalendarDays size={26} strokeWidth={2.4} />
        </div>
        <div>
          <h1 id="sign-up-title">Family Planner</h1>
          <p>Create access for a Viewer.</p>
        </div>
        {authUI ? (
          <authUI.SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
        ) : (
          <div className="auth-placeholder" role="status">
            Clerk sign-up will appear here when development keys are configured.
          </div>
        )}
      </section>
    </main>
  );
}
