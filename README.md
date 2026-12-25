# Grant Pipeline and Award Tracker

A Head Start Solutions member tool. It scores grant opportunities go or no-go, plans each
application backward from its deadline, and turns every award's terms into a compliance
calendar with spending and match pace. Each award carries a Trace funder code for TRACE.

Stack: Next.js 15 (App Router, TypeScript) on Vercel, Vercel Postgres (Neon), Resend for email.
Same look and the same sign-in model as the TRACE platform.

## Pages

| Path | What it is |
| --- | --- |
| `/` | Public pitch page |
| `/request-access` | Visitor asks for an account and chooses a password (waits for approval) |
| `/sign-in`, `/reset-password` | Sign-in; one-time password links made by an admin |
| `/admin` | Head Start Solutions only: approve, deny, pause, remove accounts, password links |
| `/app` | Dashboard: weighted pipeline, win rate, needs attention, pace alerts |
| `/app/pipeline` | Board (drag between stages) and list |
| `/app/grants/[id]` | Details and funder log, Go or no-go, Application plan, Award and compliance, Spending |
| `/app/awards` | Every award, next due date, pace, match; Trace Key funder code export (.csv) |
| `/app/calendar` | All dates (list or month), mark done, download .ics |
| `/app/settings` | Hourly cost, SAM.gov expiry, UEI, fiscal year, federal spend, reminder emails |

Each organization has its own workspace. When a request looks like it comes from an organization that
already has one, the admin page asks whether to add the person to it or start a separate workspace.

## The rules (src/lib/grants, tested in grants.test.ts)

- `scoring.ts`: eligibility gate (any No = no-go), weighted score (mission 25, competitiveness 20,
  value 20, capacity 15, relationship 10, strategic 10; Go at 3.5+, Discuss 2.8 to 3.4),
  lead time by funder type in working days, cost of applying against expected value (warn under 10x),
  win chance = (wins + 5 × prior) / (decided + 5).
- `plan.ts`: task templates per funder type counted back in working days; submit 2 working days early;
  tasks already past are marked compressed.
- `compliance.ts`: report dates per period, federal closeout at 120 days (90 for subawards,
  2 CFR 200.344), extension decision 30 days before the end, renewal review 90 days before,
  records 3 years after the final report, SAM.gov renewal 60 days before expiry,
  prior-approval checklist (200.308).
- `pace.ts`: spending and match against time elapsed, flagged at ±10 points.
- `dates.ts`: US federal holidays (observed) and working-day math.

## Set up on Vercel

1. Push this folder to a new GitHub repository and import it as a new Vercel project.
2. In the Vercel project, open **Storage**, create a **Postgres** (Neon) database and connect it.
   That sets `DATABASE_URL`. Tables create themselves on first use.
3. Environment variables:
   - `RESEND_API_KEY`: from Resend (can reuse the TRACE key).
   - `CONTACT_TO`: who gets access-request emails (Matt's address).
   - `ADMIN_EMAILS` (optional): comma-separated admin emails; defaults to Matt's business email.
   - `CRON_SECRET`: any long random string. Vercel sends it to the daily reminder job.
   - `RESEND_FROM` (later): a sender on a verified domain, e.g. `Grant Pipeline <grants@yourdomain>`.
     Reminder emails to members start only when this is set.
4. Redeploy. Sign in at `/sign-in` with the admin email; the first time, a 6-digit code is emailed
   so you can set the admin password.

## Develop

```
npm install
DATABASE_URL=postgres://... npm run dev
npm test
```
