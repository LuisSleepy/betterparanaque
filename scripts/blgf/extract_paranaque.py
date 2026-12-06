#!/usr/bin/env python3
"""
Extract the City of Parañaque's rows from BLGF fiscal data workbooks.

BLGF (Bureau of Local Government Finance) publishes these at
https://blgf.gov.ph/lgu-fiscal-data/ . The site blocks scripted downloads,
so download the workbooks by hand into raw_data/blgf/ (they are git-ignored):

  - sre/SRE-QTR-<year>.xlsx                     quarterly Statement of
                                                Receipts and Expenditures,
                                                FY 2009 onwards
  - sre/By-LGU-SRE-<year>-Q<n>*.xlsx            the same, for a year BLGF
                                                has not yet published in
                                                full (e.g. FY 2026 Q3)
  - ari/By-LGU-ARI-and-Dependencies-<year>.xlsx Annual Regular Income

Then run (on Windows, `python` instead of `python3`):

  python3 scripts/blgf/extract_paranaque.py

Writes:
  src/data/transparency/sre.json   one entry per quarter (year to date)
  src/data/statistics/ari.json     one entry per fiscal year; left as it is
                                   when no ARI workbook is present

Columns are matched by their header text, not position, and the script stops
if a header it relies on is missing, so a layout change cannot silently put a
figure in the wrong field. Amounts are converted from pesos to millions.
A quarter in which the city filed no SRE with BLGF (FY 2009 Q1-Q3) has no
row for it; that quarter is skipped and reported.
"""

import glob
import json
import os
import re
import sys
from datetime import date

import openpyxl

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW = os.path.join(ROOT, "raw_data", "blgf")
SRE_OUT = os.path.join(ROOT, "src", "data", "transparency", "sre.json")
ARI_OUT = os.path.join(ROOT, "src", "data", "statistics", "ari.json")

LGU_NAME = "Parañaque City"
SOURCE_PAGE = "https://blgf.gov.ph/lgu-fiscal-data/"

# --- SRE: header path (as printed by BLGF, normalised) -> JSON path ---------

