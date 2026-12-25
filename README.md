# slugs-family-planner

A family planner application.

## Getting started

Install dependencies:

```bash
npm install
```

Create a local environment file from the example and add the Clerk keys:

```bash
cp .env.local.example .env.local
```

Required Clerk variables:

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
```

Optional legacy Feed variables:

```bash
FAMILY_PLANNER_FEED_YOU_URL=https://calendar.example/you-secret.ics
FAMILY_PLANNER_FEED_WIFE_URL=https://calendar.example/wife-secret.ics
FAMILY_PLANNER_FEED_DAUGHTER_URL=https://calendar.example/daughter-secret.ics
FAMILY_PLANNER_FEED_SHARED_URL=https://calendar.example/shared-secret.ics
```

Logged-in Viewers can manage persisted iCal Feeds from `/settings`. Saved Feed URLs are
stored server-side and masked in settings/API responses. By default local configuration
is written to `.data/calendar-config.json`; set `FAMILY_PLANNER_CONFIG_PATH` to use a
different durable secret-backed path.

Optional Google Calendar OAuth variables:

```bash
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/calendar/google/callback
```

The app requests the read-only Calendar scope and stores OAuth tokens server-side.

Run the app locally:

```bash
npm run dev
```

Then open http://localhost:3000.

## Tests

Run the contract and high-level dashboard route tests:

```bash
npm test
```

Run only the high-level dashboard route tests:

```bash
npm run test:e2e
```

The E2E tests use a local auth adapter so they can verify signed-out and authenticated
dashboard behavior without real Clerk keys. The app itself still requires Clerk keys for
normal local development.
