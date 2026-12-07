# Pathfinder — Build plan

The builds, in order (see the plan update below). Each has a goal and acceptance checks. Run one with
`/build N`; every build follows [CLAUDE.md](CLAUDE.md) and ends with
`npm test` and `npm run build` passing.

---

## Plan update — 2026-12-01 (after peer and professor feedback)

Feedback: "narrow the programs," plus my own worry about accuracy and
realism. The plan from here, in order:

1. **Ship Build 6b** (saved paths).
2. **Build 8 — Business master's only** (below).
3. **Build 9 — Simpler and faster** (below).
4. **Rehearse one demo story** start to finish for the final presentation to
   a small group of peers.

**Cut:** weekly email alerts (Build 6, part c) and the news summary
(Build 7). Their specs stay below for the record, marked cut.

**Demo-day check:** the free Supabase project pauses after about a week
without use, which breaks sign-in and saved paths on the live site. Open the
live site and sign in a day or two before presenting.

---

## Build 1 — Guided start screen

**Goal:** A user should never face 19 inputs. The home page (`/`) becomes a
three-step start screen; the full calculator moves to `/calculator` and becomes
the "adjust assumptions" view.

**Steps:**

1. **Move the calculator.** Move the current calculator page to
   `src/app/calculator/page.tsx` (route `/calculator`). Update `nav.tsx` so the
   links are Start (`/`), Job (`/job`), Calculator (`/calculator`). Keep every
   existing calculator behaviour, including the `?from=job` pre-fill and the
   Next moves card.
2. **New start screen.** New `src/app/page.tsx` with three cards on one page:
   - **Step 1 "Where are you now":** current salary (pre-tax, required), years
     of work experience (0–40), highest degree (dropdown: high school,
     associate, bachelor's, master's, other). Save as a new optional `profile`
     object in `selection.ts`.
   - **Step 2 "What job do you want":** the same searchable occupation picker
     and state/metro pickers the Job page uses, extracted into a shared
     component `src/app/occupation-picker.tsx` used by both pages. Show the BLS
     median inline once chosen, and save the selection exactly as the Job page
     does.
   - **Step 3 "What program are you considering":** program name (text), total
     tuition and fees, program length in years, with a muted note "Soon:
     search a real program and we'll fill these in from College Scorecard".
     Save as an optional `program` object in `selection.ts`.

   Under the cards, one button **"See if it pays off"** → `/calculator`,
   pre-filling S0 from step 1, S1 from the BLS median (metro if chosen, else
   state), and T and L from step 3; everything else keeps `DEFAULTS`.
3. **Calculator layout.** On `/calculator`, the five inputs that came from the
   start screen stay visible at the top with a "from your start screen" label;
   all other inputs collapse under an "Adjust assumptions" toggle (closed by
   default), each with a one-sentence plain-language hint. Add a "Model limits"
   note under the results: one flat tax rate (no state tax), no adjustment for
   the chance you don't land the job, no value placed on non-money reasons for
   the degree.

**Acceptance checks:**
- `src/lib/model.ts` untouched.
- No new dependencies.
- `npm test`, `npm run build`, and `npm run lint` pass.
- The flow Start → "See if it pays off" → `/calculator` shows the pre-filled
  values.

---

## Build 2 — Any job title, more metros

**Goal:** Any job title a user types maps to a federal SOC code via O*NET, so
the app is no longer limited to the seed occupation table. Add verified metro
areas for the 10 largest states, checked with `scripts/verify-metros.ts`.

**Acceptance checks:**
- Typing a common title (e.g. "nurse", "data scientist", "electrician") returns
  matching occupations with SOC codes; choosing one loads the job page.
- Titles not in the old seed table now work end to end.
- No match shows a plain "We couldn't find that job" message, not an error.
- O*NET credentials, if needed, live only in `.env.local` and Vercel.
- Metros added for the 10 largest states by population; every metro code
  passes `scripts/verify-metros.ts` against BLS before it is added.
- Existing California metros (including SLO, 42020) are unchanged.
- `npm test` and `npm run build` pass.

---

## Build 3 — Program data from College Scorecard

**Goal:** A program search backed by College Scorecard fills in tuition,
typical debt, and first-year graduate earnings, each labelled with its source
and a confidence level, and ends in one three-number results sentence.

**Acceptance checks:**
- Searching by school and program returns matching Scorecard programs.
- Choosing one fills tuition, typical debt, and first-year earnings in the
  calculator; each shows source, year, and a confidence label (e.g. based on
  sample size or data suppression).
