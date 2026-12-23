#!/usr/bin/env python3
"""
Extract the City of Parañaque's Statement of Comparison of Budget and Actual
Amounts from the Commission on Audit's (COA) Annual Audit Reports.

COA posts each year's report as a zip at
https://www.coa.gov.ph/reports/annual-audit-reports/aar-local-government-units/
(year, then National Capital Region, then Cities). The site sits behind a
Cloudflare check, so download the zips by hand into raw_data/coa/zips/
(git-ignored), keeping COA's file names:

  raw_data/coa/zips/paranaque-city-annual-audit-report-<year>.zip

Then run (on Windows, `python` instead of `python3`):

  python3 scripts/coa/extract_paranaque.py

Writes src/data/transparency/coa-budget-vs-actual.json.

The statement is read straight from each zip: the spreadsheet
(07-...Part1-FS.xlsx) or, for a year COA posted only as PDF, its text through
`pdftotext -raw` (xpdf or poppler, which must be on PATH). Labels are matched
against known names, and the script stops on a label it does not know, on a
row it cannot place, and on a PDF row whose blank cell it cannot locate, so a
layout change cannot silently put a figure in the wrong place.

COA's own arithmetic is checked, not corrected: each row's two difference
columns, the subtotals and the totals. A mismatch is printed and kept in that
year's "checks" list.

Annex E (11-...Part4-Annex[es].xlsx, sheet "Annex E", or the PDF) repeats the
statement once per fund: General Fund, Special Education Fund and, from 2025,
Special Health Fund. Each fund is parsed the same way into that year's
"funds", and the funds are checked against the combined statement, line by
line: they must add up to it.
"""

import hashlib
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import zipfile

import openpyxl

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW = os.path.join(ROOT, "raw_data", "coa", "zips")
OUT = os.path.join(ROOT, "src", "data", "transparency", "coa-budget-vs-actual.json")

INDEX_URL = "https://www.coa.gov.ph/reports/annual-audit-reports/aar-local-government-units/"
ZIP_NAME = re.compile(r"^paranaque-city-annual-audit-report-(\d{4})\.zip$")
STATEMENT = re.compile(r"(^|/)07-[^/]*Part ?1-FS\.(xlsx|pdf)$", re.I)
ANNEXES = re.compile(r"(^|/)11-[^/]*Part ?4-Annex(es)?\.(xlsx|pdf)$", re.I)

# Annex E's fund headings, in the order COA prints them.
FUNDS = {
    "general fund": ("general_fund", "General Fund"),
    "special education fund": ("special_education_fund", "Special Education Fund"),
    "special health fund": ("special_health_fund", "Special Health Fund"),
}

# Where each zip was downloaded from. Add the new year's link when COA posts it.
SOURCES = {
    2022: "https://www.coa.gov.ph/download/5936/cities/76648/paranaque-city-annual-audit-report-2022.zip",
    2023: "https://www.coa.gov.ph/download/7519/cities/87258/paranaque-city-annual-audit-report-2023.zip",
    2024: "https://www.coa.gov.ph/download/8402/cities/95136/paranaque-city-annual-audit-report-2024.zip",
    2025: "https://www.coa.gov.ph/download/8973/cities/101176/paranaque-city-annual-audit-report-2025.zip",
}

# In the 2025 PDF two External Sources rows carry their figures without a
# label; the labels are printed a few lines further down, in this order. The
# order fits the amounts (the national tax share is about P2.3 billion, its
# budget the same P2,305,726,213 as BLGF's 2025 figure; the GOCC share about
# P40 million), and the revenue lines then add up to COA's total.
PDF_UNLABELLED_ROWS = {
    2025: ["Share from the National Internal Revenue Taxes", "Share from GOCCs"],
}

# PDF rows with four figures where the blank cell could be either of two
# columns. 2025 Other Subsidy Income: the page layout puts P89.46M under
# "Difference Final Budget and Actual", and the revenue lines add up to COA's
# total only if nothing was received.
PDF_BLANK_CELL = {
    (2025, "other subsidy income"): "actual",
}

