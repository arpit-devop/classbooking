# Submission

## Links

- **GitHub repository:** https://github.com/arpit-devop/classbooking
- **Live application:** https://classbooking-ten.vercel.app

## Notes for the reviewer

- Use the staff and instructor demo accounts on the login page. Each has a one-click fill button. The admin login is shared privately.
- The app runs on Vercel with Neon Postgres. Neon's free tier suspends the database after about 5 minutes idle, so **the first request after a quiet period can take a few seconds** while it wakes.
- The demo data is dated relative to the day it was seeded. It includes 8 weeks of history, 2 weeks ahead, expired and expiring members, full sessions with waitlists, and sessions earlier today still to be marked.
- Good things to try:
  - As staff, open a full session and cancel a Booked row: the earliest eligible waitlisted member is promoted, and the toast names them.
  - Try booking Priya Nair, whose membership is expired.
  - Generate a schedule over dates that clash with existing classes.
  - As an instructor, open `/api/bookings` or another instructor's session URL directly.
- Timezone: studio times are Asia/Kolkata (`NEXT_PUBLIC_STUDIO_TZ`).

## Demo credentials

Password for the staff and instructor accounts: `studio123`. The live admin password is shared privately, so a visitor cannot lock others out. A local copy seeded with `npm run db:reset` uses `studio123` for the admin too.

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@studio.test | Shared privately |
| Studio staff | maya@studio.test | studio123 |
| Studio staff | rohan@studio.test | studio123 |
| Instructor (primary on Yoga) | ananya@studio.test | studio123 |
| Instructor (primary on Salsa, co-instructor on HIIT Sat and Contemporary Fri) | kabir@studio.test | studio123 |
| Instructor | leah@studio.test | studio123 |
| Instructor | dev@studio.test | studio123 |

## Stack

| Layer | What you used | Why |
|-------|---------------|-----|
| Frontend | Next.js 15 App Router, React 19, Tailwind v4 mapped to the Studio Booking design tokens, lucide icons | Server components render data directly; the design system's tokens become utilities, so there are no hex values in components |
| Backend | Next.js route handlers plus a service layer; Drizzle ORM; zod validation; own cookie sessions with bcrypt | One deploy; every rule and permission check lives in services the API and pages both use |
| Database | PostgreSQL 17 (Neon); embedded Postgres locally and in tests | Row locks, partial unique indexes, triggers and `at time zone` carry the integrity rules |
| Hosting | Vercel (app) + Neon (database), both free tiers | No app server that sleeps when idle; Neon wakes in seconds |

## Goal checklist

| # | Goal | Status | Notes |
|---|---|---|---|
| 1 | Accounts and roles | Done | Email/password, staff and instructor, plus an admin who manages both kinds of account (`/accounts`). Every service checks role and session ownership; instructors calling staff endpoints get 403 |
| 2 | Classes | Done | Create, edit, archive and restore. Archive only sets `archived_at`; sessions and bookings are untouched. Session lists hide archived classes by default, with a "Show archived (n)" button |
| 3 | Sessions inside classes | Done | Duration and capacity prefill from the class and can be overridden. Edit and delete, but a session with bookings can't be deleted (history is permanent). Room and instructor clashes are rejected |
| 4 | Booking lifecycle | Done | Booked or Waitlisted on creation; expired members rejected; cancelling a Booked spot promotes the earliest eligible waitlisted member; settled only after start; cancelling a Booked spot after start needs a reason, kept in the history; every other move gets a 422 with a reason. Concurrency-safe via row locks (tested) |
| 5 | Co-instructors | Done | Staff add and remove them, with clash checks. "My sessions" lists every session where the instructor is primary or co-instructor |
| 6 | Finding bookings | Done | Search, class/session/status filters, three sorts, pagination with total and per-status counts, all in SQL and scoped to the viewer |
| 7 | Recurring schedule + CSV | Done | Weekly pattern over a date range; result lists created and skipped sessions with reasons. Per-session attendance CSV with escaping and formula-injection guard |
| 8 | Dashboard | Done | Sessions today, bookings today, no-shows this week, members waitlisted now; by status; by class; attended per week for 8 weeks (zero-filled). Scoped for instructors |
| 9 | History you cannot rewrite | Done | `booking_events`, append-only by database trigger; created, status changes (old → new, who, when) and notes; no edit controls anywhere |
| 10 | Expiring membership alerts | Done | Expiry within 7 days or past; nav bell badge; dismiss is tied to the expiry date, so a renewed date that comes due again brings the alert back |

