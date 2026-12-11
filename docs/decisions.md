# Decisions

## Decision 1: Lock the session row for every capacity-changing operation

- **Chose:** Book, cancel, auto-promote and capacity edits all start with `SELECT … FROM sessions WHERE id = $1 FOR UPDATE` inside a transaction. Then they count and write.
- **Rejected:**
  - (a) counting and inserting without a lock: two requests both see one free spot, both insert Booked, and the room is over capacity;
  - (b) `SERIALIZABLE` isolation: correct, but callers must retry on serialization failures;
  - (c) a stored `booked_count` column with a CHECK: you still need the lock to keep it right, and it's one more thing to drift.
- **Why:** The double-booking of the last spot is the first failure in the brief. A row lock makes concurrent requests queue per session, so the second one sees the first one's booking and is waitlisted. A test fires three requests at one remaining spot and asserts exactly one Booked.

## Decision 2: Booking history is append-only, enforced by a database trigger

- **Chose:** A `booking_events` table, with a `BEFORE UPDATE OR DELETE` row trigger and a `BEFORE TRUNCATE` trigger that raise an exception. The API has no edit or delete endpoint for events. A correction is a new note.
- **Rejected:** Relying on the absence of an endpoint. That only stops the UI; a future bug, a script, or a staff member with SQL access through the app's connection could still rewrite history. Also rejected: revoking UPDATE/DELETE grants. Neon's free tier gives one owner role, and owners bypass grants.
- **Why:** The brief says nothing in the timeline can be edited "including by studio staff". A trigger makes that a property of the data, not of the UI. The only way history disappears is a full schema drop in the demo reset script.

## Decision 3: Pages call services directly; mutations go through a JSON API

- **Chose:** Server components call `services/*` for reads. Client components `fetch('/api/...')` for writes, then `router.refresh()`.
- **Rejected:**
  - (a) everything through the API, with client-side fetching: more loading states, and a waterfall on every page;
  - (b) Server Actions for mutations: less code, but no explicit HTTP surface to point at, test with curl, or check status codes for 403s.
- **Why:** Authorisation lives in the services, so both paths get identical checks. The explicit API makes "an instructor calling the create-booking API directly gets 403" demonstrable (`curl` returns `{"error":"Only studio staff can create bookings."} 403`).

## Decision 4: Own session-based auth instead of Auth.js or JWT

- **Chose:** bcrypt password hashes; a random 32-byte token in an httpOnly, SameSite=Lax cookie; only its SHA-256 stored in `auth_sessions`.
- **Rejected:**
  - Auth.js credentials provider: its email/password mode is JWT-only and discouraged in its own docs;
  - stateless JWTs: you can't revoke them on logout, and a role change waits for expiry.
- **Why:** About 80 lines that I can explain completely. Logout really ends the session, and a stolen database dump doesn't leak usable tokens.

## Decision 5: Store a session's start as one `timestamptz`, not a date plus a time

- **Chose:** `sessions.starts_at timestamptz`. The studio-local date and time are derived with one configured timezone (`NEXT_PUBLIC_STUDIO_TZ`, default Asia/Kolkata). "Today" and "this week" on the dashboard are computed in SQL with `at time zone`.
- **Rejected:** Separate `date` and `time` columns, which is what my PRD originally specified.
- **Why:** Overlap checks (`startA < endB && startB < endA`), "has this session started?" and sorting all need an instant. With separate columns every query rebuilt one, and every comparison with `now()` silently depended on the server's timezone. Vercel runs in UTC; the studio isn't.
- **Later reversed:** The PRD (§4) had `date` + `start_time`. I switched before writing the schema, once I listed the queries that would touch the columns: overlap detection, "session started" for settlement, the dashboard's day and week buckets. Every one wanted a single instant. The cost is that the form and the generator convert local date + time with `fromZonedTime`. A test pins `studioInstant("2026-12-09","06:30")` to `01:00Z`.

## Decision 6: Recurring generation is partial-success, and conflict checks run under one advisory lock

- **Chose:** Generate one session per matching weekday inside a single transaction. Dates that clash with the room or the instructor (as primary *or* co-instructor) are skipped and reported with a reason; the rest are created. All schedule changes take `pg_advisory_xact_lock(724001)` first.
- **Rejected:**
  - all-or-nothing generation: one clash in a 12-week range would block the other 11 weeks;
  - an exclusion constraint alone: it can't see co-instructors in another table, and its error can't say which class is in the way.
- **Why:** The brief asks for a report of created vs skipped. Without the lock, two concurrent schedule edits could both see a room free and both take it. Schedule edits are rare, so serialising them studio-wide costs nothing.

## Decision 7: What happens at the edges of the booking lifecycle

I wrote these down because the brief leaves them open:
- **Cancelling a Booked booking after the session starts needs a reason.** Staff only, and the reason goes into the permanent history. Nobody is promoted into a session that has already started. Waitlisted bookings can be cancelled any time without one.
  - **Later reversed:** I first blocked these cancellations outright, so a no-show couldn't be hidden as a cancellation. But the brief says a Booked booking can be cancelled and sets no time limit, and staff do need to correct real mistakes. A required, permanent reason keeps the record honest without the block.
