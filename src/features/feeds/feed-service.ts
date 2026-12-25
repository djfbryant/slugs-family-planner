export type PersonId = "you" | "wife" | "daughter";

export type FeedAssignment =
  | { kind: "person"; personId: PersonId }
  | { kind: "shared" };

export type FeedMapping = {
  id: string;
  envVar: string;
  assignment: FeedAssignment;
};

export type NormalizedFeedEvent = {
  id: string;
  feedId: string;
  title: string;
  date: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  assignment: FeedAssignment;
};

type FeedFetchResponse = {
  ok: boolean;
  status?: number;
  text(): Promise<string>;
};

export type LoadFeedEventsInput = {
  env?: Record<string, string | undefined>;
  fetchFeed?: (url: string) => Promise<FeedFetchResponse>;
  mapping?: readonly FeedMapping[];
  windowEnd: Date;
  windowStart: Date;
};

type ParsedDate = {
  date: Date;
  allDay: boolean;
};

type ParsedIcalEvent = {
  uid: string | null;
  title: string;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
};

export class FeedConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeedConfigurationError";
  }
}

export class FeedFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeedFetchError";
  }
}

export const defaultFeedMapping = [
  {
    id: "you",
    envVar: "FAMILY_PLANNER_FEED_YOU_URL",
    assignment: { kind: "person", personId: "you" },
  },
  {
    id: "wife",
    envVar: "FAMILY_PLANNER_FEED_WIFE_URL",
    assignment: { kind: "person", personId: "wife" },
  },
  {
    id: "daughter",
    envVar: "FAMILY_PLANNER_FEED_DAUGHTER_URL",
    assignment: { kind: "person", personId: "daughter" },
  },
  {
    id: "shared",
    envVar: "FAMILY_PLANNER_FEED_SHARED_URL",
    assignment: { kind: "shared" },
  },
] as const satisfies readonly FeedMapping[];

export async function loadFeedEvents({
  env = process.env,
  fetchFeed = fetchFeedWithoutCaching,
  mapping = defaultFeedMapping,
  windowEnd,
  windowStart,
}: LoadFeedEventsInput): Promise<NormalizedFeedEvent[]> {
  const feedEvents = await Promise.all(
    mapping.map(async (feed) => {
      const feedUrl = env[feed.envVar];

      if (!feedUrl) {
        throw new FeedConfigurationError(
          `Missing Feed configuration for ${feed.id} (${feed.envVar})`,
        );
      }

      let response: FeedFetchResponse;

      try {
        response = await fetchFeed(feedUrl);
      } catch (error) {
        throw new FeedFetchError(
          `Failed to fetch configured Feed ${feed.id}: ${formatError(error)}`,
        );
      }

      if (!response.ok) {
        throw new FeedFetchError(
          `Failed to fetch configured Feed ${feed.id}: HTTP ${
            response.status ?? "error"
          }`,
        );
      }

      const iCal = await response.text();

      return parseIcalEvents(iCal).map((event, index) =>
        normalizeEvent(feed, event, index),
      );
    }),
  );

  return feedEvents
    .flat()
    .filter((event) => eventIntersectsWindow(event, windowStart, windowEnd))
    .sort(
      (first, second) =>
        first.startsAt.localeCompare(second.startsAt) ||
        first.title.localeCompare(second.title),
    );
}

function normalizeEvent(
  feed: FeedMapping,
  event: ParsedIcalEvent,
  index: number,
): NormalizedFeedEvent {
  const stableId = event.uid ?? `event-${index}`;

  return {
    id: `${feed.id}:${stableId}`,
    feedId: feed.id,
    title: event.title,
    date: event.startsAt.toISOString().slice(0, 10),
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt.toISOString(),
    allDay: event.allDay,
    assignment: feed.assignment,
  };
}

function eventIntersectsWindow(
  event: NormalizedFeedEvent,
  windowStart: Date,
  windowEnd: Date,
) {
  return new Date(event.endsAt) > windowStart && new Date(event.startsAt) < windowEnd;
}

function parseIcalEvents(iCal: string): ParsedIcalEvent[] {
  const unfoldedLines = iCal.replace(/\r?\n[ \t]/g, "");
  const lines = unfoldedLines.split(/\r?\n/);
  const events: string[][] = [];
  let currentEvent: string[] | null = null;

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      currentEvent = [];
      continue;
    }

    if (line === "END:VEVENT") {
      if (currentEvent) {
        events.push(currentEvent);
      }
      currentEvent = null;
      continue;
    }

    if (currentEvent) {
      currentEvent.push(line);
    }
  }

  return events.map(parseIcalEvent).filter((event) => event !== null);
}

function parseIcalEvent(lines: string[]): ParsedIcalEvent | null {
  const properties = new Map<string, string[]>();

  for (const line of lines) {
    const separatorIndex = line.indexOf(":");

    if (separatorIndex === -1) {
      continue;
    }

    const rawName = line.slice(0, separatorIndex);
    const name = rawName.split(";")[0].toUpperCase();
    const value = line.slice(separatorIndex + 1);
    const existingValues = properties.get(name) ?? [];

    properties.set(name, [...existingValues, `${rawName}:${value}`]);
  }

  const startLine = properties.get("DTSTART")?.[0];

  if (!startLine) {
    return null;
  }

  const start = parseIcalDateProperty(startLine);
  const endLine = properties.get("DTEND")?.[0];
  const end = endLine
    ? parseIcalDateProperty(endLine)
    : defaultEndForStart(start);
  const uid = readPropertyValue(properties.get("UID")?.[0]) ?? null;
  const title = readPropertyValue(properties.get("SUMMARY")?.[0]) ?? "Untitled Event";

  return {
    uid,
    title: unescapeIcalText(title),
    startsAt: start.date,
    endsAt: end.date,
    allDay: start.allDay,
  };
}

function parseIcalDateProperty(line: string): ParsedDate {
  const [rawName, value] = splitProperty(line);
  const allDay = rawName.toUpperCase().includes("VALUE=DATE") || /^\d{8}$/.test(value);

  if (allDay) {
    return { date: parseIcalDate(value), allDay };
  }

  return { date: parseIcalDateTime(value), allDay };
}

function defaultEndForStart(start: ParsedDate): ParsedDate {
  const durationMs = start.allDay ? 24 * 60 * 60 * 1000 : 30 * 60 * 1000;

  return {
    date: new Date(start.date.getTime() + durationMs),
    allDay: start.allDay,
  };
}

function readPropertyValue(line: string | undefined) {
  if (!line) {
    return null;
  }

  return splitProperty(line)[1];
}

function splitProperty(line: string) {
  const separatorIndex = line.indexOf(":");

  return [line.slice(0, separatorIndex), line.slice(separatorIndex + 1)] as const;
}

function parseIcalDate(value: string) {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(4, 6)) - 1;
  const day = Number(value.slice(6, 8));

  return new Date(Date.UTC(year, month, day));
}

function parseIcalDateTime(value: string) {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(4, 6)) - 1;
  const day = Number(value.slice(6, 8));
  const hour = Number(value.slice(9, 11));
  const minute = Number(value.slice(11, 13));
  const second = Number(value.slice(13, 15) || "0");

  return new Date(Date.UTC(year, month, day, hour, minute, second));
}

function unescapeIcalText(value: string) {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function formatError(error: unknown) {
  return error instanceof Error ? error.message : "unknown error";
}

async function fetchFeedWithoutCaching(url: string) {
  return fetch(url, { cache: "no-store" });
}
