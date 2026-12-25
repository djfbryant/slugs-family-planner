import { NextResponse, type NextRequest } from "next/server";
import { isViewerAuthenticated } from "@/auth/viewer-gate";
import {
  connectGoogleAccount,
  createFileCalendarConfigStore,
} from "@/features/calendar/calendar-config";

const googleCalendarReadonlyScope =
  "https://www.googleapis.com/auth/calendar.readonly";

export async function GET(request: NextRequest) {
  if (!(await isViewerAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const code = request.nextUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.json({ error: "missing_google_code" }, { status: 400 });
  }

  const token = await exchangeCodeForToken(code, request);
  const email = await readGoogleEmail(token.access_token);

  await connectGoogleAccount(createFileCalendarConfigStore(), {
    email,
    accessToken: token.access_token,
    refreshToken: token.refresh_token ?? "",
    expiresAt: new Date(Date.now() + token.expires_in * 1000).toISOString(),
    scope: token.scope || googleCalendarReadonlyScope,
  });

  return NextResponse.redirect(new URL("/settings", request.url));
}

async function exchangeCodeForToken(code: string, request: NextRequest) {
  const clientId = requireEnv("GOOGLE_CLIENT_ID");
  const clientSecret = requireEnv("GOOGLE_CLIENT_SECRET");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri:
        process.env.GOOGLE_REDIRECT_URI ??
        new URL("/api/calendar/google/callback", request.url).toString(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Google OAuth token exchange failed: HTTP ${response.status}`);
  }

  return (await response.json()) as {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
    scope?: string;
  };
}

async function readGoogleEmail(accessToken: string) {
  const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    cache: "no-store",
    headers: {
      authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    return "connected-google-account";
  }

  const payload = (await response.json()) as { email?: string };

  return payload.email ?? "connected-google-account";
}

function requireEnv(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required for Google OAuth`);
  }

  return value;
}