- Fields Scorecard does not report are left blank with a plain note
  ("Not reported for this program"), never filled with a guess.
- The results sentence states three numbers: what this program's grads start
  at, what BLS says the job typically pays, and the breakeven starting salary.
- The user can still type any value by hand to override.
- `npm test` and `npm run build` pass.

---

## Build 4 — Scenarios, part-time, and reimbursement

**Goal:** Show a range, not a single guess: three scenarios (pessimistic,
base, optimistic) as a toggle with a band on the chart, plus a part-time study
option and a tuition reimbursement input.

**Acceptance checks:**
- A toggle switches results between pessimistic, base, and optimistic; the
  assumptions behind each are stated in plain language.
- The cumulative-cash chart shows a shaded band from pessimistic to optimistic
  around the selected line.
- A part-time option lengthens the program and keeps some working income
  during study; results update accordingly.
- A tuition reimbursement input (employer amount per year) reduces
  out-of-pocket cost.
- Any change to `src/lib/model.ts` is matched by updates to
  `grad_roi_test_cases.xlsx` and `src/lib/model.test.ts`, with new
  hand-verified cases for part-time and reimbursement.
- `npm test` and `npm run build` pass.

---

## Build 5 — Caching, resilience, and page tests

**Goal:** Cache BLS and Scorecard responses in a Supabase database, handle
outages gracefully, label data as "latest available", and add basic page tests.

**Acceptance checks:**
- BLS and Scorecard responses are stored in Supabase and reused until stale;
  repeat lookups do not call the upstream API.
- When a source is down or returns nothing, the page shows a friendly "This
  data isn't available right now" state and the rest of the page still works.
- Figures are labelled "latest available" with their year.
- Basic tests cover that the main pages render and handle a data-unavailable
  response.
- Supabase keys live only in `.env.local` and Vercel; new dependencies are
  named before they are added.
- `npm test` and `npm run build` pass.

---

## Build 6 — Accounts, saved paths, and alerts

> **Alerts (part c) cut on 2026-12-01.** Sign-in (6a) and saved paths (6b)
> are the only parts being built.

**Goal:** Users sign in with Supabase auth, save paths (job, place, and
program choices), and get a weekly email when data for a saved job changes.

**Acceptance checks:**
- Users can sign up, sign in, and sign out.
- A signed-in user can save a path and see their saved paths; other users
  cannot see them (row-level security on).
- A weekly job compares the latest data for each saved job with what was last
  sent and emails the user only when something changed, in plain language
  with source and year.
- Users can turn alerts off.
- Email and auth secrets live only in `.env.local` and Vercel.
- `npm test` and `npm run build` pass.

---

## Build 6b — Saved paths

**Goal:** A signed-in user saves a path (job, place, and program choices) and
sees their saved paths; nobody else can see them.

**Acceptance checks:**
- A `saved_paths` table exists with row-level security on, owner-only access,
  and an index on `user_id` (migration in `supabase/migrations/`).
- A signed-in user can save the current path under a name, see their saved
  paths, reopen one, and delete one.
- Signed-out users see a prompt to sign in instead of the save button; the
  rest of the app works as before.
- A test shows one user cannot read or change another user's saved paths.
- The session is kept fresh on the server (Next proxy) so server code can
  read the signed-in user.
- No secret key in the browser; `npm test` and `npm run build` pass.

---

## Build 7 — News summary (CUT on 2026-12-01)

> Cut to keep the app simple and fast; not to be built.

**Goal:** A short news summary for the chosen job under fixed headings, using
NewsAPI with tight queries. If testing shows the results are mostly junk, cut
the feature.

**Acceptance checks:**
- The summary appears under fixed headings (e.g. hiring, pay, industry
  changes), each item linked to its source with a date.
- A spot check across several jobs shows mostly relevant articles; if not, the
  feature is removed and NOTES.md records why.
- A heading with nothing relevant says so instead of showing filler.
- `NEWSAPI_KEY` lives only in `.env.local` and Vercel.
- `npm test` and `npm run build` pass.

---

## Build 8 — Business master's only (California)

**Goal:** Program search covers only business master's degrees at California
schools, with checked starting numbers for Cal Poly SLO, so results are
narrower and more realistic. Decided 2026-12-06.

**Acceptance checks:**
- School search returns California schools only.
- A school's program list shows only master's programs (credential level 5)
  in these College Scorecard fields: Business Administration (MBA, CIP 52.02),
  Accounting (52.03), Finance (52.08), Management Sciences and Quantitative
  Methods (52.13, where Cal Poly files its MSBA), and Data/Business Analytics
  (30.71), if Scorecard uses that code. A school with none says so plainly.
