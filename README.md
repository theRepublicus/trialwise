# Trialwise

Free, independent cancer clinical trial finder for Australian patients, in plain English.

- **3-question start:** cancer type, state or postcode, and optional age and prior treatment. No sign-up. Stage and gene results aren't needed.
- **Live data:** every search calls the [ClinicalTrials.gov API v2](https://clinicaltrials.gov/data-api/api) from the browser. It supports CORS and needs no key or backend.
- **Plain English:** a glossary of 70+ terms is underlined in every listing. Each listing also explains its phase, sponsor type and what's being tested.
- **Freshness flags:** each listing shows its "last updated" age. Over 12 months is flagged red.
- **Shortlist:** saved in localStorage. *Re-check status* re-fetches live and flags changes.
- **Print for my oncologist:** a one-sheet handout with trial IDs, Australian sites, contacts and questions to ask.
- **Contact rule:** see `RESEARCH.md` §4. In-app messaging is coming soon.

Static site: `index.html`, `styles.css`, `app.js`, `glossary.js`. GitHub Pages deploys it with `.github/workflows/pages.yml`.

Run locally: `python3 -m http.server` and then open http://localhost:8000.

Research, competitor audit and design decisions are in [RESEARCH.md](RESEARCH.md).
