# AI prompts

I used Claude Code (an AI coding agent in my editor) for scaffolding, implementation, tests and doc drafts. I wrote the PRD and gave it the design system. Below are the prompts I actually sent, in order, and what went wrong. Short ones such as "run it" and "commit the changes" are left out.

## Understanding the assignment and choosing a stack

### Prompt
> "connect to this github [repo URL] and dont add you as contributor … understand the assignment"
>
> "i am thinking of using nextjs what tech stack would you recommend"

### What I got
It summarised the ten goals and the grading criteria, and recommended Next.js full stack, PostgreSQL on Neon, Drizzle ORM, zod, hand-rolled session auth, Tailwind and Vercel. It also flagged the three Postgres features the hard goals depend on: row locks for capacity, a trigger for immutable history, and range overlap for schedule clashes.

### What I corrected
I kept Next.js. I told it not to add itself as a co-author on commits, and later not to commit env files or the docs folder until I'd reviewed them.

## Building the app from my PRD and design system

### Prompt
> [Pasted my PRD: problem, roles, domain model, booking state machine with rejection messages, functional requirements FR1–FR10, NFRs, screens, API sketch, build plan, open questions]
> "this is the prd and i have added design [path]/Studio Booking which is the design system. feel free to use your creativity and dont disturb me"
>
> Follow-up mid-build: "make small commits … and dont add env file and docs in the commit and dont add your name in the co author"
>
> Follow-up: "push to github some things now"

### What I got
- A schema, services, tests, API routes and UI.
- Answers to the PRD's open questions. I reviewed them and recorded them in `decisions.md` (Decision 7).
- It deviated from my PRD in one place: it stored `starts_at timestamptz` instead of `date` + `start_time`, and I accepted the reasoning (Decision 5).

### What went wrong, and what was done about it

1. **Dates shifted by a day.** The first `addDays()` helper parsed `"YYYY-MM-DD"` with `date-fns` `parseISO`. That gives *local* midnight, and on an IST machine `.toISOString()` then lands on the previous day. Recurring generation would have created sessions one day early. **Fix:** calendar maths in UTC, plus a unit test (`src/lib/time.test.ts`) for month and year rollovers.

2. **Every class showed "0 upcoming sessions" and the same 86% fill rate.** The class list used a correlated subquery written as `` sql`… where s.class_id = ${classes.id}` ``. Drizzle renders column references *unqualified* when the outer query has no joins, so `"id"` inside `from sessions s` bound to `sessions.id`. Every class got the global numbers. The tests didn't catch it; a screenshot of the Classes page did. **Fix:** qualify the outer column explicitly (`"classes"."id"`), apply the same fix to two similar subqueries in members and alerts, and add a regression test asserting per-class and per-member counts. Interpolating ORM columns into raw SQL is less safe than it looks.