- **Cal Poly extra:** Cal Poly's MS Quantitative Economics (MSQE) also
  appears in its list, even though Scorecard files it under Economics
  (CIP 45.06). This is a Cal Poly-only rule, labelled in the code; Economics
  is not added for other schools. (Chosen 2026-12-06 because the demo
  compares Cal Poly programs.)
- **Hidden for now:** Cal Poly's accounting master's (CIP 52.03) is left out
  of its list (chosen 2026-12-06); accounting still counts at other schools.
- **Checked tuition, Cal Poly SLO only** (2026–27, U.S./CA-resident rates,
  tuition and required fees, excluding books, housing and personal costs).
  Each figure is shown with its source link and year, and labelled sourced or
  calculated:

  | Program | Total | Length | Basis |
  |---|---|---|---|
  | MS Business Analytics | $38,733 | 1 year | Sourced: [MSBA apply page](https://orfalea.calpoly.edu/graduate-programs/ms-business-analytics/apply), academic year = whole program |
  | MS Quantitative Economics | $33,840 | 0.83 years (10 months) | Sourced: [MSQE apply page](https://orfalea.calpoly.edu/graduate-programs/ms-economics/apply); length from the 2026–28 catalog |
  | MBA | $48,452 | 2 years (48 semester units) | Calculated: $24,226 one-year CA-resident total from the [MBA apply page](https://orfalea.calpoly.edu/graduate-programs/mba/apply) × 2 years; assumes year 2 costs the same |

  Every other school keeps a blank tuition box with the "check the program's
  website" note. No figure is invented or estimated.
- **Typical length by degree type** (non-Cal Poly schools): MBA 2 years;
  MS Business Analytics, Finance and Accounting 1 year. Shown as "typical,
  change it," never as a sourced figure.
- **Job quick picks:** a short row of one-click business jobs (e.g. financial
  analyst, accountant, data scientist, management analyst), each mapped to a
  verified SOC code. Typing any job title still works.
- Earnings and debt still come from Scorecard with confidence labels, as now.
- `npm test` and `npm run build` pass.

---

## Build 9 — Simpler, faster, and demo-safe (last build)

**Goal:** Nothing on the demo path can show a wrong or confusing number, and
the pages stay quick. Decided 2026-12-06 after a read-only check of how the
calculator picks the salary after the program (Scorecard first-year pay for
the program's graduates, else the BLS median for the job, else $85,000).

**Acceptance checks:**
- **Old picks respect the scope.** A program remembered from before Build 8
  (e.g. Cal Poly Pomona) is dropped on load on the Start screen and the
  Calculator, and when opening a saved path; typed tuition and length stay.
- **Calculator fills Cal Poly numbers too.** Picking a Cal Poly program on the
  Calculator page fills its checked tuition and length, as the Start screen
  does, without overwriting typed numbers.
- **Program pay vs job pay, side by side.** When both exist, the Calculator
  says in one plain sentence what this program's graduates earned in their
  first year (Scorecard) and what everyone in the chosen job earns (BLS
  median, all experience levels), so changing the job and seeing the starting
  salary stay put makes sense.
- **Speed check.** Time the Start screen and Calculator on the live site;
  anything slower than about 3 seconds gets looked at.
- The model (`src/lib/model.ts`) is not changed. `npm test` and
  `npm run build` pass.

**Not doing:** BLS 25th-percentile pay as the fallback starting salary. It
needs new BLS series, cache and tests, and the Cal Poly demo path never uses
the BLS fallback. Talking point instead.

---

## Build 10 — Simpler Calculator (added 2026-12-06)

**Goal:** The Calculator answers one question, "when does this pay for
itself?", in plain words, without finance jargon.

**Acceptance checks:**
- No scenario toggle (pessimistic / base / optimistic) or shaded range; the
  answer uses the numbers as entered.
- Results show one "Pays for itself" card (payback year, or "Not within N
  years"), the program-pay vs job-pay line, and Next moves. No NPV card, no
  breakeven card, no chart. Next moves keeps the needed starting pay, in plain
  words ("needs you to start at about $X").
- "Adjust assumptions" holds only: scholarships, grants and FAFSA aid; loans;
  how you'll study (full/part-time, tuition reimbursement). The remaining
  assumptions (tax rate, job search, raise rates, horizon) keep their defaults
  and are listed in one plain sentence.
- The year-by-year table and model limits stay available, folded away.
- The model is not changed. `npm test` and `npm run build` pass.