COLUMNS = ["original", "final", "diff_original_final", "actual", "diff_final_actual"]

REVENUE_LINES = {
    "tax revenue - property": ("tax_property", "tax"),
    "tax revenue - goods and services": ("tax_goods_and_services", "tax"),
    "other local taxes": ("other_local_taxes", "tax"),
    "service and business income": ("service_and_business_income", "non_tax"),
    "service income": ("service_income", "non_tax"),
    "business income": ("business_income", "non_tax"),
    "other income and receipts": ("other_income", "non_tax"),
    "share from the national internal revenue taxes": ("national_tax_allotment", "external"),
    "share from goccs": ("gocc_share", "external"),
    "shares, grants and donations": ("grants_and_donations", "external"),
    "other subsidy income": ("other_subsidy_income", "external"),
    "other receipts": ("other_receipts", "external"),
    "sale of capital assets": ("sale_of_capital_assets", "capital_receipts"),
}
REVENUE_TOTALS = {
    "total tax revenue": "tax",
    "total non-tax revenue": "non_tax",
    "total revenue and receipts": "all",
}

# Sector headings. "Other purposes" groups the funds and allocations the law
# sets aside; in continuing appropriations it is a sector of its own.
SECTORS = {
    "general public services": ("general_public_services", None),
    "education": ("education", None),
    "health, nutrition and population control": ("health", None),
    "labor and employment": ("labor_and_employment", None),
    "housing and community development": ("housing_and_community_development", None),
    "social services and social welfare": ("social_welfare", None),
    "economic services": ("economic_services", None),
    "other purposes": ("other_purposes", None),
    "debt service": ("debt_service", "other_purposes"),
    "ldrrmf": ("ldrrmf", "other_purposes"),
    "20% development fund": ("development_fund", "other_purposes"),
    "share from national wealth": ("national_wealth", "other_purposes"),
    "allocation for senior citizens and pwd": ("senior_citizens_and_pwd", "other_purposes"),
    "others": ("others", "other_purposes"),
}
CLASSES = {
    "personnel services": "personnel_services",
    "maintenance and other operating expenses": "mooe",
    "capital outlay": "capital_outlay",
    "financial expense": "financial_expense",
    "amortization": "amortization",
}
EXPENDITURE_TOTALS = {
    "total current appropriations": "current",
    "total continuing appropriations": "continuing",
    "total appropriations": "all",
    "surplus (deficit) for the period": "surplus",
}

NUM = r"\(?-?[\d,]+\.\d{2}\)?|-"
VALUE_ROW = re.compile(rf"^(.*?)((?:\s+(?:{NUM}))+)\s*$")
TOLERANCE = 0.05  # pesos; COA rounds each cell to centavos


class LayoutError(Exception):
    pass


def norm(label):
    """Lower-case a label and drop list markers, stray spaces and COA's typos."""
    text = str(label).replace("\xa0", " ")
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"^(?:[A-Za-z]|\d+)\.\s*", "", text)
    text = text.lower().rstrip(":").strip()
    text = text.replace("aprropriations", "appropriations").replace("approrpiations", "appropriations")
    return text


def tidy(label):
    """The label as COA printed it, without list markers or doubled spaces."""
    text = re.sub(r"\s+", " ", str(label).replace("\xa0", " ")).strip()
    return re.sub(r"^(?:[A-Za-z]|\d+)\.\s*", "", text).rstrip(":")


def to_number(token):
    token = token.strip()
    if token == "-":
        return 0.0
    negative = token.startswith("(") and token.endswith(")")
    value = float(token.strip("()").replace(",", ""))
    return -value if negative else value


def consistent(v):
    return (
        abs(v[0] - v[1] - v[2]) <= TOLERANCE and abs(v[1] - v[3] - v[4]) <= TOLERANCE
    )