3. **Tests "found no runner" intermittently.** Vitest failed with `Cannot read properties of undefined (reading 'config')` depending on the shell. The cause was Windows drive-letter casing (`c:\` vs `C:\`) loading two copies of vitest. **Fix:** run tests from a `C:\` working directory; rename the config to `.mts`.

4. **Buttons collapsed.** The week-strip arrow buttons rendered as empty circles, because `px-5` from the base style beat the `px-0` override (Tailwind utility order isn't "last wins"). **Fix:** `tailwind-merge` in `cn()`, configured to know the design system's `text-*` size classes.

5. **A test that looked like an app bug.** The browser test for "booking an expired member is refused" clicked nothing, because the selector matched a hidden `<dialog>`. The app was fine, and the fix was `dialog[open]` in the test. It's easy to "fix" working code to satisfy a bad test.

### How the output was verified at this stage
- **Unit and integration tests** run against real Postgres, 35 at this point. They cover:
  - a three-way race for one remaining spot;
  - promotion order, and skipping expired members;
  - settlement timing and instructor ownership;
  - that UPDATE and DELETE on history are rejected by the database;
  - conflict detection including co-instructors;
  - partial-success generation;
  - alert dismissal and return;
  - server-side search, scoping, and literal `%` in search;
  - the dashboard's zero-filled weeks.
- **curl against the API as an instructor:** creating a booking or a class returns 403, another instructor's session returns 403, and no cookie returns 401.
- **Scripted browser runs (headless Edge):** log in, cancel a booked spot and see "X moved off the waitlist", try to book an expired member and see the server's message. Every page was also captured in a screenshot, for staff and for an instructor.

## Fixing the dashboard, logo and sign-in image

### Prompts
> "IN THE DASHBOARD MEMBERSHIP ALERTS ARE TOO CORNERED AND THERE IS SPACE LEFT IN THE BOTTOM LEFT . FIX THAT . FOR THE ATTENDENCE PER WEEK CHANGE THE COLOR TO BLUE OR PINK AS IN DESIGN SYSTEM. AND MAKE THE COLOR CHANGE WITH CHANGE IN CHART AND TABLE. make a good logo . and image in the homepage in the element image must be yoga fitness related and look reallife or animated whichever looks good"
>
> "dashboard the attendance and other are looking too long and the logo design and design on the home page are not looking that good. make them look good and give them a great look and fix the dashboard"

### What I got, and what I corrected
The first attempt filled the empty space and made the attendance card blue for the chart and pink for the table. But the cards came out too tall, and I didn't like the logo or the illustration, so I sent it back. The second attempt made the cards shorter and redrew both images. I later replaced that logo with my own image.

## Checking the goals and choosing stretch features

### Prompts
> "are the 10 goals followed properly"
>
> "I haven't started the archived-sessions fix or the staff-only late cancel yet; say if you want them. do this properly"
>
> [Pasted the stretch ideas] "which one should i do that is easier to implement and not break the system"
>
> "do the first three properly"

### What I got
A check of each goal against the code, which found two gaps: sessions of archived classes still filled the default lists, and a booking couldn't be cancelled after its session had started. Both were fixed (Decision 7). After that came room use, the public schedule and the waitlist link (Decisions 9 to 11).

## Refining the interface and adding the admin

### Prompts
> "add this schedule on the page of signin", then "add a schedule link button on the sign in page maintaining the page design and looking of it"
>
> "when it shifts to table it makes it large , make it scrollable for data . give an admin account which manages the staff accounts and instructor account ."
>
> "why are these giving response slow on clicking"
>
> [Logo image] "use this as logo and change the color of the logo according to the color scheme of the project"

### What I corrected, and what went wrong
1. **The schedule on the sign-in page.** The first attempt put a list of classes on the page itself. I stopped it and asked for a link button that kept the design.
2. **The slow menu.** The first fix added a loading placeholder, which made pages *slower*: about 340 ms against 75 ms, because React keeps a placeholder on screen for a minimum time. **Fix:** remove it, and highlight the clicked tab at once.

## Deploying

### Prompts
> "deploy on vercek and neon using connectors"
>
> "lock down the live admin login as described? do this"

### What I got
No Vercel or Neon connector was available, so it used the Vercel CLI and Vercel's Neon integration. It pointed out that the admin password was public on the sign-in page, where any visitor could have locked the other demo accounts out. The admin now has a private password on the live site.

## Payroll, weekly bookings and a security review

### Prompts
> [Pasted the remaining stretch ideas] "tell me which are possible"
>
> "yes do whatcan be done"
>
> "review the code and check for security concerns if any and check if the code is understadable or can the code be reduced"
>
> "yess , just make sure the working is right properly"

### What I got
Instructor pay and weekly bookings (Decisions 13 and 14), then a review that found no limit on sign-in attempts, missing response headers, 500 errors on bad input, and a class update that erased the description when it wasn't sent. All were fixed, with tests (Decision 15).

### What went wrong, and what was done about it
1. **A wrong security finding.** The review said the live site didn't verify the database's certificate. Checking how the `pg` library reads `sslmode=require` showed that it already did. The weak setting in the code only applied to addresses without it, and was fixed anyway.
2. **A misleading total.** The pay page first said "32 sessions taught" when there were 30, because co-taught sessions were counted twice. A look at the screenshot caught it.
3. **A total that didn't fit.** On a phone, a large amount ran out of its card. This was also found from a screenshot, not a test.

### How the output was verified
- **88 tests** pass against real Postgres.
- **Before and after the cleanup,** 88 API responses for admin, staff and two instructors were compared. None differed.
- **On the live site,** every demo login, the main pages, pay permissions and the sign-in limit were checked after deploying.

## Final check and documentation

### Prompts
> "There are 8 commits waiting. Should I push them to GitHub, update the live database and deploy? yes"
>
> "Should I add the new features to SUBMISSION.md, then commit and push it with docs/? … do did but dont push it github. number of hours write 10 to 11 in a professional language"
>
> "now before the final submission check if everything is working fine or not"
>
> "push 4 and 5 to github and fixes of live site"
>
> "install the latest humaniser like blader for making the documents look good and human made. their have been 2 released recently . check which one will be good ."
>
> "yes do it, but dont push to github"

### What I got
The live site was updated and checked, and `SUBMISSION.md` and these documents were filled in. The wording tool was Sepia, a set of editing instructions for Claude Code. It made 31 small wording edits across the documents, and the numbers and quoted prompts stayed the same.

### What went wrong, and what was done about it
1. **The setup steps didn't work.** `SUBMISSION.md` told reviewers to copy `.env.example`, which isn't in the repository because every env file is ignored. Setting the project up from a fresh clone showed this. **Fix:** the steps now list the two lines to type.
2. **The dashboard scrolled sideways on phones.** It was 7px too wide, because of the chart's date labels and some hidden menu labels. **Fix:** both now stay inside their containers, and the live pages were checked again at phone and desktop widths.
