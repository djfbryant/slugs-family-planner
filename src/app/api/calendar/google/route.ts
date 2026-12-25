import { NextResponse } from "next/server";
import { isViewerAuthenticated } from "@/auth/viewer-gate";
import {
  createFileCalendarConfigStore,
  disconnectGoogleAccount,
} from "@/features/calendar/calendar-config";

export async function DELETE() {
  if (!(await isViewerAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  await disconnectGoogleAccount(createFileCalendarConfigStore());

  return new Response(null, { status: 204 });
}
