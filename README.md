# Trialwise

Free, independent cancer clinical trial finder for Australian patients, in plain English.

- **Find my trials (`#start`):** a full-screen flow with one question per screen: cancer type, what the patient has been told (optional), treatment so far, and location. Every question has "I'm not sure". No account is needed; results come straight after. "Edit answers" pre-fills the previous answers.
- **For someone I support (`#start?who=carer`):** the same real search, worded for carers ("What type of cancer does the person you're helping have?"). Switch between "For me" and "For someone I support" at the top of the quiz.
- **Site-level status:** each Australian site's status is shown exactly as ClinicalTrials.gov reports it. It is never inferred from the study's overall status. Results show studies with a recruiting site in the chosen state first, then a separate, clearly marked "Recruitment status not confirmed" section (unknown or conflicting status, or no state given). Opening-soon, other-state and no-confirmed-site groups are opt-in, with counts. Sort within sections and filter by study type, phase, keyword or freshness.
- **Why each study appeared:** based on structured registry conditions and site status. Stage, recurrence and previous treatment are never claimed as a match; the exact inclusion or exclusion wording is quoted to ask about. No match scores.
- **ANZCTR:** studies from an official ANZCTR XML export (see `data/raw/README.md`) are merged and de-duplicated, keeping both registry records. The export has no site-level status, so these show in the "not confirmed" section with the copy's date. The import prints a coverage report. **No export is committed yet, so the live site has no ANZCTR copy.**
- **Live data:** every search calls the [ClinicalTrials.gov API v2](https://clinicaltrials.gov/data-api/api) from the browser, sending only cancer-type terms and "Australia". Results are cached for 15 minutes and labelled as a saved copy. Registry outages are shown as errors, never as "no trials".
- **Plain English:** each card leads with a plain-English title built only from the study's own registry fields, with the registry title (and the official scientific title in details) kept. A glossary of 70+ terms is underlined in every listing, and the original wording is always kept.
- **Shortlist:** saved in this browser (not an account), with a clear control. *Re-check registry status* shows per-site changes and keeps the last successful check if a re-check fails.
- **Print for my doctor:** choose 1–5 studies; prints registry IDs, local site status, honest dates, what to ask about and questions. Search answers are only included if ticked.
- **Previews (fictional, in memory only):** My Trialwise (`#dashboard`, `#profile`, `#updates`, `#preferences`, `#account`), People I support (`#support`) and For researchers (`#research`). Nothing is saved, sent or shared. Production gates are in [docs/PRODUCTION_GATES.md](docs/PRODUCTION_GATES.md).

**Single-file demo:** the whole app (HTML, styles, glossary and script) is `site/index.html`. Images are in `site/img/`; the ANZCTR snapshot is built into `site/data/` at deploy time. No build step. `.github/workflows/pages.yml` deploys `site/` to **GitHub Pages** on every push to `main`, after the tests pass.

Run locally: `python3 -m http.server -d site` and then open http://localhost:8000.

Tests: `python3 -m unittest discover -s tests/python` (ANZCTR import) and `cd tests/e2e && npm ci && npm test` (acceptance tests T01–T34 and regression tests T35–T45, including an axe accessibility scan) in Google Chrome against fictional fixtures, with no live registry calls. GitHub Actions runs them on every pull request (`.github/workflows/test.yml`), and the Pages deploy only runs if they pass. See [docs/IMPLEMENTATION_REPORT.md](docs/IMPLEMENTATION_REPORT.md) and [docs/AUDIT_ROUND_2.md](docs/AUDIT_ROUND_2.md).

Research, competitor audit and design decisions are in [RESEARCH.md](RESEARCH.md).
