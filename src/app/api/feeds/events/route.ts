import { NextResponse, type NextRequest } from "next/server";
import { loadAppCalendarEvents } from "@/features/calendar/calendar-config";
import {
  FeedConfigurationError,
  FeedFetchError,
} from "@/features/feeds/feed-service";
import { parseFeedWindow } from "@/features/feeds/feed-window";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const window = parseFeedWindow(request.nextUrl.searchParams);

  try {
    const events = await loadAppCalendarEvents({
      windowEnd: window.end,
      windowStart: window.start,
    });

    return NextResponse.json({
      window: {
        start: window.start.toISOString(),
        end: window.end.toISOString(),
      },
      events,
    });
  } catch (error) {
    if (error instanceof FeedConfigurationError) {
      return NextResponse.json(
        {
          error: "feed_configuration_error",
          message: error.message,
        },
        { status: 500 },
      );
    }

    if (error instanceof FeedFetchError) {
      return NextResponse.json(
        {
          error: "feed_fetch_error",
          message: error.message,
        },
        { status: 502 },
      );
    }

    throw error;
  }
}
