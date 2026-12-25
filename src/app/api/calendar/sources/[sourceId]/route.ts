import { NextResponse, type NextRequest } from "next/server";
import { isViewerAuthenticated } from "@/auth/viewer-gate";
import {
  CalendarConfigError,
  createFileCalendarConfigStore,
  disableIcalFeed,
  editIcalFeed,
  removeIcalFeed,
  type EditIcalFeedInput,
} from "@/features/calendar/calendar-config";
import type { FeedAssignment, PersonId } from "@/features/feeds/feed-service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ sourceId: string }> },
) {
  if (!(await isViewerAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const { sourceId } = await params;
    const input = await readEditInput(request);
    const feed =
      input.enabled === false && Object.keys(input).length === 1
        ? await disableIcalFeed(createFileCalendarConfigStore(), sourceId)
        : await editIcalFeed(createFileCalendarConfigStore(), sourceId, input);

    return NextResponse.json({
      feed: {
        id: feed.id,
        name: feed.name,
        assignment: feed.assignment,
        color: feed.color,
        enabled: feed.enabled,
      },
    });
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

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ sourceId: string }> },
) {
  if (!(await isViewerAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const { sourceId } = await params;

    await removeIcalFeed(createFileCalendarConfigStore(), sourceId);

    return new Response(null, { status: 204 });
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

async function readEditInput(request: NextRequest): Promise<EditIcalFeedInput> {
  const contentType = request.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? await request.json()
    : Object.fromEntries((await request.formData()).entries());
  const input: EditIcalFeedInput = {};

  if (body.name !== undefined) {
    input.name = String(body.name).trim();
  }

  if (body.secretUrl !== undefined && String(body.secretUrl).trim() !== "") {
    input.secretUrl = String(body.secretUrl).trim();
  }

  if (body.assignmentKind !== undefined) {
    input.assignment = readAssignment(body);
  }

  if (body.color !== undefined) {
    input.color = String(body.color);
  }

  if (body.enabled !== undefined) {
    input.enabled = body.enabled !== "false";
  }

  return input;
}

function readAssignment(body: Record<string, unknown>): FeedAssignment {
  if (body.assignmentKind === "person") {
    return { kind: "person", personId: body.personId as PersonId };
  }

  return { kind: "shared" };
}
