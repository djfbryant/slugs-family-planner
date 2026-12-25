import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireViewer } from "@/auth/viewer-gate";
import {
  createFileCalendarConfigStore,
  disableIcalFeed,
  disableGoogleCalendar,
  disconnectGoogleAccount,
  editIcalFeed,
  listCalendarSources,
  removeIcalFeed,
  saveGoogleCalendar,
  saveIcalFeed,
} from "@/features/calendar/calendar-config";
import type { FeedAssignment, PersonId } from "@/features/feeds/feed-service";

const people = [
  { id: "you", name: "You" },
  { id: "wife", name: "Wife" },
  { id: "daughter", name: "Daughter" },
] as const;

const defaultColors = ["#0f766e", "#2563eb", "#ca8a04", "#e11d48"];

export default async function SettingsPage() {
  await requireViewer();

  const sources = await listCalendarSources(createFileCalendarConfigStore());

  return (
    <main className="settings-page">
      <section className="settings-shell" aria-labelledby="settings-title">
        <header className="settings-topbar">
          <div>
            <span className="eyebrow">Settings</span>
            <h1 id="settings-title">Calendar Sources</h1>
          </div>
          <Link className="auth-action" href="/">
            Dashboard
          </Link>
        </header>

        <section className="settings-section" aria-labelledby="ical-title">
          <div className="section-heading">
            <h2 id="ical-title">iCal Feeds</h2>
            <span className="feed-status">{sources.feeds.length} saved</span>
          </div>

          <form action={addIcalFeedAction} className="settings-form">
            <label>
              Name
              <input name="name" required />
            </label>
            <label>
              Secret URL
              <input name="secretUrl" required type="url" />
            </label>
            <AssignmentFields />
            <label>
              Colour
              <select name="color" defaultValue={defaultColors[0]}>
                {defaultColors.map((color) => (
                  <option key={color} value={color}>
                    {color}
                  </option>
                ))}
              </select>
            </label>
            <button className="auth-action primary" type="submit">
              Add Feed
            </button>
          </form>

          <div className="source-list">
            {sources.feeds.map((feed) => (
              <article className="source-row" key={feed.id}>
                <form action={editIcalFeedAction} className="source-edit-form">
                  <input name="sourceId" type="hidden" value={feed.id} />
                  <label>
                    Name
                    <input name="name" defaultValue={feed.name} required />
                  </label>
                  <label>
                    Saved URL
                    <input value={feed.maskedUrl} readOnly />
                  </label>
                  <label>
                    Replace URL
                    <input name="secretUrl" type="url" />
                  </label>
                  <AssignmentFields assignment={feed.assignment} />
                  <label>
                    Colour
                    <select name="color" defaultValue={feed.color}>
                      {defaultColors.map((color) => (
                        <option key={color} value={color}>
                          {color}
                        </option>
                      ))}
                    </select>
                  </label>
                  <input
                    name="enabled"
                    type="hidden"
                    value={feed.enabled ? "true" : "false"}
                  />
                  <button className="auth-action" type="submit">
                    Save
                  </button>
                </form>
                <div className="source-actions">
                  <form action={disableIcalFeedAction}>
                    <input name="sourceId" type="hidden" value={feed.id} />
                    <button
                      className="auth-action"
                      disabled={!feed.enabled}
                      type="submit"
                    >
                      Disable
                    </button>
                  </form>
                  <form action={removeIcalFeedAction}>
                    <input name="sourceId" type="hidden" value={feed.id} />
                    <button className="auth-action" type="submit">
                      Remove
                    </button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="settings-section" aria-labelledby="google-title">
          <div className="section-heading">
            <h2 id="google-title">Google Calendar</h2>
            <span className="feed-status">
              {sources.google?.account ? sources.google.account.email : "Not connected"}
            </span>
          </div>
          <div className="source-actions">
            <Link className="auth-action primary" href="/api/calendar/google/start">
              Connect Google
            </Link>
            {sources.google?.account ? (
              <>
                <Link className="auth-action" href="/api/calendar/google/calendars">
                  Available Calendars
                </Link>
                <form action={disconnectGoogleAction}>
                  <button className="auth-action" type="submit">
                    Disconnect
                  </button>
                </form>
              </>
            ) : null}
          </div>
          {sources.google?.account ? (
            <form action={addGoogleCalendarAction} className="settings-form">
              <label>
                Google Calendar ID
                <input name="googleCalendarId" required />
              </label>
              <label>
                Name
                <input name="name" required />
              </label>
              <AssignmentFields />
              <label>
                Colour
                <select name="color" defaultValue={defaultColors[1]}>
                  {defaultColors.map((color) => (
                    <option key={color} value={color}>
                      {color}
                    </option>
                  ))}
                </select>
              </label>
              <button className="auth-action primary" type="submit">
                Add Google Calendar
              </button>
            </form>
          ) : null}

          <div className="source-list">
            {sources.google?.calendars.map((calendar) => (
              <article className="source-row compact" key={calendar.id}>
                <strong>{calendar.name}</strong>
                <span>{calendar.googleCalendarId}</span>
                <div className="source-actions">
                  <span>{calendar.enabled ? "Enabled" : "Disabled"}</span>
                  <form action={disableGoogleCalendarAction}>
                    <input name="calendarId" type="hidden" value={calendar.id} />
                    <button
                      className="auth-action"
                      disabled={!calendar.enabled}
                      type="submit"
                    >
                      Disable
                    </button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}

function AssignmentFields({ assignment }: { assignment?: FeedAssignment }) {
  const assignmentKind = assignment?.kind ?? "shared";
  const personId =
    assignment?.kind === "person" ? assignment.personId : people[0].id;

  return (
    <>
      <label>
        Assignment
        <select name="assignmentKind" defaultValue={assignmentKind}>
          <option value="shared">Shared</option>
          <option value="person">Person</option>
        </select>
      </label>
      <label>
        Person
        <select name="personId" defaultValue={personId}>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

async function addIcalFeedAction(formData: FormData) {
  "use server";

  await requireViewer();
  await saveIcalFeed(createFileCalendarConfigStore(), {
    name: readRequiredFormValue(formData, "name"),
    secretUrl: readRequiredFormValue(formData, "secretUrl"),
    assignment: readAssignment(formData),
    color: readRequiredFormValue(formData, "color"),
    enabled: true,
  });
  revalidatePath("/settings");
}

async function editIcalFeedAction(formData: FormData) {
  "use server";

  await requireViewer();

  const secretUrl = String(formData.get("secretUrl") ?? "").trim();

  await editIcalFeed(createFileCalendarConfigStore(), readRequiredFormValue(formData, "sourceId"), {
    name: readRequiredFormValue(formData, "name"),
    ...(secretUrl ? { secretUrl } : {}),
    assignment: readAssignment(formData),
    color: readRequiredFormValue(formData, "color"),
    enabled: formData.get("enabled") !== "false",
  });
  revalidatePath("/settings");
}

async function disableIcalFeedAction(formData: FormData) {
  "use server";

  await requireViewer();
  await disableIcalFeed(
    createFileCalendarConfigStore(),
    readRequiredFormValue(formData, "sourceId"),
  );
  revalidatePath("/settings");
}

async function removeIcalFeedAction(formData: FormData) {
  "use server";

  await requireViewer();
  await removeIcalFeed(
    createFileCalendarConfigStore(),
    readRequiredFormValue(formData, "sourceId"),
  );
  revalidatePath("/settings");
}

async function addGoogleCalendarAction(formData: FormData) {
  "use server";

  await requireViewer();
  await saveGoogleCalendar(createFileCalendarConfigStore(), {
    googleCalendarId: readRequiredFormValue(formData, "googleCalendarId"),
    name: readRequiredFormValue(formData, "name"),
    assignment: readAssignment(formData),
    color: readRequiredFormValue(formData, "color"),
    enabled: true,
  });
  revalidatePath("/settings");
}

async function disableGoogleCalendarAction(formData: FormData) {
  "use server";

  await requireViewer();
  await disableGoogleCalendar(
    createFileCalendarConfigStore(),
    readRequiredFormValue(formData, "calendarId"),
  );
  revalidatePath("/settings");
}

async function disconnectGoogleAction() {
  "use server";

  await requireViewer();
  await disconnectGoogleAccount(createFileCalendarConfigStore());
  revalidatePath("/settings");
}

function readAssignment(formData: FormData): FeedAssignment {
  if (formData.get("assignmentKind") === "person") {
    return {
      kind: "person",
      personId: readRequiredFormValue(formData, "personId") as PersonId,
    };
  }

  return { kind: "shared" };
}

function readRequiredFormValue(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? "").trim();

  if (!value) {
    throw new Error(`Missing ${name}`);
  }

  return value;
}
