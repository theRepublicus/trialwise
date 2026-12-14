# Implementation report: trust fixes, shortlist and preview workspaces

Brief: `brief/Trialwise_Implementation_Pack/` (handover dated 14 Dec 2026). Baseline: `main` at `2a32d99`, the same commit the audit used, so there was nothing to reconcile. The site is still a single file, `site/index.html`, with no build step, the same asset paths, the same GitHub Pages workflow and the same hash routes.

## Backlog status

| Pri | Task | Tests | Status |
|---|---|---|---|
| P0 | Site status normalisation and local filtering (A02, A03) | T01–T05 | Done. Exact enums; site status never inferred from overall status; unknown stays unknown; conflicts go to "needs checking". |
| P0 | Evidence-based relevance, titles, missing data (A04, A05, A07) | T06–T08 | Done. Conditions only "listed" from structured registry conditions. Stage, recurrence and treatment are never claimed; criteria wording is quoted with its inclusion/exclusion section. Registry titles are used, and study type and purpose come from registry fields. |
| P0 | Provenance, dedup, caching, fetch race (A10, A12) | T09–T12 | Done. Merged records keep both provenances. Generation token plus AbortController. 15-minute cache labelled as a saved copy. Partial and total outage states. Pagination cap warning. Hardcoded "861" removed. |
| P0 | Saved site changes and recheck failures (A09) | T17–T18 | Done. Per-site diff with dates; failed or missing checks keep the last successful date; print warns. |
| P1 | Home CTA, guest search, edit profile (A01, A11) | T13–T14, T20 | Done. "Find my trials" is primary and there is no account step. Edit pre-fills answers; cancel keeps the previous ones; URL parameters are validated. |
| P1 | Compact results and expanded details (A06, A07) | T01–T08, T31 | Done. Static card with status, title, type, where, purpose, why, save and details. The rotating photo panel is removed; photos are opt-in in details. |
| P1 | Shortlist save/remove and undo (A08) | T15–T16 | Done. Saving stays in place with a toast; removal is immediate with Undo. |
| P1 | Appointment report (A09) | T19 | Done. Select 1–5; prints sources, local site status, honest dates, evidence, questions. Search answers only print if ticked. |
| P2 | Demo account and dashboard (A13, A15) | T20–T22, T34 | Done (preview). |
| P2 | Progressive cancer-specific profile | T22, T34 | Done (preview). Needs clinical review before production. |
| P2 | Update inbox and consent preferences | T23–T26, T34 | Done (preview). Send-time rule check is simulated; 0 messages sent. |
| P2 | Carer and clinician support workspace | T27, T31, T34 | Done (preview). |
| P2 | Sponsor campaign preview and patient invitation (A14, A15) | T28–T30, T34 | Done (preview). |
| P2 | Privacy/about and funding disclosures (A14) | T29–T30 | Done. About page rewritten. |
| P2 | Regression, accessibility and security checks | T31–T34 | Done (automated). Manual gaps are listed below. |
| P3 | Production architecture and governance | `docs/PRODUCTION_GATES.md` | Documentation only. |

## Test report

Run: `cd tests/e2e && npm install && npm test`. The tests use Google Chrome through `playwright-core` and deterministic `DEMO-` fixtures (`tests/e2e/fixtures.mjs`). Registry calls are answered from fixtures; any other request is blocked and fails the test. The site is served under `/trialwise/` to mirror the GitHub Pages base path.

- **After (this branch): 34 / 34 pass** (T01–T34), at 1280px desktop and 390px mobile.
- **Before (`main` at `2a32d99`): 0 / 34.** Most of these fail at the "Create an account" step that the baseline inserts before results (finding A01), or because the feature didn't exist, so 0/34 isn't 34 separate defects. The direct evidence for the P0 findings is `docs/screenshots/before/baseline_fixture_output.txt`. On the same fixtures, the baseline showed studies with a **closed** NSW site (T01), a NSW site that is **active, not recruiting** (T02) and a NSW site with **no stated status** (T04) as "Recruiting · Within your preferred location". The basket study got a green tick (T07), every title was a generic template, and it made 4 automatic Wikipedia requests.

