# Plan

> Drafted with AI assistance.

## How I split the work

I wrote a PRD first (problem, roles, domain model, booking state machine, API sketch). I then split the build by **risk to data integrity**, not by screen:

| # | Focus | Estimate |
|---|---|---|
| 1 | Repo, stack, schema + migrations, local Postgres, auth | 2 h |
| 2 | Booking service: state machine, row locks, auto-promotion, history, tests | 2.5 h |
| 3 | Classes and sessions services, conflict detection, recurring generation, co-instructors | 2 h |
| 4 | Members, alerts, server-side booking search, dashboard queries, CSV, seed | 1.5 h |
| 5 | API routes and UI against the Studio Booking design system | 2.5 h |
| 6 | Deploy, docs, SUBMISSION.md | 1.5 h |

## Order and why

1. **Schema and the append-only trigger first.** Everything else depends on the data model, and the immutability rule is cheapest to get right before any code writes events.
2. **The booking state machine and its concurrency, with tests, before any UI.** The failures the brief describes happen here: over-capacity, missed waitlist promotions, expired members booking. A pure `booking-rules.ts` plus integration tests against real Postgres let me check the rules before any screen depended on them.
3. **The remaining services, each with tests.**
4. **Seed data.** It's deterministic and follows the same rules, so the UI had realistic numbers to render from the start.
5. **API, then UI.** By then each screen only had to show what a service returned and call an endpoint.
6. **Docs alongside.** Decisions were noted when they were made.
7. **Stretch features last,** once all ten goals worked: room use, the public schedule, the waitlist link, admin accounts, instructor pay, then weekly bookings. I picked the ones that mostly read existing data or reuse an existing rule, so they couldn't break a core goal.
8. **A security and code review at the end,** which led to the sign-in limit, the response headers, clearer errors for bad input, and removing duplicated rules.

## Estimated vs actual

The estimate was 12 hours. The actual total was approximately 10 to 11 hours. That is one figure for the whole project, not a log per session.

- The service layer took about as long as estimated. Two bugs were caught by tests and screenshots rather than by reading code (see `ai-prompts.md`): a timezone drift in date maths, and Drizzle binding a subquery column to the wrong table.
- The UI took longer than estimated. The design system is detailed (capacity columns, hero chart, timeline, motion rules), and checking it needed a screenshot loop.
- Deployment went through the Vercel CLI, with Neon added through Vercel's own integration, in the same region as the app (Singapore).

## What I cut

- Member self-service booking, credit-based pricing, reminder messages and instructor swaps.
- A room management screen; the seed provides the rooms.
- Real-time updates between two open browsers.
- Keyset pagination and trigram search indexes. They're noted in `schema.md` as the first fixes at 100× data.
- A drawer for booking detail (motion.md mentions one). It's a full page instead, which is simpler and can be linked to.
