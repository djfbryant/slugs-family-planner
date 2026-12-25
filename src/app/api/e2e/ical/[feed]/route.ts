import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const fixtures = {
  you: `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:vitamins@example.test
SUMMARY:Vitamins
DTSTART:20260621T070500Z
DTEND:20260621T071000Z
END:VEVENT
BEGIN:VEVENT
UID:school-drop-off@example.test
SUMMARY:School drop-off
DTSTART:20260621T081000Z
DTEND:20260621T084000Z
END:VEVENT
BEGIN:VEVENT
UID:reading-prep@example.test
SUMMARY:Reading group prep
DTSTART:20260621T082500Z
DTEND:20260621T090500Z
END:VEVENT
END:VCALENDAR`,
  wife: `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:dentist@example.test
SUMMARY:Dentist appointment
DTSTART:20260621T103000Z
DTEND:20260621T111500Z
END:VEVENT
END:VCALENDAR`,
  daughter: `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:piano@example.test
SUMMARY:Piano lesson with an intentionally long title
DTSTART:20260621T160000Z
DTEND:20260621T170000Z
END:VEVENT
END:VCALENDAR`,
  shared: `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:family-day@example.test
SUMMARY:Family day
DTSTART;VALUE=DATE:20260621
DTEND;VALUE=DATE:20260622
END:VEVENT
END:VCALENDAR`,
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ feed: string }> },
) {
  if (process.env.E2E_AUTH_ADAPTER !== "enabled") {
    return new Response(null, { status: 404 });
  }

  const { feed } = await params;
  const fixture = fixtures[feed as keyof typeof fixtures];

  if (!fixture) {
    return new Response(null, { status: 404 });
  }

  return new NextResponse(fixture, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
    },
  });
}
