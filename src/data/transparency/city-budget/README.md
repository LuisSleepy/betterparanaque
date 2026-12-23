# City Budget data

The data behind the City Budget page: how much the city budgeted, how much it used, on which services, and how its special funds were spent, for 2022 to 2026. The design and its rules are in `docs/plans/city-money-source-decision.md`, "Page and data design".

| File | What it holds | Made by |
|---|---|---|
| `fund-forms.json` | The city's Full Disclosure forms, line by line, exactly as printed | Transcribed by hand |
| `project-lists.json` | The city's quarterly project lists, row by row, exactly as printed | Transcribed by hand |
| `city-budget.json` | The page's figures, per year, each with its source and basis | `npm run city-budget:build`. Don't edit by hand |

## `fund-forms.json`

One record per form. `kind` is `fund_utilization` (a fund's quarterly form, such as FDP Form 8 for the disaster fund) or `budget_summary` (FDPP Form 1b, the annual budget).

- Labels and amounts are copied exactly as printed, including the form's spelling. Blank or dashed cells are left out.
- Amounts are strings in pesos to the centavo, without commas: `"790099797.83"`.
- `group` on a line is ours: the plain-language bucket the page shows it under. Groups and their labels are in `FORM_GROUPS` in `src/data/transparency/fundForms.ts`.
- `source` names the city's file by report id and SHA-256, both from `full-disclosure/reports.json`.
- `verification` is `transcribed` until a second person checks every amount against the scan, then `verified`.
- `coverage: "partial"` (budget forms) means only some lines are transcribed; `notes` says which.
- A form with one amount column (the SEF's FDP Form 11) uses only `total`; its printed subtotals go in `section_totals`, keyed by the line's `section`, with the printed headings in `sections`.
- `basis` is `year_to_date` when every column runs from January, or `quarter` when what was used covers only that quarter (the consolidated SEF report, whose receipts are still year to date). A fund's breakdown on the page comes only from `year_to_date` forms; `quarter` forms are checked against them.
- A negative amount, printed in parentheses on the form, is stored with a minus sign: `(14,673,729.66)` → `"-14673729.66"`.
- A form posted as several images lists the first file in `source.sha256` and the rest, in page order, in `source.more_pages_sha256`.

### Adding a form

1. Find the file in `raw_data/full-disclosure/<year>/` and its report in `reports.json` (same SHA-256). Read the period from the form itself, not the filename.
2. Add a record, copying every line and the printed totals. Give each line a `group`; add a group to `FORM_GROUPS` if none fits.
3. Run `npx vitest run src/data/transparency/fundForms.test.ts`. The tests check that:
   - each column adds up to the printed totals, each row's Total equals its columns, and available − used = balance;
   - the totals equal the archive's figures for the same form (`full-disclosure/local_figures.json`);
   - every line has a known group and the file is one the city posted.

   A failure names the line and the difference, to the centavo.
4. Run `npm run city-budget:build`.

## `project-lists.json`

One record per quarterly report, `list` being one of:

- `development_fund`: FDP Form 7, Utilization of the 20% of the National Tax Allotment. The 20% Development Fund's projects by sector (Social, Economic, Environmental), with planned cost and, where the city filled them in, dates, % complete, cost so far and remarks.
- `trust_fund`: FDP Form 6, the Consolidated Quarterly Report on Government Projects, Programs or Activities. Its header reads "Trust Fund Utilization": programs paid from money the city holds in trust, such as DOH grants and PCSO donations, not from its own budget. Label it that way on the page.

The two behave differently across quarters (helpers in `src/data/transparency/projectLists.ts`):

- A trust fund list repeats every program still running, with updated progress, so each is a snapshot: show the year's latest (`latestList`), never add quarters together. The city sometimes revises a program's cost so far or % complete downward from one quarter to the next; those are printed that way.
- A 20% Development Fund list names that quarter's projects only; no project appears in two quarters (2024–2026, and a test checks it). A year's projects are all its quarters together (`yearProjects`). Total Cost is the planned cost; most rows leave progress and cost so far blank, so the lists say what was planned, not what was spent.

By barangay (`projectsByBarangay`): a 20% Development Fund project counts toward a barangay only when the list's location column names it (`barangayOf`, matching the city's spellings to PSA's 16 names and PSGC codes in `BARANGAYS`; a test keeps those in step with `src/data/geo/paranaque-barangays.json`). The project name is never read. A location naming two barangays goes to "more than one barangay" and "Various Barangays" or a blank goes to "citywide, or no barangay named"; neither is split. Every barangay is listed, so one with no project shows as zero. A test fails if a printed location matches no barangay, so a new spelling has to be added to `BARANGAYS`.

- Every cell is text as printed (dates, percentages, "n/a", the city's spelling). Amounts are pesos to the centavo, as in `fund-forms.json`. A blank cell is `null`; a printed "-" in an amount column is `"0.00"`.
- `sectors` are the headings that carry an amount; `printed_total` is that amount. `category` on a row is the plain heading above it ("Other Structure", "Sports Equipment").
- `page` counts across the report's files, as `source` lists them.
- Where the form's own total doesn't match its rows, the printed figure stays, its key from `listProblems` goes in `known_differences`, and `notes` says what's off. The tests fail on any other mismatch.
- `verification` is `transcribed` until a second person checks every row against the scan.

## `city-budget.json`

Built from:

- `coa-budget-vs-actual.json`: COA's audit reports, for audited years. Each year's `funds` is Annex E, the same statement split by fund; the SEF card's and the Special Health Fund card's (2025 onward) budget and used come from it. Both funds are part of a service (Education, Health), so the cards say so and aren't added to the year's total again. Regenerate with `python scripts/coa/extract_paranaque.py`, which also checks that the funds add up to the statement for the whole city. Where COA printed a line under the wrong heading but the totals agree (2023), `coaYears` takes that line from Annex E and records it in `corrections`; the JSON stays as printed.
- `sre.json`: BLGF's quarterly cash, for the year so far
- `full-disclosure/local_figures.json` and `reports.json`: the city's fund figures and file links
- `fund-forms.json`: the forms above

Rules:

- **Every figure is `{ amount, basis, source }`.**
  - `source` is a key of `sources`, which gives the link, the checksum and whether it is `audited` or `reported_by_city`.
  - `basis` says how the peso was counted. `appropriation` and `appropriation_proposed` are budgeted, and `obligation` is committed (COA). `revenue` is income as COA's budget statement counts it, and `estimate` is the income the budget expected. `cash` is paid or received (BLGF), and `city_form` is as the city's own fund form reports it.
- **Audited years and so-far years use different words.** An audited year (`status: "audited"`) says `used`, meaning committed. A year so far (`status: "so_far"`, with `as_of`) says `paid`, meaning cash. The two are never shown as the same thing.
- **Missing is `null` with a `missing` reason, never `0`.** A fund without a breakdown has `breakdown_missing`.
- **BLGF figures carry `rounded_to: "10000"`**, since BLGF publishes millions to two decimals.
- **Each fund links the city's own reports for the year** in `city_reports`: every quarter's report with links to its files on paranaque.gov.ph and their checksums, and `not_posted` for quarters that had ended with no report found. Which reports belong to which fund is set in `REPORTS_OF` in `cityBudgetBuild.ts`. The 20% Development Fund's lists can't be added up into a breakdown of what was used (they name projects and planned costs, not spending), so the page shows them under Projects instead (see `project-lists.json`).
- **`checks` record where two sources measure the same thing.** A disagreement needs an explanation in `EXPLANATIONS` in `src/data/transparency/cityBudgetBuild.ts`, or the build fails. Checks that disagree are listed first and the ones that agree below (`discrepanciesFirst`); a test keeps it that way.
- **Audited services carry `classes`**: each service split by COA's expense classes (salaries, running costs, buildings, equipment and projects), adding up to the service.
- **An audited year's `summary.used_earlier_budgets`** is what was committed against earlier years' budgets still open. Collected less `used` less this is COA's budget surplus; the build fails if it isn't. The page uses it to say that "collected minus used" isn't money left over.
- **Each breakdown says what its "available" is** (`available_is`): `appropriations` on the disaster fund's form (budget and money carried over), `income` on the SEF's form (what the fund took in, which COA's Annex E also gives; the balance is income less spending). Where the form prints spending from earlier budgets apart (the SEF's continuing capital outlay), `used_from` splits the form's used into `this_year` (what COA's "used" counts) and `earlier_budgets`.
- **The disaster fund's breakdown carries `money_from`**: the form's sources of money (this year's budget, earlier budgets still open, earlier years' money in the disaster trust fund, by year) and how much of the used each one paid for, from the `section` of each spending line. This is why the form's "available" is more than the year's budget, and why the city's "used" can be more than COA's (COA counts only this year's budget). Both sides must add up to the form's printed totals, or the build fails.

## The page

`src/pages/transparency/city-budget/` (`/transparency/city-budget`; `/transparency/budget-vs-actual` redirects there, keeping any `#section`):

| File | Shows |
|---|---|
| `index.tsx` | Year tabs (`?year=`), badges, and the order of the sections. "More detail" folds in COA's full statement for audited years: the sections in `../budget-vs-actual/sections.tsx`, tested in `sections.test.tsx` (the old Budget vs Actual page is gone) |
| `Overview.tsx` | The one-line answer, the headline figures, a note that collected minus used isn't money left (linking to Money left), and services (budget against used when audited, each opening to its kinds of spending; cash paid when so far) |
| `Funds.tsx` | A card per fund, its breakdown from the city's form (with where the disaster fund's money came from), and the city's reports |
| `Projects.tsx` | The 20% Development Fund projects by barangay, then the lists quarter by quarter, and the latest trust fund list |
| `Sources.tsx` | Checks, the year's sources, and the JSON download |

Limits are stated where the reader meets the figure, in a "What these figures can't tell us" note (`CantTell` in `../budget-vs-actual/shared.tsx`), each saying what would answer it:

- Services: no single office or program (Ospital ng Parañaque) and no cash aid (ayuda), because COA and BLGF report by service only and the city last posted its budget by office for 2021. The same note is under Financial Performance's charts.
- Disaster fund: no project or place for flood control; the card gives the form's flood control total.
- SEF: nothing by school; in a so-far year with no SEF budget, no share used either.

A test (`index.test.tsx`) checks that, in audited years, the services and the funds COA counts apart from them add up to the year's total used.

2022 and 2023 come from COA only, apart from the 2023 disaster fund form; the city's other 2022–2023 forms aren't transcribed, so their cards say so and link the reports.

A year turns from `so_far` to `audited` when COA's report for it is added to `coa-budget-vs-actual.json`. Add a year to `CITY_BUDGET_YEARS` in `src/data/transparency/cityBudgetInputs.ts`. A test fails while `city-budget.json` is older than its inputs.
