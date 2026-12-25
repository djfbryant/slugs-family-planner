import { NextResponse, type NextRequest } from "next/server";
import { isViewerAuthenticated } from "@/auth/viewer-gate";

const googleCalendarReadonlyScope =
  "https://www.googleapis.com/auth/calendar.readonly";

export async function GET(request: NextRequest) {
  if (!(await isViewerAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return NextResponse.json(
      { error: "google_oauth_not_configured" },
      { status: 503 },
    );
  }

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");

  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", getRedirectUri(request));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", googleCalendarReadonlyScope);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");

  return NextResponse.redirect(url);
}

function getRedirectUri(request: NextRequest) {
  return (
    process.env.GOOGLE_REDIRECT_URI ??
    new URL("/api/calendar/google/callback", request.url).toString()
  );
}
