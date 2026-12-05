# Directory data sources

The files in this folder describe the City Government of Parañaque. They were
built from the city's official website, `paranaque.gov.ph`, retrieved on
**2026-12-06**.

| File | Source pages |
|------|--------------|
| `executive.json` | [City Officials](https://paranaque.gov.ph/city-officials/), [Mayor](https://paranaque.gov.ph/mayor/), [Contact Us / Hotlines](https://paranaque.gov.ph/hotlines-directory-2/) |
| `legislative.json` | [City Council Secretariat: Standing Committees, Tenth (10th) Council, July 3, 2025](https://paranaque.gov.ph/city-council-secretariat1/) for names, ex-officio members, floor leaders and committees; [City Officials](https://paranaque.gov.ph/city-officials/) for districts and nicknames |
| `barangays.json` | [City Officials](https://paranaque.gov.ph/city-officials/), [Contact Us / Hotlines](https://paranaque.gov.ph/hotlines-directory-2/) |
| `departments.json` | [City Departments](https://paranaque.gov.ph/city-departments/) and each department's page, [Services](https://paranaque.gov.ph/services/) |

## Corrections made to the source

The city's pages contain some copy-paste errors. These were corrected or left
out rather than copied:

- **Phone numbers** are written in the current Metro Manila format,
  `(02) 8XXX-XXXX`. The source used several styles, including the outdated
  `(08) 826 8281`.
- **CSWDO phone** is left out: the source lists the same number as CENRO.
- **Assessor's Facebook link** is left out: the source shows BPLO's page.
- **Special Services Office Facebook link** is left out: the source runs
  CENRO's link onto the end of it.
- **City Health Office Facebook link** is left out: the source link is
  incomplete.
- **Department websites** point to each department's page on
  `paranaque.gov.ph`, or to the office's own portal where one exists (BPLO,
  City Treasurer).
- **"HON." titles** are dropped from names.
- **Sto. Niño** is spelled with ñ; the source wrote "STO. NINO".
- **Council member names** use the formal names from the committee roster
  (for example "PABLO A. OLIVAREZ II"), because the officials page links each
  councilor to the committees they chair by exact name. The shorter names and
  nicknames on the City Officials page ("Paolo", "Toki", "Wahoo") are kept in a
  `nickname` field.
- **Roster typos** fixed so each person has one spelling: "AVIKTOR" → "VIKTOR",
  "JJOSE" → "JOSE", a trailing period after "FRIAS", "GABRIEL – VELASCO" →
  "GABRIEL-VELASCO", and "COUN" without its period.
- **Committee names** drop the "Committee on" prefix and spell out "&" as
  "and". Wording otherwise follows the roster, e.g. "Person with Disabilities
  (PWD)".

## Open questions

- **Merville's Punong Barangay**: the City Officials page says "Ed Bernabe";
  the Hotlines Directory says "Ad Bernabe". `barangays.json` uses "Ed Bernabe".
- **Committee roster date**: the roster is dated July 3, 2025, the start of
  the term. A second copy of the page,
  [City Council Secretariat](https://paranaque.gov.ph/city-council-secretariat/)
  dated July 7, 2025, has every name left blank, so the July 3 roster is used.
  Committee assignments may have changed since.
- **Council number**: the roster calls this the "Tenth (10th) Council", which
  matches the 10th term since Parañaque became a city in 1998. A July 2025 news
  post calls it the "20th City Council". `legislative.json` uses "10th".
- **Mayor's and Vice Mayor's office phones and emails** are not published.
- **Barangay councils** (kagawads, SK officials) are not published; each
  barangay lists only its Punong Barangay.
- **Barangay addresses** are generic ("Barangay Hall, Brgy. …"), not street
  addresses.
- **Congressional representatives** (Districts I and II) appear on the City
  Officials page but are national officials, so they are not included.
