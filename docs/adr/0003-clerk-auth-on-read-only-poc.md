# Clerk auth gates the read-only dashboard

Access to the dashboard is gated by Clerk authentication, even though the app is
read-only and has no per-user data. The reason is privacy: the page renders a family's
full schedule — including a child's whereabouts by time of day — and it is hosted at a
public Vercel URL. The proxy hides the secret feed URLs, but the *rendered events* would
be exposed to anyone with the link otherwise.

## Considered Options

- **Public, unguessable URL** — simplest, but a single leaked link exposes everything.
- **Shared PIN / basic auth** — cheap protection, but weak and easy to outgrow.
- **Clerk auth (chosen)** — a proper gate with manageable access, accepted as heavier
  than a typical POC needs because the data is genuinely sensitive.

## Consequences

- Auth is purely a gate: there is no per-Viewer state and every Viewer sees the same
  dashboard. The Person model (family members shown) is independent of the Viewer model
  (authenticated humans) — see CONTEXT.md.
- A wall-mounted iPad relies on a persistent Clerk session staying signed in.
