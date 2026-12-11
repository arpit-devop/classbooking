# Architecture

## The moving pieces

One Next.js 15 app (App Router, TypeScript) plus one PostgreSQL database. There is no separate backend.

```
Browser ──HTTP──► Next.js (Vercel)
                    ├─ middleware.ts         cookie present? else redirect to /login (UX only)
                    ├─ app/(app)/**/page.tsx server components: read data by calling services directly
                    ├─ app/api/**/route.ts   JSON API: validate (zod) → call a service → map errors to HTTP
                    └─ server/
                        ├─ auth.ts           sessions table + httpOnly cookie, bcrypt passwords
                        ├─ login-throttle.ts limit on wrong passwords, counted in the database
                        ├─ services/*.ts     all business rules and authorisation
                        ├─ domain/booking-rules.ts   the booking state machine (pure, unit-tested)
                        └─ db/schema.ts      Drizzle schema → SQL migrations in /drizzle
                                   │
                                   ▼ node-postgres pool
                              PostgreSQL (Neon)
```

Layering is **routes → services → data**. Routes and pages are thin: they never contain rules. Every service that returns or changes private data takes an `actor` (the signed-in user) and checks permissions itself. The only services without one are in `public.ts`, for the public schedule and the member link. A rule then holds no matter which page or endpoint calls the service: an instructor calling `POST /api/bookings` directly gets the same 403 the UI would have hidden the button for.

**Reads vs writes.** Pages are server components that call services directly. That's one less network hop, and nothing goes over the wire except rendered HTML/RSC. Every mutation goes through the JSON API from a client component. After the server confirms, the client calls `router.refresh()` so the server components re-render with fresh data. Nothing changes on screen before the server confirms (the design system's motion rule 6).

## Where each piece runs

| Piece | Runs on |
|---|---|
| Next.js pages, API routes | Vercel (Node.js serverless functions) |
| middleware.ts | Vercel edge (only checks the cookie exists) |
| PostgreSQL 17 | Neon (managed, free tier) |
| Local development and tests | `embedded-postgres`, a real Postgres 17 binary started by `npm run db:dev`; no Docker needed |
| Migrations and seed | Run from a developer machine: `DATABASE_URL=… npm run db:migrate` on a database in use, or `db:reset` to wipe it and load demo data |

## One request end to end: staff cancels a booked spot

1. On `/sessions/115` the staff member clicks **Cancel** on a Booked row. `BookingActions` (client) sends `POST /api/bookings/812/cancel`. The button shows its loading state.
2. `middleware.ts` lets the request through because API routes do their own auth.
3. `apiRoute()` in `server/http.ts` resolves the actor from the `sb_session` cookie: SHA-256 of the token, looked up in `auth_sessions`, joined to `users`, and unexpired. No actor means 401.
4. The route calls `cancelBooking(db, actor, 812)`. That function:
   - checks the actor is staff, otherwise 403;
   - opens a transaction and reads the booking;
   - checks the actor can see the session;
   - **locks the session row** with `SELECT … FOR UPDATE`, then re-reads the booking under the lock;
   - asks `transitionError("booked", "cancelled", ctx)` whether the move is legal. Illegal moves get a 422 with a sentence explaining why;
   - updates the booking and inserts a `booking_events` row (old status, new status, actor);
   - calls `promoteFromWaitlist`. Taking the waitlist in `created_at` order, it promotes the earliest member whose membership hasn't expired. Each promotion writes its own event. Expired members are skipped, and the skip is noted in their history;
   - commits. The lock is released, and any other booking request for this session that was waiting on it now sees the new counts.
5. The route returns `{ memberName, promoted: [{ bookingId, memberName }] }`.
6. The client shows the toast "Booking cancelled · **Aarav Shah** moved off the waitlist", flashes the promoted row and refreshes. The server re-renders the table with the new statuses.

## What I deliberately did not build

- **Member logins and self-service booking.** Members are records only, as the brief says. A public schedule and a private link per booking cover the viewing part without accounts.
- **A room management screen.** Rooms come from the seed. Staff and instructor accounts do have one, for the admin.
- **Hard-deleting bookings, or sessions that have bookings.** History is permanent, so a session with bookings can be edited but not deleted.
- **Real-time updates (websockets).** Two staff members looking at the same session see each other's changes on refresh. Correctness doesn't depend on it, because the database lock serialises the writes.
- **A separate API server.** A second deploy, CORS and a second auth story, for no gain at this size.
- **Credit-based pricing, reminder messages and instructor swaps.** Credits would change the booking and cancellation rules that the core goals depend on. Reminders need an email service and scheduled jobs. Swaps need a request and approval flow. The stretch ideas I did build came after all ten goals and are listed in `SUBMISSION.md`.
