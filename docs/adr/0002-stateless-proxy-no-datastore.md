# Stateless fetch-on-load proxy, no datastore

There is no database and no scheduled background job. A stateless Vercel function
fetches the configured iCal feeds on demand, parses them (expanding recurring rules),
and returns JSON. The dashboard calls it on load and re-fetches every ~15 minutes while
open. "Periodic pull" therefore means *while someone is viewing*, not a true background
refresh.

The function exists for two reasons beyond convenience: browsers **cannot** fetch
Google/Apple iCal URLs directly (no CORS headers), and it is the only place the **secret
feed URLs** live — they are stored as Vercel **environment variables** and never sent to
the browser. The person/colour mapping that references them is a committed config file.

## Considered Options

- **Vercel Cron + datastore (KV/Postgres)** — true background refresh that survives with
  nobody watching, at the cost of a datastore, a cron job, and cache-invalidation logic.
- **Fetch-on-load proxy (chosen)** — for a read-only wall display showing "today", the
  data only needs to be fresh while it is actually on screen.

## Consequences

- No history, no offline cache: if all feeds are unreachable, the page has nothing to
  show until they recover.
- Adding background refresh later means introducing a datastore — a deliberate step, not
  a config change.
