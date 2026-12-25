import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  loadFeedEvents,
  type FeedMapping,
} from "../../src/features/feeds/feed-service.ts";

const windowStart = new Date("2026-06-21T00:00:00.000Z");
const windowEnd = new Date("2026-06-28T00:00:00.000Z");

const mapping = [
  {
    id: "you-feed",
    envVar: "TEST_YOU_FEED_URL",
    assignment: { kind: "person", personId: "you" },
  },
  {
    id: "shared-feed",
    envVar: "TEST_SHARED_FEED_URL",
    assignment: { kind: "shared" },
  },
] satisfies FeedMapping[];

describe("Feed proxy contract", () => {
  test("returns normalized Event JSON from configured iCal Feeds inside the Window", async () => {
    const events = await loadFeedEvents({
      env: {
        TEST_YOU_FEED_URL: "https://feeds.example/you.ics",
        TEST_SHARED_FEED_URL: "https://feeds.example/shared.ics",
      },
      fetchFeed: async (url) => {
        if (url === "https://feeds.example/you.ics") {
          return {
            ok: true,
            text: async () => `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:school-drop-off@example.test
SUMMARY:School drop-off
DTSTART:20260621T081000Z
DTEND:20260621T084000Z
END:VEVENT
BEGIN:VEVENT
UID:outside-window@example.test
SUMMARY:Outside Window
DTSTART:20260702T081000Z
DTEND:20260702T084000Z
END:VEVENT
END:VCALENDAR`,
          };
        }

        return {
          ok: true,
          text: async () => `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:family-day@example.test
SUMMARY:Family day
DTSTART;VALUE=DATE:20260622
DTEND;VALUE=DATE:20260623
END:VEVENT
END:VCALENDAR`,
        };
      },
      mapping,
      windowEnd,
      windowStart,
    });

    assert.deepEqual(events, [
      {
        id: "you-feed:school-drop-off@example.test",
        feedId: "you-feed",
        title: "School drop-off",
        date: "2026-06-21",
        startsAt: "2026-06-21T08:10:00.000Z",
        endsAt: "2026-06-21T08:40:00.000Z",
        allDay: false,
        assignment: { kind: "person", personId: "you" },
      },
      {
        id: "shared-feed:family-day@example.test",
        feedId: "shared-feed",
        title: "Family day",
        date: "2026-06-22",
        startsAt: "2026-06-22T00:00:00.000Z",
        endsAt: "2026-06-23T00:00:00.000Z",
        allDay: true,
        assignment: { kind: "shared" },
      },
    ]);
    assert.equal(JSON.stringify(events).includes("feeds.example"), false);
  });

  test("fails clearly when a mapped Feed URL is not configured", async () => {
    await assert.rejects(
      loadFeedEvents({
        env: {
          TEST_SHARED_FEED_URL: "https://feeds.example/shared.ics",
        },
        fetchFeed: async () => {
          throw new Error("fetch should not be called");
        },
        mapping,
        windowEnd,
        windowStart,
      }),
      (error) => {
        assert.equal(error instanceof Error, true);
        assert.match((error as Error).message, /you-feed/);
        assert.match((error as Error).message, /TEST_YOU_FEED_URL/);
        assert.equal((error as Error).message.includes("feeds.example"), false);
        return true;
      },
    );
  });

  test("fails clearly when a configured Feed cannot be fetched", async () => {
    await assert.rejects(
      loadFeedEvents({
        env: {
          TEST_YOU_FEED_URL: "https://feeds.example/you.ics",
          TEST_SHARED_FEED_URL: "https://feeds.example/shared.ics",
        },
        fetchFeed: async (url) => ({
          ok: url !== "https://feeds.example/you.ics",
          status: 503,
          text: async () => "",
        }),
        mapping,
        windowEnd,
        windowStart,
      }),
      (error) => {
        assert.equal(error instanceof Error, true);
        assert.match((error as Error).message, /you-feed/);
        assert.match((error as Error).message, /HTTP 503/);
        assert.equal((error as Error).message.includes("https://feeds.example"), false);
        return true;
      },
    );
  });
});
