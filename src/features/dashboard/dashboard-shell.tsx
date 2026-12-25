import {
  CalendarClock,
  CalendarDays,
  Clock3,
  RefreshCw,
  Settings,
  UsersRound,
} from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { loadAppCalendarEvents } from "@/features/calendar/calendar-config";
import {
  FeedConfigurationError,
  FeedFetchError,
  type NormalizedFeedEvent,
} from "@/features/feeds/feed-service";
import { getFeedWindow } from "@/features/feeds/feed-window";
import { AuthControls } from "./auth-controls";
import { ThemeSelector } from "./theme-selector";

const people = [
  { id: "you", name: "You", color: "person-you" },
  { id: "wife", name: "Wife", color: "person-wife" },
  { id: "daughter", name: "Daughter", color: "person-daughter" },
] as const;

const hours = ["7 AM", "9 AM", "11 AM", "1 PM", "3 PM", "5 PM", "7 PM"];
const displayStartMinutes = 7 * 60;
const displayEndMinutes = 20 * 60;
const displayDurationMinutes = displayEndMinutes - displayStartMinutes;

type TimedEvent = {
  id: string;
  personId: (typeof people)[number]["id"];
  title: string;
  timeLabel: string;
  startMinutes: number;
  endMinutes: number;
};

type LaidOutTimedEvent = TimedEvent & {
  lane: number;
  laneCount: number;
};

function layoutTimedEvents(events: TimedEvent[]): LaidOutTimedEvent[] {
  const sortedEvents = [...events].sort(
    (first, second) =>
      first.startMinutes - second.startMinutes ||
      first.endMinutes - second.endMinutes,
  );
  const laidOutEvents: LaidOutTimedEvent[] = [];
  let cluster: TimedEvent[] = [];
  let clusterEnd = 0;

  function flushCluster() {
    if (cluster.length === 0) {
      return;
    }

    const laneEnds: number[] = [];
    const laidOutCluster = cluster.map((event) => {
      const availableLane = laneEnds.findIndex((end) => end <= event.startMinutes);
      const lane = availableLane === -1 ? laneEnds.length : availableLane;

      laneEnds[lane] = event.endMinutes;

      return { ...event, lane, laneCount: 1 };
    });
    const laneCount = laneEnds.length;

    laidOutEvents.push(
      ...laidOutCluster.map((event) => ({
        ...event,
        laneCount,
      })),
    );
    cluster = [];
    clusterEnd = 0;
  }

  for (const event of sortedEvents) {
    if (cluster.length > 0 && event.startMinutes >= clusterEnd) {
      flushCluster();
    }

    cluster.push(event);
    clusterEnd = Math.max(clusterEnd, event.endMinutes);
  }

  flushCluster();

  return laidOutEvents;
}

function eventPositionStyle(event: LaidOutTimedEvent) {
  const startsAfterWindow = event.startMinutes - displayStartMinutes;
  const duration = event.endMinutes - event.startMinutes;
  const laneWidth = 100 / event.laneCount;

  return {
    top: `${(startsAfterWindow / displayDurationMinutes) * 100}%`,
    height: `${(duration / displayDurationMinutes) * 100}%`,
    left: `calc(${event.lane * laneWidth}% + ${event.lane > 0 ? 4 : 0}px)`,
    width: `calc(${laneWidth}% - ${event.laneCount > 1 ? 4 : 0}px)`,
  };
}

async function getDashboardNow() {
  if (process.env.E2E_AUTH_ADAPTER === "enabled") {
    const cookieStore = await cookies();
    const testNow =
      cookieStore.get("e2e_dashboard_now")?.value ?? process.env.E2E_DASHBOARD_NOW;
    const parsedTestNow = testNow ? new Date(testNow) : null;

    if (parsedTestNow && !Number.isNaN(parsedTestNow.getTime())) {
      return parsedTestNow;
    }
  }

  return new Date();
}

function minutesSinceMidnight(date: Date) {
  return date.getHours() * 60 + date.getMinutes();
}

