# iCal-only integration; Google via secret iCal URL

The dashboard pulls events exclusively from iCal feeds. Google Calendar is consumed
through its per-calendar **secret iCal URL** rather than the Google Calendar API, so
"Google" and "iCalendar" collapse into a single code path and the POC needs no OAuth,
no consent screen, and no token storage.

## Considered Options

- **Real Google Calendar API (OAuth)** — fresher data and per-app revocation, but a
  large amount of setup (consent screen, token refresh, secure token storage) for a
  read-only family POC.
- **Secret iCal URL (chosen)** — one integration path for all feeds.

## Consequences

- Google feeds can be **hours stale** (Google caches the secret iCal endpoint) and the
  URL cannot be revoked per-app — it must be treated as a secret (see ADR-0002).
- Moving to the Google API later is a non-trivial change, not a config tweak.
