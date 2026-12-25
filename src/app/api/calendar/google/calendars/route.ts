import { NextResponse } from "next/server";
import { isViewerAuthenticated } from "@/auth/viewer-gate";
import {
  CalendarConfigError,
  createFileCalendarConfigStore,
  createGoogleCalendarClient,
} from "@/features/calendar/calendar-config";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isViewerAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const config = await createFileCalendarConfigStore().read();
  const account = config.google?.account;

  if (!account) {
    return NextResponse.json({ calendars: [] });
  }

  try {
    return NextResponse.json({
      calendars:
        (await createGoogleCalendarClient().listCalendars?.(account)) ?? [],
    });
  } catch (error) {
    if (error instanceof CalendarConfigError) {
      return NextResponse.json(
        { error: "google_calendar_error", message: error.message },
        { status: 502 },
      );
    }

    throw error;
  }
}
