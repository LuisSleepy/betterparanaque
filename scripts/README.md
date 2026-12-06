# Build Scripts Documentation

This directory contains automation, maintenance, and build scripts for the Better LB project.

## Overview

Scripts in this directory handle:
- Service data merging
- Sitemap generation
- Build automation
- Data validation
- **Database migrations**

---

## Database Migration Scripts

### `migrate.sh`

Automated D1 database migration management with safety checks and tracking.

**Purpose:**
Manages database schema changes across local, preview, and production environments with automatic migration tracking and safety verification.

**Features:**
- ✅ Automatic migration discovery and execution
- ✅ Migration state tracking (applied vs pending)
- ✅ Safety checks (DROP TABLE, UPDATE/DELETE without WHERE)
- ✅ Production confirmation prompts
- ✅ Status reporting across environments
- ✅ CI/CD integration

**Usage:**

```bash
# Run migrations on local database
npm run db:migrate
# or: ./scripts/migrate.sh local

# Run migrations on production (with confirmation)
npm run db:migrate:remote
# or: ./scripts/migrate.sh remote

# Check migration status
npm run db:migrate:status
# or: ./scripts/migrate.sh status

# Create new migration file
npm run db:migrate:create <migration_name>
# or: ./scripts/migrate.sh create <migration_name>

# Verify migration safety
./scripts/migrate.sh verify
```

**Migration Tracking:**
- `schema_migrations` table tracks applied migrations
- Migration files in `db/migrations/` with numeric prefixes
- Skips already-applied migrations automatically

**See `docs/DATABASE-MIGRATION-AUTOMATION.md` for complete guide.**

---

## Scripts

### `merge_services.py`

Merges category-based service files into a single services JSON file.

**Purpose:**
The service directory is split into manageable category files for easier maintenance.
This script combines them into a single file that the application loads at runtime.

**Input:**
- `src/data/services/categories/*.json` - Individual category files

**Output:**
- `src/data/services/services.json` - Merged services array

**Usage:**
```bash
python3 scripts/merge_services.py
```

**When to Run:**
- Before starting development server (`npm run dev`)
- Before building for production (`npm run build`)
- After modifying any service category file

**Process:**
1. Reads all `.json` files from `src/data/services/categories/`
2. Combines arrays into a single list
3. Sorts alphabetically by service name
4. Writes to `src/data/services/services.json`

---

### `generate-sitemap.js`

Generates an XML sitemap for search engines.

**Purpose:**
Creates a sitemap.xml file listing all pages on the site, improving SEO.

**Output:**
- `public/sitemap.xml` - Sitemap for search engines

**Usage:**
```bash
node scripts/generate-sitemap.js
```

**Automated:**
Run automatically during the build process.

---

## PlaceCheck Data Sync

### `placecheck/sync.mjs`

