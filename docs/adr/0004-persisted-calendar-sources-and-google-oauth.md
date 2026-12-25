# Persisted calendar sources and Google OAuth

Issue 9 supersedes the stateless/env-only Feed configuration from ADR-0002. Issue 10
supersedes the iCal-only Google decision from ADR-0001.

The app now owns calendar source configuration. Logged-in Viewers can manage iCal Feeds
from a protected settings area, and saved iCal URLs are stored server-side and returned
only in masked form. The dashboard reads persisted sources first, falling back to the
legacy environment Feed variables only when no persisted source exists.

Google Calendar is a first-class source type. Viewers connect Google using the
least-privilege read-only Calendar OAuth scope:

```text
https://www.googleapis.com/auth/calendar.readonly
```

OAuth access and refresh tokens are stored server-side in the same configuration store
and are never returned by settings or dashboard responses. Selected Google calendars
normalize into the same Event shape as iCal Feeds, including all-day Event handling,
Person assignment, Shared Top Strip routing, cancelled Event filtering, and Window
filtering.

## Consequences

- The local default store is `.data/calendar-config.json`, which is gitignored because
  it contains secrets.
- Production deployments should set `FAMILY_PLANNER_CONFIG_PATH` to a durable,
  protected file path or replace the store with managed secret storage.
- Google OAuth requires `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and a callback URL
  matching `/api/calendar/google/callback` unless `GOOGLE_REDIRECT_URI` is set.
- Token refresh is represented in the persisted model but should be hardened with a
  managed secret store before broader multi-household use.
