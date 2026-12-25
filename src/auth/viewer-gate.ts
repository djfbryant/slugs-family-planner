import { cookies } from "next/headers";
import { redirect } from "next/navigation";

type E2EViewerAuth = "authenticated" | "signed-out";

async function getE2EViewerAuth(): Promise<E2EViewerAuth | null> {
  if (process.env.E2E_AUTH_ADAPTER !== "enabled") {
    return null;
  }

  const cookieStore = await cookies();
  const mode = cookieStore.get("e2e_viewer_auth")?.value;

  if (mode === "authenticated" || mode === "signed-out") {
    return mode;
  }

  return "signed-out";
}

export async function requireViewer() {
  if (await isViewerAuthenticated()) {
    return;
  }

  redirect("/sign-in?redirect_url=/");
}

export async function isViewerAuthenticated() {
  const e2eViewerAuth = await getE2EViewerAuth();

  if (e2eViewerAuth === "authenticated") {
    return true;
  }

  if (e2eViewerAuth === "signed-out") {
    return false;
  }

  const { auth } = await import("@clerk/nextjs/server");
  const { isAuthenticated } = await auth();

  return isAuthenticated;
}

export function shouldRenderClerkAuthUI() {
  return process.env.E2E_AUTH_ADAPTER !== "enabled";
}
