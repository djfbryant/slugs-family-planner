import { LogIn, UserPlus } from "lucide-react";
import { shouldRenderClerkAuthUI } from "@/auth/viewer-gate";

export async function AuthControls() {
  if (!shouldRenderClerkAuthUI()) {
    return <div className="auth-controls-placeholder">Test Viewer</div>;
  }

  const { Show, SignInButton, SignUpButton, UserButton } = await import(
    "@clerk/nextjs"
  );

  return (
    <div className="auth-controls" aria-label="Authentication controls">
      <Show when="signed-out">
        <SignInButton mode="modal">
          <button className="auth-action" type="button">
            <LogIn size={16} aria-hidden="true" />
            Sign in
          </button>
        </SignInButton>
        <SignUpButton mode="modal">
          <button className="auth-action primary" type="button">
            <UserPlus size={16} aria-hidden="true" />
            Sign up
          </button>
        </SignUpButton>
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
    </div>
  );
}
