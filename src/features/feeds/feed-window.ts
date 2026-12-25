export type FeedWindow = {
  start: Date;
  end: Date;
};

export function getFeedWindow(now: Date): FeedWindow {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 8);

  return { start, end };
}

export function parseFeedWindow(searchParams: URLSearchParams, now = new Date()) {
  const defaultWindow = getFeedWindow(now);
  const windowStart = parseDateParam(searchParams.get("windowStart"));
  const windowEnd = parseDateParam(searchParams.get("windowEnd"));

  return {
    start: windowStart ?? defaultWindow.start,
    end: windowEnd ?? defaultWindow.end,
  };
}

function parseDateParam(value: string | null) {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}