COI = "current operating income"
COE = "total current operating expenditures"
SRE_COLUMNS = {
    f"{COI} > local sources > tax revenue > real property tax > general fund": "current_operating_income.local_sources.tax_revenue.real_property_tax.general_fund",
    f"{COI} > local sources > tax revenue > real property tax > special education fund": "current_operating_income.local_sources.tax_revenue.real_property_tax.special_education_fund",
    f"{COI} > local sources > tax revenue > real property tax > total": "current_operating_income.local_sources.tax_revenue.real_property_tax.total",
    f"{COI} > local sources > tax revenue > tax on business": "current_operating_income.local_sources.tax_revenue.tax_on_business",
    f"{COI} > local sources > tax revenue > other taxes": "current_operating_income.local_sources.tax_revenue.other_taxes",
    f"{COI} > local sources > tax revenue > total tax revenue": "current_operating_income.local_sources.tax_revenue.total_tax_revenue",
    f"{COI} > local sources > non-tax revenue > regulatory fees": "current_operating_income.local_sources.non_tax_revenue.regulatory_fees",
    f"{COI} > local sources > non-tax revenue > service/ user charges": "current_operating_income.local_sources.non_tax_revenue.service_user_charges",
    f"{COI} > local sources > non-tax revenue > receipts from economic enterprises": "current_operating_income.local_sources.non_tax_revenue.receipts_from_economic_enterprises",
    f"{COI} > local sources > non-tax revenue > other receipts": "current_operating_income.local_sources.non_tax_revenue.other_receipts",
    f"{COI} > local sources > non-tax revenue > total non-tax revenue": "current_operating_income.local_sources.non_tax_revenue.total_non_tax_revenue",
    f"{COI} > local sources > total local sources": "current_operating_income.local_sources.total_local_sources",
    f"{COI} > external sources > national tax allotment": "current_operating_income.external_sources.national_tax_allotment",
    f"{COI} > external sources > other shares from national tax collection": "current_operating_income.external_sources.other_shares_from_national_tax_collection",
    f"{COI} > external sources > inter-local transfers": "current_operating_income.external_sources.inter_local_transfers",
    f"{COI} > external sources > extraordinary receipts/ grants/ donations/ aids": "current_operating_income.external_sources.extraordinary_receipts_grants_donations_aids",
    f"{COI} > external sources > total external sources": "current_operating_income.external_sources.total_external_sources",
    f"{COI} > total current operating income": "current_operating_income.total_current_operating_income",
    # BLGF's merged header cells file General Public Services under income;
    # it is the first expenditure column.
    f"{COI} > general public services": "total_current_operating_expenditures.general_public_services",
    f"{COE} > social services > education, culture & sports/ manpower development": "total_current_operating_expenditures.social_services.education_culture_sports_manpower_development",
    f"{COE} > social services > health, nutrition & population control": "total_current_operating_expenditures.social_services.health_nutrition_population_control",
    f"{COE} > social services > labor and employment": "total_current_operating_expenditures.social_services.labor_and_employment",
    f"{COE} > social services > housing and community development": "total_current_operating_expenditures.social_services.housing_and_community_development",
    f"{COE} > social services > social services and social welfare": "total_current_operating_expenditures.social_services.social_services_and_social_welfare",
    f"{COE} > social services > total social services": "total_current_operating_expenditures.social_services.total_social_services",
    f"{COE} > economic services": "total_current_operating_expenditures.economic_services",
    f"{COE} > debt service (interest expense & other charges)": "total_current_operating_expenditures.debt_service_interest_expense",
    f"{COE} > total current operating expenditures": "total_current_operating_expenditures.total_current_operating_expenditures",
    "net operating income/ (loss) from current operations": "net_operating_income_loss_from_current_operations",
    "non-income receipts > capital/ investment receipts > proceeds from sale of assets": "non_income_receipts.capital_investment_receipts.proceeds_from_sale_of_assets",
    "non-income receipts > capital/ investment receipts > proceeds from sale of debt securities of other entities": "non_income_receipts.capital_investment_receipts.proceeds_from_sale_of_debt_securities_of_other_entities",
    "non-income receipts > capital/ investment receipts > collection of loans receivables": "non_income_receipts.capital_investment_receipts.collection_of_loans_receivables",
    "non-income receipts > capital/ investment receipts > total capital/investment receipts": "non_income_receipts.capital_investment_receipts.total_capital_investment_receipts",
    "non-income receipts > receipts from loans and borrowings > acquisition of loans": "non_income_receipts.receipts_from_loans_and_borrowings.acquisition_of_loans",
    "non-income receipts > receipts from loans and borrowings > issuance of bonds": "non_income_receipts.receipts_from_loans_and_borrowings.issuance_of_bonds",
    "non-income receipts > receipts from loans and borrowings > total receipts from loans and borrowings": "non_income_receipts.receipts_from_loans_and_borrowings.total_receipts_from_loans_and_borrowings",
    "non-income receipts > other non-income receipts": "non_income_receipts.other_non_income_receipts",
    "non-income receipts > total non-income receipts": "non_income_receipts.total_non_income_receipts",
    "non-operating expenditures > capital/ investment expenditures > purchase/ construct of property plant and equipment (assets/ capital outlay)": "non_operating_expenditures.capital_investment_expenditures.purchase_construct_of_property_plant_and_equipment",
    "non-operating expenditures > capital/ investment expenditures > purchase of debt securities of other entities (investment outlay)": "non_operating_expenditures.capital_investment_expenditures.purchase_of_debt_securities_of_other_entities",
    "non-operating expenditures > capital/ investment expenditures > grant/ make loan to other entities (investment outlay)": "non_operating_expenditures.capital_investment_expenditures.grant_make_loan_to_other_entities",
    "non-operating expenditures > capital/ investment expenditures > total capital/ investment expenditures": "non_operating_expenditures.capital_investment_expenditures.total_capital_investment_expenditures",
    "non-operating expenditures > debt service (principal cost) > payment of loan amortization": "non_operating_expenditures.debt_service_principal_cost.payment_of_loan_amortization",
    "non-operating expenditures > debt service (principal cost) > retirement/ redemption of bonds/ debt securities": "non_operating_expenditures.debt_service_principal_cost.retirement_redemption_of_bonds_debt_securities",
    "non-operating expenditures > debt service (principal cost) > total debt service (principal cost)": "non_operating_expenditures.debt_service_principal_cost.total_debt_service_principal_cost",
    "non-operating expenditures > other non-operating expenditures": "non_operating_expenditures.other_non_operating_expenditures",
    "non-operating expenditures > total non-operating expenditures": "non_operating_expenditures.total_non_operating_expenditures",
    "net increase/ (decrease) in funds": "fund_summary.net_increase_decrease_in_funds",
    "add: cash balance, beginning": "fund_summary.add_cash_balance_beginning",
    "fund/ cash available": "fund_summary.fund_cash_available",
    "less: payment of prior year/s accounts payable": "fund_summary.less_payment_of_prior_years_accounts_payable",
    "continuing appropriation": "fund_summary.continuing_appropriation",
    "fund/ cash balance, end": "fund_summary.fund_cash_balance_end",
}
# Older workbooks (FY 2009-2023) name some columns differently; each alias
# names the same figure. The Internal Revenue Allotment (IRA) became the
# National Tax Allotment (NTA) after the Supreme Court's Mandanas ruling.
SRE_ALIASES = {
    f"{COI} > external sources > internal revenue allotment": f"{COI} > external sources > national tax allotment",
    f"{COI} > external sources > other shares from national tax collections": f"{COI} > external sources > other shares from national tax collection",
    f"{COI} > local sources > non-tax revenue > other receipts (other general income)": f"{COI} > local sources > non-tax revenue > other receipts",
    f"{COI} > local sources > non-tax revenue > other receipts (general income)": f"{COI} > local sources > non-tax revenue > other receipts",
    "non-income receipts > capital/ investment receipts > total capital/ investment receipts": "non-income receipts > capital/ investment receipts > total capital/investment receipts",
    "non-income receipts > capital/ investment receipts > total capital / investment receipts": "non-income receipts > capital/ investment receipts > total capital/investment receipts",
    # FY 2009 Q4 puts the two totals directly under "local sources".
    f"{COI} > local sources > total tax revenue": f"{COI} > local sources > tax revenue > total tax revenue",
    f"{COI} > local sources > total non-tax revenue": f"{COI} > local sources > non-tax revenue > total non-tax revenue",
}

