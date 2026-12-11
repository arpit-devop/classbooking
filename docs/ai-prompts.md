# AI prompts

I used Claude Code, an AI coding agent in my editor, for scaffolding, implementation, tests and first drafts of the docs. I wrote the PRD and supplied the design system. The prompts below are the ones I actually sent, in order and unedited. Text in square brackets marks something I pasted or context for a short reply.

---

## 1. Understanding the assignment and choosing a stack

### Prompt
# Here i submitted a prd document that i made first.
> connect to  github  and … give key points of the assignment

> i am thinking of using nextjs what tech stack would be better .


### Result

It summarised the ten goals and the grading criteria. It recommended a full-stack Next.js app with PostgreSQL on Neon, Drizzle ORM, zod, hand-rolled session auth, Tailwind and Vercel. It also pointed out three Postgres features the hard goals depend on:

- row locks for capacity
- a trigger to keep history immutable
- range overlap to detect schedule clashes

I kept Next.js and told it not to add itself as a co-author on commits.

---

## 2. Building the app from my PRD and design system

### Prompt

> [Pasted my PRD: problem, roles, domain model, booking state machine with rejection messages, functional requirements FR1–FR10, NFRs, screens, API sketch, build plan, open questions]
>
> this is the prd and i have added design [path]/Studio Booking which is the design system. feel free to use your creativity 

> dont add env file and docs in the commit 

> 

### Result

It built the schema, services, tests, API routes and UI. It also proposed answers to the PRD's open questions, which I reviewed and recorded in `decisions.md` (Decision 7). It made one change from my PRD: it stored `starts_at timestamptz` instead of `date` + `start_time`. I accepted the reasoning (Decision 5).

Problems found and fixed:

1. **Dates shifted by a day.** `addDays()` parsed `"YYYY-MM-DD"` with `parseISO`, which returns local midnight. On an IST machine this landed on the previous day, so recurring sessions would have been created a day early. Calendar maths now runs in UTC, and a unit test (`src/lib/time.test.ts`) covers month and year rollovers.
2. **Every class showed "0 upcoming sessions" and the same 86% fill rate.** A correlated subquery interpolated `${classes.id}` into raw SQL. Drizzle rendered it unqualified, so it bound to `sessions.id` and every class got the global numbers. A screenshot caught it, not the tests. The column is now qualified as `"classes"."id"`. Two similar subqueries were fixed the same way, and a regression test was added.
3. **Tests intermittently "found no runner".** Windows drive-letter casing (`c:\` vs `C:\`) loaded two copies of Vitest. Tests now run from `C:\`, and the config is `.mts`.
4. **Buttons collapsed.** `px-5` beat the `px-0` override, because Tailwind order isn't "last wins". `cn()` now uses `tailwind-merge`.
5. **A failing test that looked like an app bug.** The test's selector matched a hidden `<dialog>`, but the app was fine. The test now uses `dialog[open]`.

Verified with 35 tests against real Postgres. These cover booking races, waitlist promotion, settlement, immutable history, conflicts, generation, alerts, search and dashboard weeks. I also checked permissions with curl as an instructor (403 and 401 where expected) and ran scripted browser checks in headless Edge, with screenshots of every page.

---

## 3. Dashboard, logo and sign-in image

### Prompt

> IN THE DASHBOARD MEMBERSHIP ALERTS ARE TOO CORNERED AND THERE IS SPACE LEFT IN THE BOTTOM LEFT . FIX THAT . FOR THE ATTENDENCE PER WEEK CHANGE THE COLOR TO BLUE OR PINK AS IN DESIGN SYSTEM. AND MAKE THE COLOR CHANGE WITH CHANGE IN CHART AND TABLE. make a good logo . 

> dashboard the attendance and other are looking too long and the logo design and design on the home page are not looking that good. make them look good and give them a great look and fix the dashboard

### Result

The first attempt filled the empty space. It made the attendance card blue in chart view and pink in table view. The cards were too tall, though, The second attempt shortened the cards and redrew both images.

---

## 4. Checking the goals and choosing stretch features

### Prompt

> are the 10 goals followed properly

> do this properly

> [Pasted the stretch ideas]
>
> which one should i  implement 



### Result

It checked each goal against the code and found two gaps. Sessions of archived classes still appeared in the default lists, and a booking couldn't be cancelled after its session had started. Both were fixed (Decision 7). It then built room use, the public schedule and the waitlist link .

---

## 5. Refining the interface and adding an admin

### Prompt

> add this schedule on the page of signin

> add a schedule link button on the sign in page maintaining the page design and looking of it

> when it shifts to table it makes it large , make it scrollable for data . give an admin account which manages the staff accounts and instructor account .

> why are response slow on clicking

> [Logo image]
>
> use this as logo and change the color of the logo according to the color scheme of the project

### Result

Tables now scroll, an admin account manages staff and instructor accounts, and the logo was recoloured to match the project.

- **Schedule on the sign-in page:** the first attempt put a class list on the page itself. I asked for a link button instead, keeping the design.
- **Slow menu:** the first fix added a loading placeholder. That made pages slower (about 340 ms against 75 ms), because React keeps placeholders on screen for a minimum time. The placeholder was removed, and the clicked tab now highlights immediately.

---

## 6. Deploying

### Prompt

> deployed on vercel and neon using connectors



### Result

it deployed with the Vercel CLI and Vercel's Neon integration. It pointed out that the admin password was shown publicly on the sign-in page, so any visitor could have locked the other demo accounts out. The live admin account now has a private password.

---

## 7. Payroll, weekly bookings and a security review

### Prompt

> [Pasted the remaining stretch ideas]
>


 whatcan be done in the time 

> review the code and check for security concerns if any and check if the code is understadable or can the code be reduced

> yess , just make sure the working is right properly

### Result

It built instructor pay and weekly bookings (Decisions 13 and 14). The review then found four issues: no limit on sign-in attempts, missing security headers, 500 errors on bad input, and a class update that erased the description when it wasn't sent. All were fixed, with tests (Decision 15).

- One finding was wrong. The review said the database certificate wasn't verified, but `pg` already verifies it with `sslmode=require`. The weaker fallback was tightened anyway.
- The pay page showed "32 sessions taught" instead of 30, because co-taught sessions were counted twice. On phones, a large total overflowed its card. Screenshots caught both, and both were fixed.

Verified with 88 passing tests against real Postgres. 88 API responses compared before and after the cleanup were identical, and every demo login, the main pages, pay permissions and the sign-in limit were checked on the live site.

---

## 8. Final check and documentation

### Prompt

> yes



> now before the final submission check if everything is working fine or not

> push 4 and 5 to github and fixes of live site

 their have been 2 released recently . check which one will be good .

> yes do it

### Result

The pending commits were pushed, the live database was updated and the site was redeployed. `SUBMISSION.md` and these documents were completed. The tool chosen was Sepia, which made 31 small wording edits without changing any numbers or quoted prompts.

The final check found two problems:

- The setup steps referred to `.env.example`, which isn't in the repository. The steps now list the two lines to type.
- The dashboard was 7px too wide on phones because of the chart's date labels and hidden menu labels. Both now stay inside their containers, and the live pages were rechecked at phone and desktop widths.