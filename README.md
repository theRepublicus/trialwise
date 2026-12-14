# Trialwise

Free, independent cancer clinical trial finder for Australian patients, in plain English.

- **Onboarding quiz (`#start`):** a separate, full-screen flow with one question per screen. It asks cancer type, what the patient has been told, treatment so far, and location. Every question has "I'm not sure". Every call-to-action leads here.
- **Result cards:** a plain-English title, location, study type, "What is this trial about?", "Why this trial appeared" (based on the listing's wording, never a match score), and "What would taking part involve?". The original wording sits behind "View full trial information".
- **ANZCTR:** trials from an official ANZCTR XML export (see `data/raw/README.md`) are merged in and de-duplicated against ClinicalTrials.gov.
- **Live data:** every search calls the [ClinicalTrials.gov API v2](https://clinicaltrials.gov/data-api/api) from the browser. It supports CORS and needs no key or backend.
- **Plain English:** a glossary of 70+ terms is underlined in every listing. Each listing also explains its phase, sponsor type and what's being tested.
- **Freshness flags:** each listing shows its "last updated" age. Over 12 months is flagged red.
- **Shortlist:** saved in localStorage. *Re-check status* re-fetches live and flags changes.
- **Print for my oncologist:** a one-sheet handout with trial IDs, Australian sites, contacts and questions to ask.
- **Contact rule:** see `RESEARCH.md` §4. In-app messaging is coming soon.

**Single-file demo:** the whole app (HTML, styles, glossary and script) is `site/index.html`. Images are in `site/img/`; the ANZCTR snapshot is built into `site/data/` at deploy time. No build step. `.github/workflows/pages.yml` deploys `site/` to **GitHub Pages** on every push to `main`.

Run locally: `python3 -m http.server -d site` and then open http://localhost:8000.

Research, competitor audit and design decisions are in [RESEARCH.md](RESEARCH.md).