What the automated tests do **not** cover (not claimed as passing):
- A real print dialog. Tests check the generated print sheet; `05_print_sheet.png` uses print-media emulation.
- Safari, Firefox and real iOS/Android devices. Only Chrome (desktop and a 390px viewport) was tested.
- Screen readers (VoiceOver/NVDA) and an automated axe/WCAG audit. Neither tool was available. Keyboard, focus, 44px targets, reduced motion and overflow are tested.
- Live registry behaviour. Only one anonymous call was made, to confirm the new `StudyType` and `DesignPrimaryPurpose` field names are valid.
- Clinical validation of any wording.

## Implementation decisions

- **Single file kept.** All changes are in `site/index.html`. Pure functions are exposed read-only as `window.TrialwiseCore` and `window.TrialwiseDemo._rules` for tests.
- **Grouping:** Recruiting in [state] is shown by default. Opt-in groups are not yet recruiting, needs checking (unknown or conflicting), recruiting in other states, and not recruiting. Each has a count. Studies and sites are counted separately.
- **Organic order:** local group, then documented condition (listed, possible, unknown), then record freshness, then stable ID. Nothing commercial is an input.
- **ANZCTR:** the export has no site-level status, so ANZCTR-only studies always land in "needs checking", with the snapshot date. This is honest but reduces their visibility (see outstanding issues).
- **Hospital photos:** the auto-rotating panel and automatic Wikipedia lookups are removed. A per-study "Show hospital photos from Wikipedia" button keeps the feature as an opt-in.
- **Browser storage:** the live search answers and shortlist still persist in `localStorage` (existing behaviour), now labelled accurately with a clear control that doesn't need an account. The old pseudo-account key `tw.account` is deleted on load. Preview state is never persisted (T34).
- **Previews are isolated** from live search: fictional `DEMO-0x` studies only, never mixed into results. The research workspace is linked from the footer, not the patient navigation.
- **PR #1 (`feature/people-i-support`)** targets the removed `app.js` architecture. It was not merged; its ideas (independent cases, stages, print) were reimplemented in the preview.
- **One PR, not several.** P0–P2 all touch the same single file, so splitting would mean stacked PRs over the same lines. The PR is ordered by commit instead (brief → site → tests → docs). The backlog table above maps every item to its tests.

## Outstanding issues and gaps

> **Update (audit round 2, 14 Dec 2026):** items 1 (sort), 3 (ANZCTR "needs checking" hidden by default), 6 (mobile navigation, fixed by the menu button) and 8 (no CI) are resolved. See [AUDIT_ROUND_2.md](AUDIT_ROUND_2.md) for the current findings, tests and remaining gaps.

1. **Sort control:** the spec lists "sort and pagination". Pagination ("Show 20 more") is implemented; a user-selectable sort is not. Results use the organic order only.
2. **Separate detail route:** there is no `#trial/:id` route; details expand in place (the spec allows either). Shortlist links point to the registry record.
3. **ANZCTR-only studies are hidden by default** because they lack site status. Options: improve `scripts/anzctr_import.py`, or show them in a visible "needs checking" section by default. This is a product decision.
4. **Condition matching** (`COND_RE`) is a heuristic over structured registry conditions (for example, melanoma matches "skin"). It needs clinical review.
5. **Progressive questions, evidence wording and glossary** need clinical review before production.
6. **Mobile navigation** is a horizontally scrolling row; "People I support" can be partly off-screen at 390px until the row is scrolled. Consider a menu button.
7. **Large searches:** "I'm not sure" queries can exceed the 2,000-record cap; a warning is shown.
8. **No CI job** runs the tests yet. Adding a GitHub Actions workflow is a small follow-up, but it is not included because it changes CI.
9. **Production capabilities** (auth, storage, messaging, sponsor recruitment) are gated: see `docs/PRODUCTION_GATES.md`.

## Changed files

- `site/index.html`: all product changes.
- `tests/e2e/`: harness, fixtures, acceptance tests, screenshot script (`node_modules` ignored).
- `docs/`: this report, `PRODUCTION_GATES.md`, before/after screenshots.
- `brief/Trialwise_Implementation_Pack/`: the handover pack, unchanged, for traceability.
- `README.md`: updated feature list and test instructions.

## Rollback

The site is deployed from `main` by `.github/workflows/pages.yml`. To roll back after merging, revert the merge commit (`git revert -m 1 <merge-sha>`) and push; Pages redeploys the previous `site/index.html`. Browser data is compatible both ways:
- New shortlist entries keep the legacy `savedStatus` field, so the previous version reads them without false "changed" badges.
- The previous version ignores the extra fields.
- The only irreversible effect is removal of the old `tw.account` key, which held an optional first name.
