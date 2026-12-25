# Family Planner Dashboard

A read-only, glanceable dashboard of a single household's upcoming events, optimised
for a landscape iPad on the wall. It pulls events from calendar feeds and shows today
in detail plus a light look at the week ahead.

## Language

### People & viewers

**Person**:
A family member whose events are shown on the dashboard (You, Wife, Daughter). Each
Person owns a column in the day grid. A concept *displayed* on the dashboard.
_Avoid_: User, account, member

**Viewer**:
An authenticated human looking at the dashboard (gated by Clerk). The dashboard shows
the same view to every Viewer; there is no per-Viewer state. Distinct from a Person.
_Avoid_: User, login

### Calendars

**Feed**:
A single iCal URL that events are pulled from. A Feed is either assigned to one Person
or marked Shared. The unit of iCal configuration. Feed URLs are saved server-side and
masked in settings/API responses.
_Avoid_: Calendar, source, subscription, integration

**Google Calendar Source**:
A Google Calendar selected from a connected Google account. It is assigned to one
Person or marked Shared and normalizes into the same Event contract as Feeds.
_Avoid_: Feed, secret iCal URL

**Shared Feed**:
A Feed belonging to the whole household rather than one Person (e.g. Family, Holidays).
Its events render in the Top Strip, never in a Person column.
_Avoid_: Family calendar, group calendar

### Events

**Event**:
A single dated occurrence pulled from a Feed within the window. Recurring rules are
already expanded into individual Events before display.
_Avoid_: Appointment, entry, item

**All-day Event**:
An Event with no clock time (birthday, holiday, school INSET day). Rendered in the Top
Strip rather than placed in the timed grid.
_Avoid_: Full-day event

### Layout regions

**Day Grid**:
The hero region: today's timed Events laid out by clock time, one column per Person,
within bounded display hours, with a "now" line.
_Avoid_: Timeline, schedule view

**Top Strip**:
The band above the Day Grid holding All-day Events and *all* Shared Feed Events (a timed
shared Event loses its clock position and appears here).
_Avoid_: Header, banner

**Week Overview**:
The compact secondary region: a 7-day glance showing event presence (dots/counts) per
Person per day. Not a full week grid.
_Avoid_: Week view, agenda

**Window**:
What the dashboard covers: today (shown in detail) plus the 7 days of the Week Overview.
The effective filter, since no per-Event filtering is applied.
_Avoid_: Range, horizon, period
