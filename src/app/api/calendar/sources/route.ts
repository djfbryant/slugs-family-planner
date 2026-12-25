import { NextResponse, type NextRequest } from "next/server";
import { isViewerAuthenticated } from "@/auth/viewer-gate";
import {
  CalendarConfigError,
  createFileCalendarConfigStore,
  listCalendarSources,
  saveIcalFeed,
  type SaveIcalFeedInput,
} from "@/features/calendar/calendar-config";
import type { FeedAssignment, PersonId } from "@/features/feeds/feed-service";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isViewerAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  return NextResponse.json(await listCalendarSources(createFileCalendarConfigStore()));
}

export async function POST(request: NextRequest) {
  if (!(await isViewerAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const feed = await saveIcalFeed(
      createFileCalendarConfigStore(),
      await readIcalFeedInput(request),
    );

    return NextResponse.json(
      {
        feed: {
          id: feed.id,
          name: feed.name,
          assignment: feed.assignment,
          color: feed.color,
          enabled: feed.enabled,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof CalendarConfigError) {
      return NextResponse.json(
        { error: "calendar_configuration_error", message: error.message },
        { status: 400 },
      );
    }

    throw error;
  }
}

async function readIcalFeedInput(request: NextRequest): Promise<SaveIcalFeedInput> {
  const contentType = request.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? await request.json()
    : Object.fromEntries((await request.formData()).entries());

  return {
    name: String(body.name ?? "").trim(),
    secretUrl: String(body.secretUrl ?? "").trim(),
    assignment: readAssignment(body),
    color: String(body.color ?? "#0f766e"),
    enabled: body.enabled === undefined ? true : body.enabled !== "false",
  };
}

function readAssignment(body: Record<string, unknown>): FeedAssignment {
  if (body.assignmentKind === "person") {
    return { kind: "person", personId: body.personId as PersonId };
  }

  return { kind: "shared" };
}
