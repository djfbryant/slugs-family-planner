import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  loadFeedEvents,
  type FeedAssignment,
  type NormalizedFeedEvent,
} from "../feeds/feed-service.ts";

export type IcalFeedConfig = {
  id: string;
  name: string;
  secretUrl: string;
  assignment: FeedAssignment;
  color: string;
  enabled: boolean;
};

export type GoogleAccountConfig = {
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  scope: string;
};

export type GoogleCalendarConfig = {
  id: string;
  googleCalendarId: string;
  name: string;
  assignment: FeedAssignment;
  color: string;
  enabled: boolean;
};

export type CalendarConfig = {
  feeds: IcalFeedConfig[];
  google?: {
    account?: GoogleAccountConfig;
    calendars: GoogleCalendarConfig[];
  };
};

export type CalendarConfigStore = {
  read(): Promise<CalendarConfig>;
  write(config: CalendarConfig): Promise<void>;
};

type FeedFetchResponse = {
  ok: boolean;
  status?: number;
  text(): Promise<string>;
};

export type LoadConfiguredCalendarEventsInput = {
  fetchFeed?: (url: string) => Promise<FeedFetchResponse>;
  googleClient?: GoogleCalendarClient;
  windowEnd: Date;
  windowStart: Date;
};

export type TestIcalFeedConnectionInput = {
  fetchFeed?: (url: string) => Promise<FeedFetchResponse>;
  secretUrl: string;
};

export type RefreshGoogleAccountInput = {
  now?: Date;
  refreshToken?: (account: GoogleAccountConfig) => Promise<{
    accessToken: string;
    expiresAt: string;
  }>;
};

export type GoogleEvent = {
  id: string;
  summary?: string;
  start: { date?: string; dateTime?: string };
  end: { date?: string; dateTime?: string };
  status?: string;
};

export type GoogleCalendarSummary = {
  id: string;
  name: string;
};

export type GoogleCalendarClient = {
  listCalendars?(account: GoogleAccountConfig): Promise<GoogleCalendarSummary[]>;
  listEvents(
    account: GoogleAccountConfig,
    calendarId: string,
    window: { start: Date; end: Date },
  ): Promise<GoogleEvent[]>;
};

type GoogleEventsResponse = {
  items?: GoogleEvent[];
};

export type SaveIcalFeedInput = {
  name: string;
  secretUrl: string;
  assignment: FeedAssignment;
  color: string;
  enabled: boolean;
};

export type EditIcalFeedInput = Partial<SaveIcalFeedInput>;

export type SaveGoogleCalendarInput = Omit<GoogleCalendarConfig, "id">;

const emptyConfig = {
  feeds: [],
} satisfies CalendarConfig;

export function createFileCalendarConfigStore(
  filePath = process.env.FAMILY_PLANNER_CONFIG_PATH ??
    join(process.cwd(), ".data", "calendar-config.json"),
): CalendarConfigStore {
  return {
    async read() {
      try {
        return normalizeConfig(JSON.parse(await readFile(filePath, "utf8")));
      } catch (error) {
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "ENOENT"
        ) {
          return structuredClone(emptyConfig);
        }

        throw error;
      }
    },
    async write(config) {
      await mkdir(dirname(filePath), { recursive: true });
      const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;

      await writeFile(`${tempPath}`, `${JSON.stringify(config, null, 2)}\n`, "utf8");
      await rename(tempPath, filePath);
    },
  };
}

export function createMemoryCalendarConfigStore(
  initialConfig: CalendarConfig = emptyConfig,
): CalendarConfigStore {
  let config = structuredClone(initialConfig);

  return {
    async read() {
      return structuredClone(config);
    },
    async write(nextConfig) {
      config = structuredClone(nextConfig);
    },
  };
}

export function hasConfiguredCalendarSources(config: CalendarConfig) {
  return (
    config.feeds.some((feed) => feed.enabled) ||
    Boolean(
      config.google?.account &&
        config.google.calendars.some((calendar) => calendar.enabled),
    )
  );
}

