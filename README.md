# Trialwise

Free, independent cancer clinical trial finder for Australian patients, in plain English.

- **Find my trials (`#start`):** a full-screen flow with one question per screen: cancer type, what the patient has been told (optional), treatment so far, and location. Every question has "I'm not sure". No account is needed; results come straight after. "Edit answers" pre-fills the previous answers.
- **Site-level status:** each Australian site's status is shown exactly as ClinicalTrials.gov reports it. It is never inferred from the study's overall status. Results default to studies with a recruiting site in the chosen state; opening-soon, needs-checking, other-state and not-recruiting groups are opt-in, with counts.
- **Why each study appeared:** based on structured registry conditions and site status. Stage, recurrence and previous treatment are never claimed as a match; the exact inclusion or exclusion wording is quoted to ask about. No match scores.
- **ANZCTR:** studies from an official ANZCTR XML export (see `data/raw/README.md`) are merged and de-duplicated, keeping both registry records. The export has no site-level status, so these show as "needs checking" with the copy's date.
- **Live data:** every search calls the [ClinicalTrials.gov API v2](https://clinicaltrials.gov/data-api/api) from the browser, sending only cancer-type terms and "Australia". Results are cached for 15 minutes and labelled as a saved copy. Registry outages are shown as errors, never as "no trials".
- **Plain English:** a glossary of 70+ terms is underlined in every listing, and the original wording is always kept.
- **Shortlist:** saved in this browser (not an account), with a clear control. *Re-check registry status* shows per-site changes and keeps the last successful check if a re-check fails.
- **Print for my doctor:** choose 1–5 studies; prints registry IDs, local site status, honest dates, what to ask about and questions. Search answers are only included if ticked.
- **Previews (fictional, in memory only):** My Trialwise (`#dashboard`, `#profile`, `#updates`, `#preferences`, `#account`), People I support (`#support`) and For researchers (`#research`). Nothing is saved, sent or shared. Production gates are in [docs/PRODUCTION_GATES.md](docs/PRODUCTION_GATES.md).

**Single-file demo:** the whole app (HTML, styles, glossary and script) is `site/index.html`. Images are in `site/img/`; the ANZCTR snapshot is built into `site/data/` at deploy time. No build step. `.github/workflows/pages.yml` deploys `site/` to **GitHub Pages** on every push to `main`.

Run locally: `python3 -m http.server -d site` and then open http://localhost:8000.

Tests: `cd tests/e2e && npm install && npm test` runs acceptance tests T01–T34 in Google Chrome against fictional fixtures, with no live registry calls. See [docs/IMPLEMENTATION_REPORT.md](docs/IMPLEMENTATION_REPORT.md).

Research, competitor audit and design decisions are in [RESEARCH.md](RESEARCH.md).