def place_blank(year, label, values):
    """A PDF row with four figures: put the blank (zero) where the row adds up."""
    fixed = PDF_BLANK_CELL.get((year, norm(label)))
    if fixed:
        pos = COLUMNS.index(fixed)
        return values[:pos] + [0.0] + values[pos:]
    fits = {tuple(values[:pos] + [0.0] + values[pos:]) for pos in range(5)}
    fits = [list(v) for v in fits if consistent(v)]
    if len(fits) != 1:
        raise LayoutError(
            f"{year}: can't tell which cell is blank in '{tidy(label)}' {values}; "
            "add it to PDF_BLANK_CELL"
        )
    return fits[0]


def xlsx_rows(data, sheet_name="SCBAA"):
    """(label, five values) for each row of the statement's sheet; blank cells are None.

    The sheet is the first whose name starts with `sheet_name` (case ignored).
    """
    wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    sheet = next(
        (ws for ws in wb.worksheets if ws.title.strip().upper().startswith(sheet_name.upper())), None
    )
    if sheet is None:
        raise LayoutError(f"no {sheet_name} sheet among {wb.sheetnames}")
    rows = [list(r) for r in sheet.iter_rows(values_only=True)]
    cols = None
    for r in rows:
        texts = [norm(c) if isinstance(c, str) else "" for c in r]
        if "original" in texts and "actual" in texts:
            cols = [
                texts.index("original"),
                texts.index("final"),
                texts.index("original and"),
                texts.index("actual"),
                texts.index("final budget"),
            ]
            break
    if cols is None:
        raise LayoutError("no Original / Final / Actual header row")
    out = []
    for r in rows:
        label = " ".join(str(c) for c in r[: cols[0]] if isinstance(c, str) and c.strip())
        values = [r[i] if i < len(r) else None for i in cols]
        if any(isinstance(v, str) and v.strip() for v in values):
            continue  # a header row
        if label or any(v is not None for v in values):
            out.append((label, [float(v) if isinstance(v, (int, float)) else None for v in values]))
    return out


def pdf_rows(data, year):
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "statement.pdf")
        with open(path, "wb") as f:
            f.write(data)
        text = subprocess.run(
            ["pdftotext", "-raw", "-enc", "UTF-8", path, "-"],
            check=True,
            capture_output=True,
        ).stdout.decode("utf-8", errors="replace")
    if "STATEMENT OF COMPARISON OF BUDGET AND ACTUAL AMOUNTS" not in text:
        raise LayoutError("statement heading not found in the PDF text")
    # In stored order a page's heading can follow its rows, so start at the
    # REVENUE line just before the statement's EXPENDITURES line.
    all_lines = [line.strip() for line in text.splitlines()]
    if "EXPENDITURES" not in all_lines:
        raise LayoutError("no EXPENDITURES line in the PDF text")
    exp_at = all_lines.index("EXPENDITURES")
    rev_at = max((i for i in range(exp_at) if all_lines[i] == "REVENUE"), default=None)
    if rev_at is None:
        raise LayoutError("no REVENUE line before EXPENDITURES in the PDF text")
    unlabelled = list(PDF_UNLABELLED_ROWS.get(year, []))
    out = []
    for line in all_lines[rev_at:]:
        line = line.strip()
        if not line:
            continue
        m = VALUE_ROW.match(" " + line)
        if not m or not re.search(r"\d\.\d{2}|-\s|-$", m.group(2)):
            out.append((line, [None] * 5))
            continue
        label = m.group(1).strip()
        values = [to_number(t) for t in re.findall(NUM, m.group(2))]
        if not label:
            if not unlabelled:
                raise LayoutError(f"{year}: figures without a label: {line}")
            label = unlabelled.pop(0)
        if len(values) == 4:
            values = place_blank(year, label, values)
        elif len(values) != 5:
            raise LayoutError(f"{year}: expected 5 figures, got {len(values)}: {line}")
        out.append((label, values))
        if norm(label) == "surplus (deficit) for the period":
            break
    if unlabelled:
        raise LayoutError(f"{year}: unused labels for unlabelled rows: {unlabelled}")
    return out