function formatClockTime(date: Date) {
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function minutesSinceUtcMidnight(date: Date) {
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

function formatUtcClockTime(date: Date) {
  return `${date.getUTCHours()}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

function feedEventTimeLabel(event: NormalizedFeedEvent) {
  if (event.allDay) {
    return "All day";
  }

  return `${formatUtcClockTime(new Date(event.startsAt))}-${formatUtcClockTime(
    new Date(event.endsAt),
  )}`;
}

function toTimedEvent(event: NormalizedFeedEvent): TimedEvent | null {
  if (event.allDay || event.assignment.kind !== "person") {
    return null;
  }

  const startsAt = new Date(event.startsAt);
  const endsAt = new Date(event.endsAt);
  const startMinutes = minutesSinceUtcMidnight(startsAt);
  const endMinutes = minutesSinceUtcMidnight(endsAt);

  if (endMinutes <= displayStartMinutes || startMinutes >= displayEndMinutes) {
    return null;
  }

  return {
    id: event.id,
    personId: event.assignment.personId,
    title: event.title,
    timeLabel: feedEventTimeLabel(event),
    startMinutes,
    endMinutes,
  };
}

async function getDashboardFeedEvents(now: Date) {
  const window = getFeedWindow(now);

  try {
    return {
      events: await loadAppCalendarEvents({
        windowEnd: window.end,
        windowStart: window.start,
      }),
      error: null,
    };
  } catch (error) {
    if (error instanceof FeedConfigurationError || error instanceof FeedFetchError) {
      return {
        events: [],
        error: error.message,
      };
    }

    throw error;
  }
}

export async function DashboardShell() {
  const now = await getDashboardNow();
  const feedState = await getDashboardFeedEvents(now);
  const today = dateKey(now);
  const timedEvents = feedState.events
    .filter((event) => event.date === today)
    .map(toTimedEvent)
    .filter((event) => event !== null);
  const topStripEvents = feedState.events.filter(
    (event) =>
      event.date === today && (event.allDay || event.assignment.kind === "shared"),
  );
  const nowMinutes = minutesSinceMidnight(now);
  const showNowLine =
    nowMinutes >= displayStartMinutes && nowMinutes <= displayEndMinutes;
  const nowLineStyle = {
    top: `${((nowMinutes - displayStartMinutes) / displayDurationMinutes) * 100}%`,
  };
  const nowLabel = formatClockTime(now);

  return (
    <main className="dashboard-page">
      <section className="dashboard-shell" aria-labelledby="dashboard-title">
        <header className="dashboard-topbar">
          <div className="title-block">
            <span className="eyebrow">
              <CalendarDays size={18} aria-hidden="true" />
              Today
            </span>
            <h1 id="dashboard-title">Family Planner</h1>
          </div>
          <div className="viewer-status">
            <UsersRound size={18} aria-hidden="true" />
            Shared household view
          </div>
          <ThemeSelector />
          <Link className="auth-action" href="/settings">
            <Settings size={16} aria-hidden="true" />
            Settings
          </Link>
          <AuthControls />
        </header>

        <section className="top-strip" aria-labelledby="top-strip-title">
          <div className="section-heading">
            <h2 id="top-strip-title">Top Strip</h2>
            <span className="feed-status" aria-live="polite">
              <RefreshCw size={15} aria-hidden="true" />
              {feedState.error
                ? "Feed error"
                : `${feedState.events.length} Events loaded`}
            </span>
          </div>
          {topStripEvents.length > 0 ? (
            <div className="top-strip-events">
              {topStripEvents.map((event) => (
                <article
                  aria-label={`${event.title} ${feedEventTimeLabel(event)}`}
                  className="top-strip-event"
                  key={event.id}
                >
                  <span>{feedEventTimeLabel(event)}</span>
                  <strong>{event.title}</strong>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-strip">
              <CalendarClock size={20} aria-hidden="true" />
              <span>
                {feedState.error
                  ? feedState.error
                  : "No all-day or Shared Feed Events"}
              </span>
            </div>
          )}
        </section>

        <section className="day-grid" aria-labelledby="day-grid-title">
          <div className="section-heading">
            <h2 id="day-grid-title">Day Grid</h2>
            <span className="time-window">
              <Clock3 size={15} aria-hidden="true" />
              7 AM-8 PM
            </span>
          </div>
          <div className="grid-board">
            <div className="time-rail" aria-hidden="true">
              {hours.map((hour) => (
                <span key={hour}>{hour}</span>
              ))}
            </div>
            <div className="person-columns">
              {people.map((person) => {
                const personEvents = layoutTimedEvents(
                  timedEvents.filter((event) => event.personId === person.id),
                );

                return (
                  <section
                    aria-label={`${person.name} Day Grid column`}
                    className="person-column"
                    key={person.name}
                  >
                    <div className={`person-pill ${person.color}`}>
                      {person.name}
                    </div>
                    <div
                      aria-label={`${person.name} timed Events from 7 AM to 8 PM`}
                      className="events-layer"
                      role="region"
                    >
                      {showNowLine ? (
                        <div
                          aria-hidden={person.id === "you" ? undefined : true}
                          aria-label={
                            person.id === "you"
                              ? `Current time ${nowLabel}`
                              : undefined
                          }
                          className="now-line"
                          role={person.id === "you" ? "separator" : undefined}
                          style={nowLineStyle}
                        >
                          <span>{nowLabel}</span>
                        </div>
                      ) : null}
                      {personEvents.map((event) => (
                        <article
                          aria-label={`${event.title} ${event.timeLabel}`}
                          className="event-card"
                          key={event.id}
                          style={eventPositionStyle(event)}
                        >
                          <span className="event-time">{event.timeLabel}</span>
                          <strong>{event.title}</strong>
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </section>

        <section className="week-overview" aria-labelledby="week-title">
          <div className="section-heading">
            <h2 id="week-title">Week Overview</h2>
            <span className="feed-status">Empty Window</span>
          </div>
          <div className="week-days" aria-label="Next seven days">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div className="week-day" key={day}>
                <span>{day}</span>
                <b>0</b>
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
