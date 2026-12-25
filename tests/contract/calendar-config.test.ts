import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  connectGoogleAccount,
  createMemoryCalendarConfigStore,
  disableIcalFeed,
  editIcalFeed,
  listCalendarSources,
  loadConfiguredCalendarEvents,
  removeIcalFeed,
  refreshGoogleAccountIfNeeded,
  saveGoogleCalendar,
  saveIcalFeed,
  testIcalFeedConnection,
} from "../../src/features/calendar/calendar-config.ts";

const windowStart = new Date("2026-06-21T00:00:00.000Z");
const windowEnd = new Date("2026-06-28T00:00:00.000Z");

describe("Calendar configuration", () => {
  test("saves an iCal Feed and lists it without exposing the secret URL", async () => {
    const store = createMemoryCalendarConfigStore();

    await saveIcalFeed(store, {
      name: "School calendar",
      secretUrl: "https://calendar.example/school-secret.ics",
      assignment: { kind: "person", personId: "daughter" },
      color: "#1f7a8c",
      enabled: true,
    });

    const sources = await listCalendarSources(store);

    assert.deepEqual(sources.feeds, [
      {
        id: sources.feeds[0]?.id,
        name: "School calendar",
        assignment: { kind: "person", personId: "daughter" },
        color: "#1f7a8c",
        enabled: true,
        maskedUrl: "https://calendar.example/...secret.ics",
      },
    ]);
    assert.equal(JSON.stringify(sources).includes("school-secret.ics"), false);
  });

  test("edits, replaces, disables, and removes configured iCal Feeds", async () => {
    const store = createMemoryCalendarConfigStore();
    const feed = await saveIcalFeed(store, {
      name: "Family calendar",
      secretUrl: "https://calendar.example/family-old-secret.ics",
      assignment: { kind: "shared" },
      color: "#8a4fff",
      enabled: true,
    });

    await editIcalFeed(store, feed.id, {
      name: "Family shared",
      secretUrl: "https://calendar.example/family-new-secret.ics",
      assignment: { kind: "person", personId: "you" },
      color: "#0f766e",
    });
    await disableIcalFeed(store, feed.id);

    const disabledSources = await listCalendarSources(store);

    assert.deepEqual(disabledSources.feeds, [
      {
        id: feed.id,
        name: "Family shared",
        assignment: { kind: "person", personId: "you" },
        color: "#0f766e",
        enabled: false,
        maskedUrl: "https://calendar.example/...secret.ics",
      },
    ]);
    assert.equal(JSON.stringify(disabledSources).includes("family-old-secret"), false);
    assert.equal(JSON.stringify(disabledSources).includes("family-new-secret"), false);

    await removeIcalFeed(store, feed.id);

    assert.deepEqual(await listCalendarSources(store), { feeds: [] });
  });

  test("loads dashboard Events from enabled configured iCal Feeds only", async () => {
    const store = createMemoryCalendarConfigStore();
    await saveIcalFeed(store, {
      name: "School calendar",
      secretUrl: "https://calendar.example/school-secret.ics",
      assignment: { kind: "person", personId: "daughter" },
      color: "#1f7a8c",
      enabled: true,
    });
    const disabled = await saveIcalFeed(store, {
      name: "Old family calendar",
      secretUrl: "https://calendar.example/old-family-secret.ics",
      assignment: { kind: "shared" },
      color: "#8a4fff",
      enabled: true,
    });
    await disableIcalFeed(store, disabled.id);

    const events = await loadConfiguredCalendarEvents(store, {
      fetchFeed: async (url) => {
        assert.equal(url, "https://calendar.example/school-secret.ics");

        return {
          ok: true,
          text: async () => `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:school-play@example.test
SUMMARY:School play
DTSTART:20260622T180000Z
DTEND:20260622T190000Z
END:VEVENT
END:VCALENDAR`,
        };
      },
      windowEnd,
      windowStart,
    });

    assert.deepEqual(events, [
      {
        id: `${events[0]?.feedId}:school-play@example.test`,
        feedId: events[0]?.feedId,
        title: "School play",
        date: "2026-06-22",
        startsAt: "2026-06-22T18:00:00.000Z",
        endsAt: "2026-06-22T19:00:00.000Z",
        allDay: false,
        assignment: { kind: "person", personId: "daughter" },
      },
    ]);
    assert.equal(JSON.stringify(events).includes("school-secret"), false);
    assert.equal(JSON.stringify(events).includes("old-family-secret"), false);
  });

  test("loads mixed iCal and Google Calendar Events without exposing Google tokens", async () => {
    const store = createMemoryCalendarConfigStore();
    await saveIcalFeed(store, {
      name: "School calendar",
      secretUrl: "https://calendar.example/school-secret.ics",
      assignment: { kind: "person", personId: "daughter" },
      color: "#1f7a8c",
      enabled: true,
    });
    await connectGoogleAccount(store, {
      email: "viewer@example.test",
      accessToken: "google-access-token",
      refreshToken: "google-refresh-token",
      expiresAt: "2026-06-23T12:00:00.000Z",
      scope: "https://www.googleapis.com/auth/calendar.readonly",
    });
    await saveGoogleCalendar(store, {
      googleCalendarId: "primary",
      name: "Dad Google",
      assignment: { kind: "person", personId: "you" },
      color: "#ca8a04",
      enabled: true,
    });
    await saveGoogleCalendar(store, {
      googleCalendarId: "family",
      name: "Family Google",
      assignment: { kind: "shared" },
      color: "#7c3aed",
      enabled: true,
    });

    const sources = await listCalendarSources(store);

    assert.equal(JSON.stringify(sources).includes("google-access-token"), false);
    assert.equal(JSON.stringify(sources).includes("google-refresh-token"), false);
    assert.ok(sources.google);
    assert.equal(sources.google.account?.email, "viewer@example.test");

    const events = await loadConfiguredCalendarEvents(store, {
      fetchFeed: async () => ({
        ok: true,
        text: async () => `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:school-play@example.test
SUMMARY:School play
DTSTART:20260622T180000Z
DTEND:20260622T190000Z
END:VEVENT
END:VCALENDAR`,
      }),
      googleClient: {
        async listEvents(account, calendarId) {
          assert.equal(account.accessToken, "google-access-token");

          if (calendarId === "primary") {
            return [
              {
                id: "google-football",
                summary: "Football",
                start: { dateTime: "2026-06-22T16:00:00.000Z" },
                end: { dateTime: "2026-06-22T17:00:00.000Z" },
                status: "confirmed",
              },
            ];
          }

          return [
            {
              id: "google-holiday",
              summary: "Bank holiday",
              start: { date: "2026-06-23" },
              end: { date: "2026-06-24" },
              status: "confirmed",
            },
            {
              id: "cancelled-google-event",
              summary: "Cancelled",
              start: { dateTime: "2026-06-22T10:00:00.000Z" },
              end: { dateTime: "2026-06-22T10:30:00.000Z" },
              status: "cancelled",
            },
          ];
        },
      },
      windowEnd,
      windowStart,
    });

    assert.deepEqual(
      events.map((event) => ({
        title: event.title,
        date: event.date,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        allDay: event.allDay,
        assignment: event.assignment,
      })),
      [
        {
          title: "Football",
          date: "2026-06-22",
          startsAt: "2026-06-22T16:00:00.000Z",
          endsAt: "2026-06-22T17:00:00.000Z",
          allDay: false,
          assignment: { kind: "person", personId: "you" },
        },
        {
          title: "School play",
          date: "2026-06-22",
          startsAt: "2026-06-22T18:00:00.000Z",
          endsAt: "2026-06-22T19:00:00.000Z",
          allDay: false,
          assignment: { kind: "person", personId: "daughter" },
        },
        {
          title: "Bank holiday",
          date: "2026-06-23",
          startsAt: "2026-06-23T00:00:00.000Z",
          endsAt: "2026-06-24T00:00:00.000Z",
          allDay: true,
          assignment: { kind: "shared" },
        },
      ],
    );
    assert.equal(JSON.stringify(events).includes("google-access-token"), false);
  });

  test("validates iCal Feed URLs and reports non-secret configuration failures", async () => {
    const store = createMemoryCalendarConfigStore();

    await assert.rejects(
      saveIcalFeed(store, {
        name: "Bad calendar",
        secretUrl: "not a url",
        assignment: { kind: "shared" },
        color: "#ef4444",
        enabled: true,
      }),
      /valid http or https Feed URL/,
    );

    const result = await testIcalFeedConnection({
      secretUrl: "https://calendar.example/broken-secret.ics",
      fetchFeed: async () => ({
        ok: false,
        status: 500,
        text: async () => "server error",
      }),
    });

    assert.deepEqual(result, {
      ok: false,
      message: "Feed could not be fetched: HTTP 500",
    });
    assert.equal(JSON.stringify(result).includes("broken-secret"), false);
  });

  test("refreshes expired Google access tokens server-side", async () => {
    const store = createMemoryCalendarConfigStore();

    await connectGoogleAccount(store, {
      email: "viewer@example.test",
      accessToken: "expired-access-token",
      refreshToken: "refresh-token",
      expiresAt: "2026-06-23T10:00:00.000Z",
      scope: "https://www.googleapis.com/auth/calendar.readonly",
    });

    await refreshGoogleAccountIfNeeded(store, {
      now: new Date("2026-06-23T10:01:00.000Z"),
      refreshToken: async (account) => {
        assert.equal(account.refreshToken, "refresh-token");

        return {
          accessToken: "fresh-access-token",
          expiresAt: "2026-06-23T11:01:00.000Z",
        };
      },
    });

    const config = await store.read();

    assert.equal(config.google?.account?.accessToken, "fresh-access-token");
    assert.equal(config.google?.account?.refreshToken, "refresh-token");
    assert.equal(JSON.stringify(await listCalendarSources(store)).includes("fresh"), false);
  });
});