def pdf_text(data):
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "document.pdf")
        with open(path, "wb") as f:
            f.write(data)
        return subprocess.run(
            ["pdftotext", "-raw", "-enc", "UTF-8", path, "-"],
            check=True,
            capture_output=True,
        ).stdout.decode("utf-8", errors="replace")


def annex_pdf_rows(data, year):
    """(label, five values) for each line of Annex E in the Annexes PDF.

    Annex E starts at the first "General Fund" line after the first "Annex E"
    line. Page headings between rows come through as rows without figures,
    which the parser skips.
    """
    lines = [line.strip() for line in pdf_text(data).splitlines()]
    if "Annex E" not in lines:
        raise LayoutError(f"{year}: no Annex E in the Annexes PDF")
    start = lines.index("Annex E")
    try:
        start = lines.index("General Fund", start)
    except ValueError:
        raise LayoutError(f"{year}: no General Fund heading in Annex E") from None
    out = []
    for line in lines[start:]:
        if not line:
            continue
        m = VALUE_ROW.match(" " + line)
        if not m or not re.search(r"\d\.\d{2}|-\s|-$", m.group(2)):
            out.append((line, [None] * 5))
            continue
        label = m.group(1).strip()
        values = [to_number(t) for t in re.findall(NUM, m.group(2))]
        if not label:
            raise LayoutError(f"{year}: Annex E figures without a label: {line}")
        if len(values) == 4:
            values = place_blank(year, label, values)
        elif len(values) != 5:
            raise LayoutError(f"{year}: Annex E: expected 5 figures, got {len(values)}: {line}")
        out.append((label, values))
    return out


def split_funds(rows, year):
    """Annex E's rows, cut at each fund heading and ended at the fund's surplus line."""
    funds, current = [], None
    for label, values in rows:
        key = norm(label)
        if key in FUNDS and not any(v is not None for v in values):
            if any(f[0] == FUNDS[key][0] for f in funds):
                raise LayoutError(f"{year}: Annex E has {FUNDS[key][1]} twice")
            current = (FUNDS[key][0], FUNDS[key][1], [])
            funds.append(current)
            continue
        if current is None:
            continue
        current[2].append((label, values))
        if key == "surplus (deficit) for the period":
            current = None
    if not funds or funds[0][0] != "general_fund":
        raise LayoutError(f"{year}: Annex E doesn't start with the General Fund")
    return funds


def amounts(values):
    return {k: round(values[COLUMNS.index(k)], 2) for k in ("original", "final", "actual")}