export async function saveIcalFeed(
  store: CalendarConfigStore,
  input: SaveIcalFeedInput,
) {
  assertValidFeedUrl(input.secretUrl);

  const config = await store.read();
  const feed = {
    id: `feed_${crypto.randomUUID()}`,
    ...input,
  } satisfies IcalFeedConfig;

  await store.write({
    ...config,
    feeds: [...config.feeds, feed],
  });

  return feed;
}

export async function editIcalFeed(
  store: CalendarConfigStore,
  feedId: string,
  input: EditIcalFeedInput,
): Promise<IcalFeedConfig> {
  const config = await store.read();
  const feedIndex = config.feeds.findIndex((feed) => feed.id === feedId);

  if (feedIndex === -1) {
    throw new CalendarConfigError(`Unknown Feed ${feedId}`);
  }

  const updatedFeed = {
    ...config.feeds[feedIndex],
    ...input,
  };

  assertValidFeedUrl(updatedFeed.secretUrl);

  const feeds = config.feeds.toSpliced(feedIndex, 1, updatedFeed);

  await store.write({ ...config, feeds });

  return updatedFeed;
}

export async function disableIcalFeed(
  store: CalendarConfigStore,
  feedId: string,
) {
  return editIcalFeed(store, feedId, { enabled: false });
}

export async function removeIcalFeed(
  store: CalendarConfigStore,
  feedId: string,
) {
  const config = await store.read();
  const feeds = config.feeds.filter((feed) => feed.id !== feedId);

  if (feeds.length === config.feeds.length) {
    throw new CalendarConfigError(`Unknown Feed ${feedId}`);
  }

  await store.write({ ...config, feeds });
}

export async function connectGoogleAccount(
  store: CalendarConfigStore,
  account: GoogleAccountConfig,
) {
  const config = await store.read();

  await store.write({
    ...config,
    google: {
      account,
      calendars: config.google?.calendars ?? [],
    },
  });
}

export async function saveGoogleCalendar(
  store: CalendarConfigStore,
  input: SaveGoogleCalendarInput,
) {
  const config = await store.read();
  const calendar = {
    id: `google_${crypto.randomUUID()}`,
    ...input,
  } satisfies GoogleCalendarConfig;

  await store.write({
    ...config,
    google: {
      account: config.google?.account,
      calendars: [...(config.google?.calendars ?? []), calendar],
    },
  });

  return calendar;
}