- **Sessions of archived classes are hidden from the Sessions and My sessions lists by default.** A "Show archived (n)" button appears when there are any, because archiving doesn't cancel a session that members are booked on. The class page, the dashboard, bookings and the API still include them.
- **Auto-promotion skips members whose membership has since expired.** They stay waitlisted, and a note goes into their history. The rule "an expired member cannot create a new booking" shouldn't be sidestepped by a promotion.
- **Raising a session's capacity promotes from the waitlist immediately.** Lowering it below the current booked count is rejected with the count.
- **A session with any bookings can't be deleted.** Its history must keep pointing at a real session. Staff edit it instead.
- **Re-booking after a cancellation creates a new booking row**, so each booking's timeline stays simple. The partial unique index allows it.
- **A dismissed alert stores the expiry date it was dismissed for.** It's hidden only while the member's current expiry equals that date. Renewing changes the date, so the alert returns when the new date comes within 7 days.

## Decision 8: Real Postgres for local development and tests, not an in-process substitute

- **Chose:** The `embedded-postgres` package, which downloads and runs a real Postgres 17 binary. That's the same major version as Neon, with no Docker.
- **Rejected:** PGlite (Postgres compiled to WASM, running in-process). It's attractive because there's no server at all, but it serves one connection. The concurrency test for Decision 1 would pass trivially and prove nothing.
- **Why:** The interesting behaviour lives in the database: row locks, the trigger, the partial unique index, `at time zone`. Tests have to exercise it for real.

## Decision 9: Members see their waitlist place through a private link, not an account

- **Chose:** Each booking has a random UUID (`bookings.public_token`). Staff copy `/b/<token>` and send it to the member. The page shows the booking's status and live place in line.
- **Rejected:**
  - member logins: a third role, sign-up and password resets, all to show one number;
  - a link with the booking id in it: ids are sequential, so anyone could read other people's bookings by counting.
- **Why:** The brief has two roles and no member accounts. A v4 UUID can't be guessed. Links do get forwarded, so the page shows a first name only, with no surname, email or staff notes, and it tells search engines not to index it. There is no way to revoke a link yet.
- **The place is worked out on every read**, using the same ordering as promotion. A stored number would need updating on every cancel.

## Decision 10: The public schedule is a separate query, not the staff one with fields removed

- **Chose:** `services/public.ts` holds the only services that take no actor. Each one names its columns, and tests pin the exact list.
- **Why:** If the public page reused `listSessions`, a field added later for staff would leak to everyone by default.

## Decision 11: Room use is measured against assumed opening hours

- **Chose:** Time in use is a share of 06:00-22:00, every day, for every room. The page says so.
- **Why:** The app has no opening-hours setting. Percentages count only the part of a session inside those hours, so they can't pass 100%. Changing the hours is two constants in `room-utilization.ts`.

## Decision 12: An admin role on top of staff, with accounts deactivated and not deleted

- **Chose:** A third role, `admin`. It can do everything staff can, plus add staff and instructor accounts, edit them, reset passwords, and deactivate or reactivate them. Staff checks go through one `isStaff` helper, so the new role couldn't miss one.
- **Rejected:**
  - letting every staff member manage accounts: anyone at the desk could lock out a colleague;
  - deleting accounts: booking history and sessions point at them, and history can't be rewritten.
- **Resetting a password or deactivating an account ends that person's sign-ins at once.** Login sessions are rows in the database, so there is no token left to expire (see Decision 4).
- **A deactivated instructor keeps their upcoming sessions** but can't be given new ones. The admin is told how many sessions need a new instructor. Removing them automatically would leave sessions with nobody teaching.
- **Admin accounts can't be created or changed in the app,** only with `npm run admin:create`. No one signed in can lock the admin out.
- **Roles can't be changed.** Sessions need their instructor to stay an instructor, so someone who changes jobs gets a new account.

## Decision 13: Pay is worked out from dated rates, not stored

- **Chose:** A rate row per instructor with a start date. Pay for a month is computed on read: every finished session pays its primary instructor and each co-instructor the rate in force on that day.
- **Rejected:**
  - one `rate` column on the instructor: a raise would silently change what past months say;
  - storing a pay amount on each session: one more number to keep right whenever an instructor, co-instructor or rate is corrected.
- **Why:** A correction to a session or a rate shows up in the total straight away. A session with no rate is flagged and left out of the total, so it can't pass as unpaid work at zero.
- **What it doesn't do:** a past month isn't locked after it is paid. A real payroll would need a "close month" step that keeps a copy.
- **Staff can't see pay,** only the admin can. An instructor sees their own, and the server ignores a request for anyone else's.

## Decision 14: A weekly booking is many ordinary bookings, and partial success is fine

- **Chose:** Each week goes through the same `createBooking` as a single booking, inside one transaction with a savepoint per week. If the first session can't be booked, nothing is. A later week that can't be is skipped and reported.
- **Rejected:**
  - a separate "series" table and its own rules: the capacity, waitlist and duplicate checks would exist twice and drift;
  - all or nothing: one missing or already booked week would block the rest.
- **Later weeks stop when the membership ends,** which is stricter than a single booking (that checks today's date only). Nobody picked those dates one by one, so the app shouldn't quietly book past the end of a membership.
- **Cost:** there is no "cancel the whole series". Each week is cancelled on its own.

## Decision 15: The sign-in limit lives in the database and is per network address

- **Chose:** 8 wrong passwords per email and address, and 40 per address, in 15 minutes. The attempt is written before it is counted, so a burst of parallel guesses can't slip under the limit. A test sends 30 at once.
- **Rejected:**
  - counting in memory: Vercel runs several instances that share none;
  - locking the account itself: anyone who knows an email could lock its owner out.
- **Cost:** someone guessing from many addresses at once is slowed but not stopped. A real studio should add a second factor for the admin.