def parse(rows, year, whole=True):
    """The statement's lines, totals and checks.

    `whole` is the combined statement, which prints every subtotal. A fund's
    statement in Annex E prints only those its lines need: the Special
    Education Fund has no tax and non-tax subtotals, the Special Health Fund
    no continuing appropriations.
    """
    section = None
    rev_group = None
    sector = group = None
    revenue, rev_totals = [], {}
    lines = {"current": [], "continuing": []}
    exp_totals = {}
    seen = set()
    checks = []

    for label, raw in rows:
        key = norm(label)
        has_values = any(v is not None for v in raw)
        if not has_values:
            if key == "revenue":
                section = "revenue"
            elif key == "expenditures":
                section = "expenditures"
            elif key == "current appropriations":
                section, sector, group = "current", None, None
            elif key == "continuing appropriations":
                section, sector, group = "continuing", None, None
            elif section == "revenue":
                if key == "tax revenue":
                    rev_group = "tax"
                elif key == "non-tax revenue":
                    rev_group = "non_tax"
                elif key == "external sources":
                    rev_group = "external"
                elif key.startswith("capital /investment receipts") or key.startswith("capital/investment receipts"):
                    rev_group = "capital_receipts"
            elif section in ("current", "continuing") and key in SECTORS:
                sector, parent = SECTORS[key]
                if parent:
                    group = parent
                elif sector == "other_purposes":
                    group = "other_purposes"
                else:
                    group = None
            continue

        values = [0.0 if v is None else v for v in raw]
        if not consistent(values):
            checks.append(
                {
                    "where": f"{section}: {tidy(label)}" + (f" ({sector})" if sector and key in CLASSES else ""),
                    "issue": "difference columns don't match the amounts",
                    "printed": {"original_less_final": values[2], "final_less_actual": values[4]},
                    "computed": {
                        "original_less_final": round(values[0] - values[1], 2),
                        "final_less_actual": round(values[1] - values[3], 2),
                    },
                }
            )

        if section == "revenue":
            if key in REVENUE_TOTALS:
                rev_totals[REVENUE_TOTALS[key]] = amounts(values)
                continue
            if key not in REVENUE_LINES:
                raise LayoutError(f"{year}: unknown revenue line '{tidy(label)}'")
            line_id, expected = REVENUE_LINES[key]
            if rev_group != expected and not (expected == "external" and rev_group == "external"):
                raise LayoutError(f"{year}: '{tidy(label)}' found under {rev_group}, expected {expected}")
            if line_id in seen:
                raise LayoutError(f"{year}: revenue line '{tidy(label)}' appears twice")
            seen.add(line_id)
            revenue.append({"id": line_id, "label": tidy(label), "group": expected, **amounts(values)})
        elif section in ("current", "continuing"):
            if key in EXPENDITURE_TOTALS:
                exp_totals[EXPENDITURE_TOTALS[key]] = amounts(values)
                continue
            if key not in CLASSES:
                raise LayoutError(f"{year}: unknown expenditure row '{tidy(label)}'")
            if sector is None:
                raise LayoutError(f"{year}: '{tidy(label)}' before any sector heading")
            ident = (section, sector, CLASSES[key])
            if ident in seen:
                raise LayoutError(f"{year}: {ident} appears twice; a sector heading was missed")
            seen.add(ident)
            lines[section].append(
                {"sector": sector, "group": group, "class": CLASSES[key], **amounts(values)}
            )
        else:
            raise LayoutError(f"{year}: figures outside any section: '{tidy(label)}'")

    required = (
        (set(REVENUE_TOTALS.values()), set(EXPENDITURE_TOTALS.values()))
        if whole
        else ({"all"}, {"current", "all", "surplus"})
    )
    for name, have, wanted in (
        ("revenue totals", rev_totals, required[0]),
        ("expenditure totals", exp_totals, required[1]),
    ):
        missing = wanted - set(have)
        if missing:
            raise LayoutError(f"{year}: missing {name}: {sorted(missing)}")
    if lines["continuing"] and "continuing" not in exp_totals:
        raise LayoutError(f"{year}: continuing appropriations without their total")
    zero = {"original": 0.0, "final": 0.0, "actual": 0.0}
    exp_totals.setdefault("continuing", dict(zero))

    def compare(where, printed, parts):
        for col in ("original", "final", "actual"):
            computed = round(sum(p[col] for p in parts), 2)
            if abs(computed - printed[col]) > TOLERANCE:
                checks.append(
                    {
                        "where": where,
                        "issue": f"{col} lines add up to {computed:,.2f}, COA prints {printed[col]:,.2f}",
                        "column": col,
                        "printed": printed[col],
                        "computed": computed,
                    }
                )

    if "tax" in rev_totals:
        compare("Total Tax Revenue", rev_totals["tax"], [r for r in revenue if r["group"] == "tax"])
    if "non_tax" in rev_totals:
        compare("Total Non-Tax Revenue", rev_totals["non_tax"], [r for r in revenue if r["group"] == "non_tax"])
    compare("Total Revenue and Receipts", rev_totals["all"], revenue)
    compare("Total Current Appropriations", exp_totals["current"], lines["current"])
    compare("Total Continuing Appropriations", exp_totals["continuing"], lines["continuing"])
    compare("Total Appropriations", exp_totals["all"], [exp_totals["current"], exp_totals["continuing"]])
    surplus = {
        col: rev_totals["all"][col] - exp_totals["all"][col] for col in ("original", "final", "actual")
    }
    compare("Surplus (Deficit) for the period", exp_totals["surplus"], [surplus])

    return {
        "revenue": {"lines": revenue, "totals": rev_totals},
        "appropriations": {
            "current": {"lines": lines["current"], "total": exp_totals["current"]},
            "continuing": {"lines": lines["continuing"], "total": exp_totals["continuing"]},
            "total": exp_totals["all"],
        },
        "surplus": exp_totals["surplus"],
        "checks": checks,
    }