export function createGoogleCalendarClient(): GoogleCalendarClient {
  return {
    async listCalendars(account) {
      const response = await fetch(
        "https://www.googleapis.com/calendar/v3/users/me/calendarList",
        {
          cache: "no-store",
          headers: {
            authorization: `Bearer ${account.accessToken}`,
          },
        },
      );

      if (!response.ok) {
        throw new CalendarConfigError(
          `Google calendars could not be listed: HTTP ${response.status}`,
        );
      }

      const payload = (await response.json()) as {
        items?: { id: string; summary?: string }[];
      };

      return (payload.items ?? []).map((calendar) => ({
        id: calendar.id,
        name: calendar.summary ?? calendar.id,
      }));
    },
    async listEvents(account, calendarId, window) {
      const url = new URL(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          calendarId,
        )}/events`,
      );

      url.searchParams.set("singleEvents", "true");
      url.searchParams.set("orderBy", "startTime");
      url.searchParams.set("timeMin", window.start.toISOString());
      url.searchParams.set("timeMax", window.end.toISOString());

      const response = await fetch(url, {
        cache: "no-store",
        headers: {
          authorization: `Bearer ${account.accessToken}`,
        },
      });

      if (!response.ok) {
        throw new CalendarConfigError(
          `Google Calendar ${calendarId} could not be fetched: HTTP ${response.status}`,
        );
      }

      const payload = (await response.json()) as GoogleEventsResponse;

      return payload.items ?? [];
    },
  };
}

export async function disconnectGoogleAccount(store: CalendarConfigStore) {
  const config = await store.read();

  await store.write({
    ...config,
    google: {
      calendars: [],
    },
  });
}

export async function disableGoogleCalendar(
  store: CalendarConfigStore,
  calendarId: string,
) {
  const config = await store.read();
  const calendars = (config.google?.calendars ?? []).map((calendar) =>
    calendar.id === calendarId ? { ...calendar, enabled: false } : calendar,
  );

  if (!calendars.some((calendar) => calendar.id === calendarId)) {
    throw new CalendarConfigError(`Unknown Google Calendar ${calendarId}`);
  }

  await store.write({
    ...config,
    google: {
      account: config.google?.account,
      calendars,
    },
  });
}

export async function listCalendarSources(store: CalendarConfigStore) {
  const config = await store.read();

  return {
    feeds: config.feeds.map(({ secretUrl, ...feed }) => ({
      ...feed,
      maskedUrl: maskSecretUrl(secretUrl),
    })),
    ...(config.google
      ? {
          google: {
            account: config.google.account
              ? {
                  email: config.google.account.email,
                  expiresAt: config.google.account.expiresAt,
                  scope: config.google.account.scope,
                }
              : null,
            calendars: config.google.calendars,
          },
        }
      : {}),
  };
}

export async function loadConfiguredCalendarEvents(
  store: CalendarConfigStore,
  input: LoadConfiguredCalendarEventsInput,
): Promise<NormalizedFeedEvent[]> {
  const config = await store.read();
  const enabledFeeds = config.feeds.filter((feed) => feed.enabled);

  const iCalEvents =
    enabledFeeds.length > 0
      ? await loadFeedEvents({
          env: Object.fromEntries(
            enabledFeeds.map((feed) => [feed.id, feed.secretUrl] as const),
          ),
          fetchFeed: input.fetchFeed,
          mapping: enabledFeeds.map((feed) => ({
            id: feed.id,
            envVar: feed.id,
            assignment: feed.assignment,
          })),
          windowEnd: input.windowEnd,
          windowStart: input.windowStart,
        })
      : [];
  const googleEvents = await loadConfiguredGoogleEvents(config, input);

  return [...iCalEvents, ...googleEvents].sort(
    (first, second) =>
      first.startsAt.localeCompare(second.startsAt) ||
      first.title.localeCompare(second.title),
  );
}

export async function loadAppCalendarEvents(
  input: LoadConfiguredCalendarEventsInput,
) {
  const store = createFileCalendarConfigStore();
  const config = await store.read();

  if (!hasConfiguredCalendarSources(config)) {
    return loadFeedEvents({
      fetchFeed: input.fetchFeed,
      windowEnd: input.windowEnd,
      windowStart: input.windowStart,
    });
  }

  await refreshGoogleAccountIfNeeded(store);

  return loadConfiguredCalendarEvents(store, {
    ...input,
    googleClient: input.googleClient ?? createGoogleCalendarClient(),
  });
}

export async function refreshGoogleAccountIfNeeded(
  store: CalendarConfigStore,
  input: RefreshGoogleAccountInput = {},
) {
  const config = await store.read();
  const account = config.google?.account;
  const now = input.now ?? new Date();

  if (!account || !account.refreshToken) {
    return;
  }

  if (new Date(account.expiresAt).getTime() - now.getTime() > 60_000) {
    return;
  }

  const refreshed = await (input.refreshToken ?? refreshGoogleAccessToken)(account);

  await store.write({
    ...config,
    google: {
      account: {
        ...account,
        accessToken: refreshed.accessToken,
        expiresAt: refreshed.expiresAt,
      },
      calendars: config.google?.calendars ?? [],
    },
  });
}

export async function testIcalFeedConnection({
  fetchFeed = fetch,
  secretUrl,
}: TestIcalFeedConnectionInput) {
  try {
    assertValidFeedUrl(secretUrl);
  } catch (error) {
    return { ok: false, message: formatConfigError(error) };
  }

  let response: FeedFetchResponse;

  try {
    response = await fetchFeed(secretUrl);
  } catch (error) {
    return {
      ok: false,
      message: `Feed could not be fetched: ${formatConfigError(error)}`,
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      message: `Feed could not be fetched: HTTP ${response.status ?? "error"}`,
    };
  }

  const body = await response.text();

  if (!body.includes("BEGIN:VCALENDAR") || !body.includes("BEGIN:VEVENT")) {
    return {
      ok: false,
      message: "Feed could not be parsed as an iCalendar with Events",
    };
  }

  return { ok: true, message: "Feed is reachable and parseable" };
}

function maskSecretUrl(secretUrl: string) {
  try {
    const url = new URL(secretUrl);
    const path = url.pathname.split("/").filter(Boolean).at(-1);

    return `${url.origin}/...${path ? path.slice(-10) : ""}`;
  } catch {
    return "Invalid URL";
  }
}

function assertValidFeedUrl(secretUrl: string) {
  let url: URL;

  try {
    url = new URL(secretUrl);
  } catch {
    throw new CalendarConfigError("Feed URL must be a valid http or https Feed URL");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new CalendarConfigError("Feed URL must be a valid http or https Feed URL");
  }
}

function formatConfigError(error: unknown) {
  return error instanceof Error ? error.message : "unknown error";
}

function normalizeConfig(value: unknown): CalendarConfig {
  if (!value || typeof value !== "object") {
    return structuredClone(emptyConfig);
  }

  const config = value as Partial<CalendarConfig>;

  return {
    feeds: Array.isArray(config.feeds) ? config.feeds : [],
    ...(config.google
      ? {
          google: {
            account: config.google.account,
            calendars: Array.isArray(config.google.calendars)
              ? config.google.calendars
              : [],
          },
        }
      : {}),
  };
}

async function refreshGoogleAccessToken(account: GoogleAccountConfig) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new CalendarConfigError("Google OAuth is not configured");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: account.refreshToken,
    }),
  });

  if (!response.ok) {
    throw new CalendarConfigError(
      `Google access token could not be refreshed: HTTP ${response.status}`,
    );
  }

  const payload = (await response.json()) as {
    access_token: string;
    expires_in: number;
  };

  return {
    accessToken: payload.access_token,
    expiresAt: new Date(Date.now() + payload.expires_in * 1000).toISOString(),
  };
}

export class CalendarConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalendarConfigError";
  }
}

async function loadConfiguredGoogleEvents(
  config: CalendarConfig,
  input: LoadConfiguredCalendarEventsInput,
): Promise<NormalizedFeedEvent[]> {
  const account = config.google?.account;
  const googleClient = input.googleClient;
  const calendars = (config.google?.calendars ?? []).filter(
    (calendar) => calendar.enabled,
  );

  if (!account || !googleClient || calendars.length === 0) {
    return [];
  }

  const events = await Promise.all(
    calendars.map(async (calendar) => {
      const googleEvents = await googleClient.listEvents(account, calendar.googleCalendarId, {
        end: input.windowEnd,
        start: input.windowStart,
      });

      return googleEvents
        .filter((event) => event.status !== "cancelled")
        .map((event) => normalizeGoogleEvent(calendar, event))
        .filter(
          (event) =>
            new Date(event.endsAt) > input.windowStart &&
            new Date(event.startsAt) < input.windowEnd,
        );
    }),
  );

  return events.flat();
}

function normalizeGoogleEvent(
  calendar: GoogleCalendarConfig,
  event: GoogleEvent,
): NormalizedFeedEvent {
  const start = normalizeGoogleEventDate(event.start);
  const end = normalizeGoogleEventDate(event.end);

  return {
    id: `${calendar.id}:${event.id}`,
    feedId: calendar.id,
    title: event.summary ?? "Untitled Event",
    date: start.date.toISOString().slice(0, 10),
    startsAt: start.date.toISOString(),
    endsAt: end.date.toISOString(),
    allDay: start.allDay,
    assignment: calendar.assignment,
  };
}

function normalizeGoogleEventDate(value: GoogleEvent["start"]) {
  if (value.date) {
    return { date: new Date(`${value.date}T00:00:00.000Z`), allDay: true };
  }

  if (!value.dateTime) {
    throw new CalendarConfigError("Google Event is missing a start or end date");
  }

  return { date: new Date(value.dateTime), allDay: false };
}