# Quarters whose figures need a caveat on the site. BLGF publishes what the
# city filed; these notes explain it, they don't change the numbers.
SRE_NOTES = {
    # Income, tax and NTA all fall from Q2 to Q3, and Q2 + Q3 NTA equals Q4's,
    # so the city seems to have filed July to September alone. Only one other
    # of the 140 cities in BLGF's file falls like this.
    "Q3-2018": (
        "These figures are lower than Q2's, so they seem to cover July to September "
        "only, not January to September. They are shown as BLGF published them and "
        "are not compared with other years."
    ),
    # BLGF's Q3 2022 row for the city has income and fund figures but leaves
    # every spending line blank (zero), so September's year-to-date spending
    # would read as nothing. Q4 is complete.
    "Q3-2022": (
        "BLGF's file leaves this quarter's spending blank, so spending shows as "
        "zero. Income is complete. Full-year 2022 spending is in Q4."
    ),
}

# --- ARI: header path -> JSON path ------------------------------------------

LSR = "locally sourced revenue (lsr)"
OSN = "other shares from national tax collection"
ARI_COLUMNS = {
    f"{LSR} > tax revenue > real property tax (general fund)": "locally_sourced_revenue.tax_revenue.real_property_tax_general_fund",
    f"{LSR} > tax revenue > tax on business": "locally_sourced_revenue.tax_revenue.tax_on_business",
    f"{LSR} > tax revenue > other taxes": "locally_sourced_revenue.tax_revenue.other_taxes",
    f"{LSR} > tax revenue > total tax revenue": "locally_sourced_revenue.tax_revenue.total_tax_revenue",
    f"{LSR} > non-tax revenue > regulatory fees": "locally_sourced_revenue.non_tax_revenue.regulatory_fees",
    f"{LSR} > non-tax revenue > service/user charges": "locally_sourced_revenue.non_tax_revenue.service_user_charges",
    f"{LSR} > non-tax revenue > receipts from economic enterprises": "locally_sourced_revenue.non_tax_revenue.receipts_from_economic_enterprises",
    f"{LSR} > non-tax revenue > total non-tax revenue": "locally_sourced_revenue.non_tax_revenue.total_non_tax_revenue",
    f"{LSR} > total lsr": "locally_sourced_revenue.total_locally_sourced_revenue",
    "interest income": "other_income_sources.interest_income",
    "national tax allotment (nta)": "other_income_sources.national_tax_allotment",
    f"{OSN} > share from economic zone (ra 7227)": "other_shares_from_national_tax_collection.share_from_economic_zone",
    f"{OSN} > share from evat": "other_shares_from_national_tax_collection.share_from_evat",
    f"{OSN} > share from national wealth": "other_shares_from_national_tax_collection.share_from_national_wealth",
    f"{OSN} > share from pagcor/pcso/lotto": "other_shares_from_national_tax_collection.share_from_pagcor_pcso_lotto",
    f"{OSN} > share from tobacco excise tax (ra 7171)": "other_shares_from_national_tax_collection.share_from_tobacco_excise_tax",
    f"{OSN} > others": "other_shares_from_national_tax_collection.others",
    f"{OSN} > total other shares from national tax collection": "other_shares_from_national_tax_collection.total_other_shares",
    "annual regular income (ari)": "summary_indicators.annual_regular_income",
    "lsr dependency": "summary_indicators.dependency_rates.lsr_dependency",
    "nta dependency": "summary_indicators.dependency_rates.nta_dependency",
    "other shares from national tax dependency": "summary_indicators.dependency_rates.other_shares_from_national_tax_dependency",
}
# Older workbooks name some columns differently. The Internal Revenue
# Allotment (IRA) became the National Tax Allotment (NTA) after the Supreme
# Court's Mandanas ruling; BLGF's headers switched in FY 2023.
ARI_ALIASES = {
    "internal revenue allotment (ira)": "national tax allotment (nta)",
    "ira dependency": "nta dependency",
    f"{LSR} > total locally - sourced revenue (lsr)": f"{LSR} > total lsr",
}
PERCENT_FIELDS = {"lsr_dependency", "nta_dependency", "other_shares_from_national_tax_dependency"}