def extract(path, year):
    with open(path, "rb") as f:
        zipped = f.read()
    with zipfile.ZipFile(io.BytesIO(zipped)) as zf:
        members = [i for i in zf.infolist() if STATEMENT.search(i.filename)]
        if len(members) != 1:
            raise LayoutError(f"{year}: expected one 07-...Part1-FS file, found {[m.filename for m in members]}")
        member = members[0]
        data = zf.read(member)
        annexes = [i for i in zf.infolist() if ANNEXES.search(i.filename)]
        if len(annexes) != 1:
            raise LayoutError(f"{year}: expected one 11-...Part4-Annex file, found {[m.filename for m in annexes]}")
        annex_member = annexes[0]
        annex_data = zf.read(annex_member)
    fmt = member.filename.rsplit(".", 1)[1].lower()
    rows = xlsx_rows(data) if fmt == "xlsx" else pdf_rows(data, year)
    parsed = parse(rows, year)

    annex_fmt = annex_member.filename.rsplit(".", 1)[1].lower()
    annex_rows = (
        xlsx_rows(annex_data, "Annex E") if annex_fmt == "xlsx" else annex_pdf_rows(annex_data, year)
    )
    funds = []
    for fund_id, label, fund_rows in split_funds(annex_rows, year):
        fund_rows, skipped = drop_repeated_totals(fund_rows, parsed, year, label)
        fund = parse(fund_rows, year, whole=False)
        fund["checks"].extend(skipped)
        funds.append({"fund": fund_id, "label": label, **fund})
    parsed["checks"].extend(funds_against_statement(parsed, funds))
    return {
        "year": year,
        "source": {
            "zip_url": SOURCES[year],
            "zip_sha256": hashlib.sha256(zipped).hexdigest(),
            "zip_bytes": len(zipped),
            "statement_format": fmt,
            "statement_sha256": hashlib.sha256(data).hexdigest(),
            "annex_format": annex_fmt,
            "annex_sha256": hashlib.sha256(annex_data).hexdigest(),
        },
        **parsed,
        "funds": funds,
    }


def drop_repeated_totals(rows, whole, year, fund_label):
    """Drop an Annex E row with figures but no label, if it repeats one of the
    combined statement's totals (2022: the combined Total Current
    Appropriations, under the General Fund's). Anything else stops the script."""
    totals = {
        "Total Current Appropriations": whole["appropriations"]["current"]["total"],
        "Total Continuing Appropriations": whole["appropriations"]["continuing"]["total"],
        "Total Appropriations": whole["appropriations"]["total"],
        "Total Revenue and Receipts": whole["revenue"]["totals"]["all"],
    }
    kept, notes = [], []
    for label, values in rows:
        if str(label).strip() or not any(v is not None for v in values):
            kept.append((label, values))
            continue
        v = [0.0 if x is None else x for x in values]
        match = next(
            (
                name
                for name, t in totals.items()
                if all(abs(t[c] - v[COLUMNS.index(c)]) <= TOLERANCE for c in ("original", "final", "actual"))
            ),
            None,
        )
        if match is None:
            raise LayoutError(f"{year}: Annex E ({fund_label}): figures without a label: {values}")
        notes.append(
            {
                "where": f"Annex E ({fund_label})",
                "issue": f"a row without a label repeats the combined statement's {match}; left out",
            }
        )
    return kept, notes