### Stretch goals

| Idea | Where | Notes |
|---|---|---|
| Room utilization reporting | Sessions → Room use (`/sessions/rooms`) | Staff only. Sessions, hours, time in use and spots filled per room, plus a weekday by hour heatmap. Assumes rooms are open 06:00-22:00 |
| Public class schedule | `/schedule`, linked from the login page | No sign-in. Upcoming sessions of active classes with spots left; no member details |
| Waitlist position for members | Open any booking → Member's link | Staff send the member a private link showing their status and live place in line. Staff and instructors also see "#2 in line" on the session page |
| Instructor payroll | Admin: Accounts → Instructor pay. Instructor: My pay (`/pay`) | Monthly pay from finished sessions, with a CSV. Rates have a start date, so a raise never changes earlier months. Co-instructors are paid their own rate. Instructors see only their own pay; staff see none. The rates in the demo are made up |
| Recurring member bookings | Session page → Book a member → Repeat | The same class, day and time for 2 to 12 weeks. The result lists each week as booked, waitlisted or skipped, with the reason |

### Security

- Sign-in allows 8 wrong passwords per email and 40 in total from one network address in 15 minutes, then answers 429. A stranger can't lock someone else out.
- Passwords are stored as bcrypt hashes, and login tokens only as SHA-256 hashes. Logging out, resetting a password or deactivating an account ends the login on the server.
- Response headers stop other sites from framing the app. Invalid input gets a 400 with a reason.

## Deploying

1. Create a Neon project and copy the **pooled** connection string.
2. From this repo: `DATABASE_URL="<neon url>" npm run db:reset` to migrate and seed.
3. Import the GitHub repo in Vercel and set the env vars `DATABASE_URL` (same string) and `NEXT_PUBLIC_STUDIO_TZ=Asia/Kolkata`. Deploy.

For a real studio, don't use the demo accounts. Run `db:migrate` in place of `db:reset`, then create the admin with `ADMIN_PASSWORD="<password>" npm run admin:create -- <email> "<name>"`.

### Running it locally

1. `npm install`
2. Create a file named `.env.local` with these two lines:

   ```
   DATABASE_URL=postgres://postgres:postgres@localhost:54329/classbooking
   NEXT_PUBLIC_STUDIO_TZ=Asia/Kolkata
   ```
3. `npm run db:dev`, and leave it running. It starts a local Postgres, with no Docker needed.
4. In a second terminal: `npm run db:reset`, then `npm run dev`, and open http://localhost:3000.

Tests need step 3 running: `npm test`.

## How much time did you actually spend?

Approximately 10 to 11 hours in total, within the 12-hour guide. This covers planning, implementation, testing, deployment and documentation.

## What would you do next, with another 12 hours?

- Trigram indexes and keyset pagination for booking search (the first things to break at scale; see `schema.md`).
- A staff "promote now" action for when an expired member on the waitlist renews.
- Cancelling or moving a whole weekly booking at once. Each week is cancelled on its own today.
- A room management screen, and a way for people to change their own password.
- An end-to-end Playwright suite in CI, covering the browser checks I ran by hand.

## What are you least happy with in this codebase, and why?

- **Raw SQL fragments inside Drizzle queries.** The dashboard and the count subqueries interpolate columns into `sql` templates, and that already caused one real bug (unqualified columns binding to the wrong table). It needs either consistently qualified raw SQL or real joins with `GROUP BY`.
- **The waitlist after the session starts.** Waitlisted bookings on past sessions stay "Waitlisted" forever. The dashboard counts only upcoming ones, but a closing state (e.g. "Expired from waitlist") would be cleaner.
- **Session lists use one correlated count subquery per row.** Fine at studio size, but not how I'd leave it.