def norm(text):
    return re.sub(r"\s+", " ", str(text)).strip().lower()


def header_paths(rows, header_row, depth, ncols):
    """Join BLGF's merged multi-row headers into "a > b > c" paths."""
    current = [None] * depth
    paths = []
    for col in range(ncols):
        for level in range(depth):
            row = rows[header_row + level]
            cell = row[col] if col < len(row) else None
            # Formula legends like "a" or "e = sum(a,b,c,d)" are not headers.
            if cell is not None and not re.fullmatch(r"[a-h]( = .*)?", str(cell).strip()):
                current[level] = cell
                for deeper in range(level + 1, depth):
                    current[deeper] = None
        paths.append(" > ".join(norm(c) for c in current if c))
    return paths


def set_path(obj, dotted, value):
    keys = dotted.split(".")
    for key in keys[:-1]:
        obj = obj.setdefault(key, {})
    obj[keys[-1]] = value


def find_lgu_row(rows, start, allow_missing=False):
    matches = [r for r in rows[start:] if len(r) > 3 and r[3] and is_lgu(r[3])]
    if not matches and allow_missing:
        return None
    if len(matches) != 1:
        raise SystemExit(f"Expected one '{LGU_NAME}' row, found {len(matches)}")
    return matches[0]


def is_lgu(name):
    # The FY 2016 and 2017 workbooks spell the name "Paraãƒâ€˜Aque City": an
    # "Ñ" garbled by a double encoding. Match either form.
    return norm(name) == norm(LGU_NAME) or re.fullmatch(r"para\S*aque city", norm(name))


def find_header_row(rows):
    for i, row in enumerate(rows[:20]):
        if any(c is not None and norm(c) == "lgu name" for c in row):
            return i
    raise SystemExit("No 'LGU NAME' header row found")


def millions(value):
    return round((value or 0) / 1_000_000, 2)


def extract_row(rows, columns, depth, convert, allow_missing=False):
    header_row = find_header_row(rows)
    ncols = max(len(r) for r in rows[header_row : header_row + depth])
    paths = header_paths(rows, header_row, depth, ncols)
    lgu = find_lgu_row(rows, header_row + depth, allow_missing)
    if lgu is None:
        return None, None

    out, seen = {}, set()
    for col, path in enumerate(paths):
        target = columns.get(path)
        if target and target not in seen:  # BLGF repeats the last header
            seen.add(target)
            set_path(out, target, convert(target, lgu[col]))
    missing = sorted(set(columns.values()) - seen)
    if missing:
        raise SystemExit("Columns not found (layout changed?):\n  " + "\n  ".join(missing))
    return lgu, out