def funds_against_statement(whole, funds):
    """Annex E's funds must add up to the combined statement, line by line."""
    checks = []

    def total(where, printed, parts):
        for col in ("original", "final", "actual"):
            computed = round(sum(p[col] for p in parts), 2)
            if abs(computed - printed[col]) > TOLERANCE:
                checks.append(
                    {
                        "where": f"Annex E: {where}",
                        "issue": f"{col}: the funds add up to {computed:,.2f}, the statement prints {printed[col]:,.2f}",
                        "column": col,
                        "printed": printed[col],
                        "computed": computed,
                    }
                )

    def key(line):
        return (line["sector"], line["class"])

    for section in ("current", "continuing"):
        mine = {key(l): l for l in whole["appropriations"][section]["lines"]}
        theirs = {}
        for f in funds:
            for l in f["appropriations"][section]["lines"]:
                theirs.setdefault(key(l), []).append(l)
        for k in sorted(set(mine) | set(theirs)):
            zero = {"original": 0.0, "final": 0.0, "actual": 0.0}
            total(f"{section} {k[0]} {k[1]}", mine.get(k, zero), theirs.get(k, []))
        total(f"total {section}", whole["appropriations"][section]["total"],
              [f["appropriations"][section]["total"] for f in funds])
    total("total appropriations", whole["appropriations"]["total"],
          [f["appropriations"]["total"] for f in funds])
    total("total revenue and receipts", whole["revenue"]["totals"]["all"],
          [f["revenue"]["totals"]["all"] for f in funds])
    return checks


def main():
    if not os.path.isdir(RAW):
        sys.exit(f"No folder {RAW}: download the audit report zips first (see this script's docstring).")
    years = []
    for name in sorted(os.listdir(RAW)):
        m = ZIP_NAME.match(name)
        if not m:
            continue
        year = int(m.group(1))
        if year not in SOURCES:
            sys.exit(f"{name}: add its COA download link to SOURCES")
        try:
            entry = extract(os.path.join(RAW, name), year)
        except LayoutError as e:
            sys.exit(f"{name}: {e}")
        years.append(entry)
        rev = entry["revenue"]["totals"]["all"]
        cur = entry["appropriations"]["current"]["total"]
        print(
            f"{year}: revenue {rev['actual'] / 1e6:,.2f}M of {rev['final'] / 1e6:,.2f}M budgeted; "
            f"current spending {cur['actual'] / 1e6:,.2f}M of {cur['final'] / 1e6:,.2f}M"
        )
        for f in entry["funds"]:
            fc = f["appropriations"]["current"]["total"]
            print(f"  {f['label']}: current {fc['actual'] / 1e6:,.2f}M of {fc['final'] / 1e6:,.2f}M")
            for c in f["checks"]:
                print(f"    CHECK {c['where']}: {c['issue']}")
        for c in entry["checks"]:
            print(f"  CHECK {c['where']}: {c['issue']}")
    if not years:
        sys.exit(f"No paranaque-city-annual-audit-report-<year>.zip in {RAW}")

    out = {
        "title": "City of Parañaque: budget and actual amounts, as audited by COA",
        "source": {
            "publisher": "Commission on Audit (COA)",
            "document": "Annual Audit Report on the City of Parañaque, Part I: "
            "Statement of Comparison of Budget and Actual Amounts",
            "index_url": INDEX_URL,
        },
        "unit": "PHP",
        "coverage": "General Fund and Special Education Fund (and, from 2025, the Special Health "
        "Fund) together, as the statement presents them. Annex E of each report splits the same "
        "statement by fund.",
        "basis": "Budget basis. Actual spending is obligations: amounts the city committed "
        "against the year's appropriations, not cash paid out. Current appropriations are "
        "that year's budget; continuing appropriations are earlier years' capital outlay "
        "carried over. Each report's Notes reconcile these figures with the accrual-basis "
        "Statement of Financial Performance.",
        "checks_note": "COA's own arithmetic as checked by the extraction script: each row's "
        "difference columns, the subtotals and the totals. An empty list means everything "
        "added up.",
        "years": sorted(years, key=lambda y: y["year"]),
    }
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"Wrote {os.path.relpath(OUT, ROOT)} ({len(years)} years)")


if __name__ == "__main__":
    main()