Pulls Parañaque and barangay statistics from [PlaceCheck](https://placecheck.bettergov.ph/) (BetterGov.PH) into `src/data/statistics/placecheck.json`.

**Sources:**
- Open data (CC BY 4.0): `/data/pop2020/1381000000.json` for 2020 census figures per barangay, and `/data/manifest.json` for each dataset's build time and SHA-256
- The PlaceCheck MCP endpoint (`/mcp`, tool `get_place_profile`) for the city profile: ZIP codes, growth, facilities, poverty, housing prices, air quality and regional crime

**Usage:**

```bash
npm run placecheck:sync
npm run placecheck:sync -- --dry-run --summary /path/to/summary.md
```

The file is only rewritten when the data changed, so an unchanged run leaves the working tree clean. Barangays are joined to `src/data/directory/barangays.json` by name; if PlaceCheck spells one differently, the sync warns and you add it to `NAME_ALIASES` in the script.

**Keeping it current:** `.github/workflows/placecheck-sync.yml` runs quarterly (1 Jan, Apr, Jul and Oct) and can be run by hand from the Actions tab. When the data changed it validates the file against `src/data/schema/placecheck.schema.json`, pushes the `placecheck/sync` branch and opens or updates a PR listing every changed value. Merging the PR redeploys the site.

The workflow needs **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests** turned on.

**Attribution:** credit the PSA as the census source and PlaceCheck for the conversion wherever these figures are shown (`meta.attribution` in the output file).

---

## BLGF Fiscal Data

### `blgf/extract_paranaque.py`

Extracts the City of Parañaque's rows from the Bureau of Local Government Finance (BLGF) workbooks into `src/data/transparency/sre.json` (Financial Transparency page) and `src/data/statistics/ari.json` (City Income page).

BLGF blocks scripted downloads, so get the workbooks by hand from [blgf.gov.ph/lgu-fiscal-data](https://blgf.gov.ph/lgu-fiscal-data/) and save them in `raw_data/blgf/` (git-ignored; BLGF asks that the files themselves not be redistributed):

- `sre/SRE-QTR-<year>.xlsx`: quarterly Statement of Receipts and Expenditures, one file per finished year (FY 2009 onwards)
- `sre/By-LGU-SRE-<year>-Q<n>*.xlsx`: the current year's quarters, which BLGF posts before the full-year file (for example `By-LGU-SRE-2026-Q3-1.xlsx`)
- `ari/By-LGU-ARI-and-Dependencies-<year>.xlsx`: Annual Regular Income, one file per year (FY 2009 onwards). Optional: without these files the script leaves `ari.json` as it is.

The annual SRE file (`By-LGU-SRE-<year>.xlsx`) isn't needed: its figures are the same as that year's Q4.

```bash
python scripts/blgf/extract_paranaque.py
npx prettier --write src/data/transparency/sre.json src/data/statistics/ari.json
```

On Windows the command is `python`; elsewhere it may be `python3`.

Columns are matched by header text and the script stops if one is missing, so a layout change can't put a figure in the wrong field. Older workbooks name some columns differently (for example "Internal Revenue Allotment" before it became the National Tax Allotment); `SRE_ALIASES` maps those names. Amounts are converted from pesos to millions.

**Quarterly figures are year to date**: Q2 covers January to June and Q4 is the full year. The Financial page shows them that way and never adds quarters together. BLGF marks its newest quarter "Preliminary" until it is final; the page shows that badge.

The script prints any quarter with no Parañaque row; the city didn't file FY 2009 Q1 to Q3. It also warns when year-to-date income or spending falls within a year. Q3 2018 does: its figures seem to cover July to September only. So does Q3 2022, whose spending BLGF's file leaves blank. `SRE_NOTES` holds a note for such a quarter, which the Financial page shows. That page doesn't compare the quarter with other years, and Budget vs Actual merges it into the next quarter when it works out spending per quarter.

BLGF publishes a year's quarterly file several months after the year ends, so refresh when a new `SRE-QTR` file or quarter appears.

---

## COA Budget and Actual Amounts

### `coa/extract_paranaque.py`

Extracts the Statement of Comparison of Budget and Actual Amounts from the Commission on Audit's (COA) Annual Audit Reports on the city into `src/data/transparency/coa-budget-vs-actual.json`, read through `src/data/transparency/coaBudgetVsActual.ts`. The statement gives each year's original and final budget and the actual amounts: revenue by source, and spending by sector and expense class (Personnel Services, MOOE, Capital Outlay), including the disaster fund (LDRRMF), the 20% Development Fund and the senior citizens and PWD allocation. It doesn't break spending down by office.

coa.gov.ph sits behind a Cloudflare check, so download the zips by hand from [AAR Local Government Units](https://www.coa.gov.ph/reports/annual-audit-reports/aar-local-government-units/) (year → National Capital Region → Cities → "Parañaque City Annual Audit Report <year>") into `raw_data/coa/zips/` (git-ignored), keeping COA's file names, then add the new year's download link to `SOURCES` in the script.

```bash
python scripts/coa/extract_paranaque.py
npx prettier --write src/data/transparency/coa-budget-vs-actual.json
```

The script reads the statement inside each zip: the spreadsheet (`07-...Part1-FS.xlsx`, 2022–2024), or for a year posted only as PDF (2025), its text through `pdftotext -raw` (xpdf or poppler on `PATH`). It stops on a label it doesn't know or a row it can't place. In the PDF, a row with a blank cell is placed where the row's difference columns add up; when two places fit, `PDF_BLANK_CELL` says which, and `PDF_UNLABELLED_ROWS` names rows the PDF prints without a label.

COA's own arithmetic is checked, not corrected: each row's difference columns, the subtotals and the totals. A mismatch is printed and kept in that year's `checks` list. FY 2022–2025 have none.

**Basis:** the statement covers the General Fund and the Special Education Fund together. "Actual" spending is obligations, not cash paid, so it won't match BLGF's cash-basis SRE. Continuing appropriations are earlier years' capital outlay budgets carried over.

---

## Barangay Boundaries

The home-page barangay map draws `src/data/geo/paranaque-barangays.json`, the
16 barangay boundaries from
[faeldon/philippines-json-maps](https://github.com/faeldon/philippines-json-maps)
(MIT). The boundaries are NAMRIA and PSA data via OCHA's COD-AB, licensed
CC BY-IGO 3.0, and the map credits them under it.

Boundaries rarely change, so the file is refreshed by hand:

```bash
npm run boundaries:fetch                 # pinned release (v1.1.1)
npm run boundaries:fetch -- --tag v1.2.0 # a newer release
```

The script downloads the release's high-resolution GeoJSON zip (about 90 MB),
checks it against the release's `SHA256SUMS`, keeps only Parañaque, rounds
coordinates to 5 decimals (about 1 m) and fails if any barangay's PSGC is not
in `src/data/statistics/placecheck.json`. It needs `unzip`. The output is
written one feature per line and excluded from Prettier.

## Service Data Structure

### Category File Format

Each category file in `src/data/services/categories/` follows this structure:

```json
[
  {
    "service": "Business Permit Renewal",
    "slug": "business-permit-renewal",
    "type": "transaction",
    "category": {
      "name": "Business",
      "slug": "business"
    },
    "description": "Annual renewal of business permits...",
    "steps": [
      "Step 1: Prepare requirements",
      "Step 2: Submit application"
    ],
    "requirements": [
      "Previous year's permit",
      "Barangay clearance"
    ],
    "quickInfo": {
      "fee": "Varies by business size",
      "processingTime": "3-5 working days",
      "whoCanApply": "Business owners"
    },
    "updatedAt": "2024-01-15T10:00:00Z"
  }
]
```

### Schema Validation

All services must conform to the schema at `src/data/schema/services.schema.json`.

**Required Fields:**
- `service` - Service name
- `slug` - URL-friendly identifier
- `category` - Category object with `name` and `slug`
- `updatedAt` - ISO 8601 timestamp

---

## Creating a New Service Category

1. Create a new JSON file in `src/data/services/categories/`:
   ```bash
   touch src/data/services/categories/new-category.json
   ```

2. Add services following the schema:
   ```json
   [
     {
       "service": "Service Name",
       "slug": "service-name",
       "category": {
         "name": "New Category",
         "slug": "new-category"
       },
       "updatedAt": "2024-01-15T10:00:00Z"
     }
   ]
   ```

3. Run the merge script:
   ```bash
   python3 scripts/merge_services.py
   ```

4. Verify the output:
   ```bash
   cat src/data/services/services.json | jq '.[] | select(.category.slug == "new-category")'
   ```

---

## Troubleshooting

### "Module not found" errors

Ensure Python 3 is installed:
```bash
python3 --version
```

### Merge script produces empty file

Check that:
- Category files contain valid JSON
- Files are in the correct directory
- Files have `.json` extension

### Services not appearing in the app

1. Run the merge script
2. Check the output file exists
3. Restart the development server
4. Clear browser cache

---

## Validation

### Validate Service JSON

```bash
# Install ajv-cli
npm install -g ajv-cli

# Validate against schema
ajv validate -s src/data/schema/services.schema.json -d src/data/services/services.json
```

---

## Automation in Build Process

The merge script is integrated into the build process:

```json
{
  "scripts": {
    "build": "tsc && npm run merge:data && vite build",
    "merge:data": "python3 scripts/merge_services.py"
  }
}
```

This ensures services are always merged before building.

---

## Contributing

When adding new scripts:

1. Add documentation to this README
2. Include usage examples
3. Document input/output formats
4. Add error handling

---

## Related Documentation

- [Services Schema](../src/data/schema/services.schema.json)
- [Services Data](../src/data/services/README.md)
- [Build Documentation](../README.md#build-process)


---

## Transparency source check

### `transparency/check-full-disclosure.mjs` (`npm run transparency:check`)

Read-only check of the city's Full Disclosure pages against
`src/data/transparency/full-disclosure/reports.json`. It reports new documents and pages,
archived files no longer listed, files whose size changed, and files that no longer load.
It downloads nothing and, apart from optional `--summary`/`--json` files, writes nothing.

Cloudflare guards paranaque.gov.ph and the script never solves or bypasses it. Start Chrome
with a loopback-only debugging port, complete the verification yourself, leave it open, then
run the check:

```bash
open -na "Google Chrome" --args \
  --remote-debugging-address=127.0.0.1 --remote-debugging-port=9222 \
  --user-data-dir="$HOME/.betterparanaque-chrome" \
  https://paranaque.gov.ph/full-disclosure-report-2026/

npm run transparency:check -- --summary /tmp/check.md
```

Exit codes: `0` up to date, `1` differences found, `2` blocked or failed. Requests are serial
and delayed (10-20 s per page, 1.5-3 s per size check). The comparison logic in
`transparency/compare.mjs` is network-free and unit-tested.

When the check finds differences, refresh the archive in `budget-transparency-report`
(`paranaque-archive crawl`, `local build`, `public export`), then copy
`data/public/*.json` into `src/data/transparency/full-disclosure/`.