def quarter_of(sheet_name, title):
    for text in (title or "", sheet_name):
        match = re.search(r"(20\d\d)\s*-?\s*Q?\s*([1-4])\b", text, re.I) or re.search(
            r"Q\s*([1-4])\s*-?\s*(20\d\d)", text, re.I
        )
        if match:
            a, b = match.groups()
            year, q = (a, b) if len(a) == 4 else (b, a)
            return int(year), int(q)
    raise SystemExit(f"Cannot tell the quarter of sheet '{sheet_name}' ({title})")


def extract_sre():
    quarters, not_filed = [], []
    columns = {**SRE_COLUMNS, **{old: SRE_COLUMNS[new] for old, new in SRE_ALIASES.items()}}
    paths = glob.glob(os.path.join(RAW, "sre", "SRE-QTR-*.xlsx")) + glob.glob(
        os.path.join(RAW, "sre", "By-LGU-SRE-*-Q*.xlsx")
    )
    for path in sorted(paths):
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        for sheet in wb.sheetnames:
            # "Metadata" from FY 2023, "QUARTERLY METADATA" before
            if "metadata" in norm(sheet):
                continue
            rows = list(wb[sheet].iter_rows(values_only=True))
            title = next((r[1] for r in rows[1:6] if r[1] and "FY" in str(r[1])), "")
            year, q = quarter_of(sheet, title)
            lgu, data = extract_row(rows, columns, 5, lambda _k, v: millions(v), allow_missing=True)
            if lgu is None:
                not_filed.append(f"Q{q}-{year}")
                continue
            quarters.append(
                {
                    "period": f"Q{q}-{year}",
                    "basis": "year_to_date",
                    "preliminary": "preliminary" in str(title).lower(),
                    "source_file": os.path.basename(path),
                    **({"note": SRE_NOTES[f"Q{q}-{year}"]} if f"Q{q}-{year}" in SRE_NOTES else {}),
                    "location_info": {
                        "region": lgu[1],
                        "province": lgu[2],
                        "lgu_name": LGU_NAME,
                        "lgu_type": lgu[4],
                    },
                    **data,
                }
            )
    quarters.sort(key=lambda x: (x["period"][3:], x["period"][:2]))
    periods = [q["period"] for q in quarters]
    duplicates = sorted({p for p in periods if periods.count(p) > 1})
    if duplicates:
        raise SystemExit(f"The same quarter appears in more than one workbook: {duplicates}")
    return quarters, not_filed


def extract_ari():
    years = []
    for path in sorted(glob.glob(os.path.join(RAW, "ari", "By-LGU-ARI-and-Dependencies-*.xlsx"))):
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        # The data sheet is named "Data", "FY2022" or "ARI 2024" depending on
        # the year; the others hold notes and metadata.
        sheet = next(s for s in wb.sheetnames if norm(s) not in {"metadata", "municipality", "note"})
        rows = list(wb[sheet].iter_rows(values_only=True))
        title = next((str(r[1]) for r in rows[1:6] if r[1] and "FY" in str(r[1])), "")
        year = int(re.search(r"20\d\d", title).group())

        def convert(target, value):
            if target.rsplit(".", 1)[-1] in PERCENT_FIELDS:
                return f"{round((value or 0) * 100, 2)}%"
            return millions(value)

        columns = {**ARI_COLUMNS, **{old: ARI_COLUMNS[new] for old, new in ARI_ALIASES.items()}}
        header_row = find_header_row(rows)
        ncols = max(len(r) for r in rows[header_row : header_row + 4])
        headers = set(header_paths(rows, header_row, 4, ncols))
        lgu, data = extract_row(rows, columns, 4, convert)
        years.append(
            {
                "period": f"FY-{year}",
                "preliminary": "preliminary" in (title + path).lower(),
                "source_file": os.path.basename(path),
                "location_info": {
                    "region": lgu[1],
                    "province": lgu[2],
                    "lgu_name": LGU_NAME,
                    "lgu_type": lgu[4],
                },
                # What BLGF's header calls the national allotment that year
                "allotment_name": "IRA" if "internal revenue allotment (ira)" in headers else "NTA",
                **data,
            }
        )
    years.sort(key=lambda x: x["period"], reverse=True)  # latest first
    return years


def check_sre(q):
    """BLGF's own totals should match their parts (to rounding)."""
    inc = q["current_operating_income"]
    parts = inc["local_sources"]["total_local_sources"] + inc["external_sources"]["total_external_sources"]
    if abs(parts - inc["total_current_operating_income"]) > 0.05:
        print(f"Warning: {q['period']} income parts {parts:.2f} != total {inc['total_current_operating_income']:.2f}")


def check_sre_series(sre):
    """Year-to-date income and spending should not fall within a year, unless noted."""
    for prev, q in zip(sre, sre[1:]):
        if prev["period"][3:] != q["period"][3:] or {prev["period"], q["period"]} & SRE_NOTES.keys():
            continue
        a = prev["current_operating_income"]["total_current_operating_income"]
        b = q["current_operating_income"]["total_current_operating_income"]
        if b < a:
            print(f"Warning: {q['period']} year-to-date income {b:.2f} is below {prev['period']}'s {a:.2f}")
        a = prev["total_current_operating_expenditures"]["total_current_operating_expenditures"]
        b = q["total_current_operating_expenditures"]["total_current_operating_expenditures"]
        if b < a:
            print(f"Warning: {q['period']} year-to-date spending {b:.2f} is below {prev['period']}'s {a:.2f}")


def check_ari(y):
    """BLGF's own totals should match their parts (to rounding)."""
    lsr = y["locally_sourced_revenue"]
    tax, non_tax = lsr["tax_revenue"], lsr["non_tax_revenue"]
    checks = {
        "tax revenue": (
            sum(v for k, v in tax.items() if k != "total_tax_revenue"),
            tax["total_tax_revenue"],
        ),
        "non-tax revenue": (
            sum(v for k, v in non_tax.items() if k != "total_non_tax_revenue"),
            non_tax["total_non_tax_revenue"],
        ),
        "locally sourced revenue": (
            tax["total_tax_revenue"] + non_tax["total_non_tax_revenue"],
            lsr["total_locally_sourced_revenue"],
        ),
        "annual regular income": (
            lsr["total_locally_sourced_revenue"]
            + y["other_income_sources"]["interest_income"]
            + y["other_income_sources"]["national_tax_allotment"]
            + y["other_shares_from_national_tax_collection"]["total_other_shares"],
            y["summary_indicators"]["annual_regular_income"],
        ),
    }
    for name, (parts, total) in checks.items():
        if abs(parts - total) > 0.05:
            print(f"Warning: {y['period']} {name} parts {parts:.2f} != total {total:.2f}")


def main():
    if not os.path.isdir(RAW):
        sys.exit(f"Put the BLGF workbooks in {RAW} first (see this file's docstring).")
    (sre, not_filed), ari = extract_sre(), extract_ari()
    if not sre:
        sys.exit("Need at least one SRE-QTR-*.xlsx in raw_data/blgf/sre/")
    for q in sre:
        check_sre(q)
    check_sre_series(sre)
    for y in ari:
        check_ari(y)

    meta = {
        "source": "Bureau of Local Government Finance (BLGF), Department of Finance",
        "sourceUrl": SOURCE_PAGE,
        "unit": "PHP millions",
        "extractedAt": date.today().isoformat(),
    }
    with open(SRE_OUT, "w", encoding="utf-8") as fh:
        json.dump(sre, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    if ari:
        with open(ARI_OUT, "w", encoding="utf-8") as fh:
            json.dump(ari, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
    print(json.dumps(meta))
    print(f"SRE: {', '.join(q['period'] + (' (prelim)' if q['preliminary'] else '') for q in sre)}")
    if not_filed:
        print(f"SRE: no {LGU_NAME} row (not filed with BLGF): {', '.join(not_filed)}")
    if ari:
        print(f"ARI: {', '.join(y['period'] + (' (prelim)' if y['preliminary'] else '') for y in ari)}")
    else:
        print(f"ARI: no workbooks in raw_data/blgf/ari/; {os.path.relpath(ARI_OUT, ROOT)} left as it is")


if __name__ == "__main__":
    main()
