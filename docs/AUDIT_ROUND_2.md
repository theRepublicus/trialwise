# Trialwise: second-round post-implementation audit

**14 December 2026 · branch `feature/audit-round-2` · draft PR, not merged or deployed**

Audited against both briefing packs:
- the functional implementation pack in `brief/Trialwise_Implementation_Pack/` (audit A01–A15, backlog P0–P3, tests T01–T34);
- the Trialwise Together V2 homepage brief (approved hero, signature statement, patient and carer entry points).

The approved V2 homepage direction is kept: the hero ("Explore clinical trials together."), the signature statement ("Clinical trials shouldn't be a conversation we leave until last."), the six question cards, benefits beside their burdens, the fictional example listing, the carer section, the sources and the closing call to action.

Baseline: `main` at `b480042`. That includes the V2 homepage (PR #3) and a later commit with the nav menu, demo patient/carer accounts and the full-screen hero. **Baseline tests: 34 / 34 passed.**

## Summary of results

| # | Requested change | Finding on `main` | Change | Tests |
|---|---|---|---|---|
| 1 | Carer CTA → real search in carer language | "I'm helping someone I love" opened `#support`, the fictional workspace. The quiz only had patient wording ("What type of cancer do **you** have?"). | Carer buttons on the home page now open `#start?who=carer`. A "For me / For someone I support" switch in the quiz changes the wording of every question and option; answers and search logic are identical. `who` is validated like other answers and is kept when answers are edited. The results heading, eligibility note, shortlist questions and printout use carer wording ("Do they meet…", "Clinical trials we'd like to discuss"). The workspace preview stays reachable as a secondary "Preview" link, and now links into the real search for the active person. | T35, T43, T45 |
| 2 | Plain-English titles and summaries, keeping original titles | Cards showed only the registry's brief title. The baseline's earlier "plain title" had been removed (audit A05) because it was inferred from the patient's profile. | A new plain-English title is built only from the study's own structured registry fields: study type, purpose, interventions (placebo excluded) and listed conditions. For example, "Studying DEMO-mab for people with HER2-positive breast cancer". It never uses efficacy words or the visitor's profile. For ANZCTR records it uses the registry's own public title. Every card keeps the **registry title** (or ANZCTR **scientific title**) underneath, and the details show both the registry title and the official (scientific) title. The summary has a plain line built from phase, randomisation and placebo, followed by the first sentence of the registry summary, labelled "From the registry". | T08 (updated), T32 (updated), T36, T45 |
| 3 | ANZCTR import coverage; unknown status visible and differentiated | **(a)** `data/raw/` has no export, so the **live site has no ANZCTR copy at all**: ANZCTR-only studies are absent in production. **(b)** The import turned "Active, not recruiting" into an unrecognised value, and mapped "Withdrawn" and "Stopped early" to Completed. **(c)** It kept the "p" suffix on IDs (`ACTRN…p`), so cross-registry de-duplication against ClinicalTrials.gov secondary IDs failed. **(d)** It discarded the scientific title. **(e)** It reported nothing about what it dropped. **(f)** The front end only matched ANZCTR records by search words, so "Bowel cancer" didn't match a colorectal search. **(g)** Unknown-status studies were hidden behind an unticked option. | **Import:** exact status-wording map (unrecognised wording becomes UNKNOWN, never a guess); IDs normalised; scientific title kept; UNKNOWN status kept so it can be shown as "needs checking"; a coverage report (parsed, kept, dropped by reason, by status, sites without a state) printed and stored in the JSON; `--out` option. **Front end:** IDs normalised on load and in de-duplication; matching also uses the structured-condition pattern. Sites listed without a state are classified as "needs checking: site location not stated", not "not recruiting". The **"Recruitment status not confirmed" section is shown by default**, as its own dashed, amber-tinted section with a "?" marker and an explanation, separate from confirmed local results. The live search also fetches ClinicalTrials.gov studies whose overall status is UNKNOWN; these go to the same section and are never shown as open. | `tests/python` (5), T04 (updated), T37, T38 |
| 4 | Contradictory recruitment labels | **(a)** The section heading said "**Not recruiting** in NSW" while its cards said "No confirmed recruiting site in NSW". **(b)** Conflict cards said "**Recruiting at** 1 site in NSW" under a "Needs checking" badge. **(c)** ANZCTR contacts said "contact listed for a **recruiting site**" when the site status was unknown. **(d)** "Enrolling by invitation" studies with unknown sites went to "needs checking" as if they might be open. **(e)** Fictional previews used a bare "Recruiting" badge, more certain than live results. | Headings, legend and filter labels now say "No confirmed recruiting site". Non-local wording uses "listed as recruiting". ANZCTR contact wording says status isn't stated. Invitation-only and closed studies are never "open". An overall status of UNKNOWN gets its own explanation. Preview badges use the live wording ("Listed as recruiting", "Site status not stated"). A test runs the **full matrix**: 9 overall statuses × 9 local statuses × 10 statuses at another site × site with or without a state = 1,620 combinations, checked against 9 consistency rules. | T38, T43 |
| 5 | Incomplete-search and outage messages | The empty state said "No recruiting sites found in your preferred area right now" even when ClinicalTrials.gov was down, the ANZCTR copy was missing, the 2,000-record cap was hit, or unknown-status studies existed. | The empty state says exactly what was checked: "No study in these results confirms a recruiting site in NSW" or "We couldn't check which studies are recruiting in NSW", and always "This is not a finding that there are no trials". It lists each gap: ClinicalTrials.gov unreachable, page cap reached, ANZCTR not included (with a direct ANZCTR search link), filters hiding results. It counts the unknown-status studies shown below. The status line starts with "ClinicalTrials.gov couldn't be checked" during an outage. A filter-only empty state is separate ("No studies match your filters… isn't a finding that there are no trials"). | T12, T39 |
| 6 | Shortlist re-check concurrency | `recheck()` read `shortlist[id]` after an `await`. A study removed during the check caused a TypeError. Clearing during a check could recreate entries, double clicks ran overlapping checks, and another tab's changes were overwritten. Searches used whatever profile was current when the response arrived. | One re-check at a time (button disabled and `aria-busy`). Each check remembers which saved entries it covers (ID + saved time) and leaves alone anything removed, re-saved or cleared meanwhile, saying so in the status line. Clearing cancels a running check. Changes from other tabs (`storage` event) are merged rather than overwritten; a profile change from another tab starts a fresh search. Searches keep the answers they were started with and drop responses if the answers changed. | T10, T40 |
| 7 | Sorting and filtering | Fixed organic order only (round 1 gap 1). | "Sort and filter" panel (open on desktop, folded on phones). **Sort within each section:** suggested, most recently updated, most recruiting sites in my area, later or earlier phase. **Filters:** study type, phase, keyword search within results, hide listings not updated in 12 months. Plus "Clear sort and filters". Section order never changes (confirmed local recruiting first), and counts show how many studies the filters hide. No commercial input. The About page explains the ordering. | T41 |
| 8 | Remove legacy photo tiles and redundant home sections | The home page still had the three diagnosis-based photo tiles ("I've just been diagnosed", etc.), a nine-card cancer-type rail (duplicating quiz step 1), a photo section and an "Explore My Trialwise" teaser. | All four removed (HTML and rail script). The four verified independence claims moved into the "Evidence, not promises" sources section as a short list. The V2 sequence and design are unchanged. `img/people-1..4.jpg` are no longer used on the home page but are kept to preserve asset paths. | T42 |
| 9 | Preview route consistency | Different labels for the same thing: "Demo" vs "Preview" tags, "Welcome back (demo carer)" vs "People I support", "My carer workspace" in the nav. The preview cancer list had 8 types against the live quiz's 18. Preview badges were more certain than live ones. The footer and About page didn't list the Account preview. No link from the carer workspace into the real search. | One "Preview" tag everywhere. Page headings now match the nav. The preview cancer list comes from the live list. Status wording matches the live results. The footer and About page list all four previews. "Search real registry listings for Person A" opens the real carer search, pre-filled with that person's fictional cancer type and state only. All previews remain fictional, in memory only, and send nothing. | T21–T30 (unchanged, pass), T43 |
| 10 | Rerun tests, add regression tests, test before deploy | T01–T34 only, run by hand. No CI (round 1 gap 8). | **T01–T34: 34 / 34 pass** on this branch (3 updated for intended behaviour changes: T04, T08, T32). **New regression tests T35–T45: 11 / 11 pass.** **Python import tests: 5 / 5 pass.** New workflow `.github/workflows/test.yml` runs everything on every pull request and branch push. `pages.yml` now calls it as a required `test` job, so **deployment cannot run unless tests pass**. | all |
| 11 | Desktop, mobile, navigation, accessibility, printing, failure states | Only checks by eye; no automated accessibility scan. | axe-core (WCAG 2.0/2.1/2.2 A and AA) on 12 routes at 1280px and 390px. It found **2 real issues, now fixed:** (1) the home "Scroll to learn more" button's accessible name didn't match its visible text (WCAG 2.5.3); (2) the role text on the active person in People I support was below 4.5:1 contrast. Printing (carer and patient wording, print CSS hides the site), 390px overflow on every route, keyboard (T31), and partial and full outages (T12, T39) are covered. Screenshots are in `docs/screenshots/round2/`. | T31, T44, T45 |

## Test report

Run on 14 Dec 2026, Chrome (playwright-core 1.66), Node 26, macOS. Fixtures only: every registry call is answered from fictional `DEMO-` data, and any other request is blocked and fails the test.

| Suite | Result |
|---|---|
| `tests/e2e/acceptance.test.mjs` T01–T34 | 34 / 34 pass |
| `tests/e2e/regression.test.mjs` T35–T45 | 11 / 11 pass |
| `tests/python/test_anzctr_import.py` | 5 / 5 pass |

Run locally: `python3 -m unittest discover -s tests/python` and `cd tests/e2e && npm ci && npm test`.

The three updated acceptance tests now assert the new behaviour this audit asked for, and none was weakened:
- **T04:** unknown-status studies are now visible by default, so it checks they are **only** in the separate section and never among local results.
- **T08:** the headline is now the plain title, so the uniqueness check moved to the registry title, plus a check that the plain title is built from the record.
- **T32:** the escaping check covers both the plain title and the registry title.

**Not covered by automated tests (not claimed):**
- browsers other than Chrome
- screen readers and manual keyboard walkthroughs beyond T31
- a real print dialog
- a real ANZCTR export (only synthetic XML)
- live ClinicalTrials.gov responses
- testing with patients and carers

## Remaining gaps (in priority order)

1. **No ANZCTR data in production.** `data/raw/` has no export, so the live site shows ClinicalTrials.gov only, plus an ANZCTR search link. A maintainer must download the export by hand (ANZCTR has no API and blocks automated access) and commit it; see `data/raw/README.md`. The import has only been tested on synthetic XML in the documented schema. Check the first real export's coverage report before relying on it.
2. **Clinical and copy review.** The following need review by a clinical adviser before release:
   - the plain-English titles template
   - the new carer wording
   - the "needs checking" explanations
   - the V2 homepage medical copy
   - the condition patterns (`COND_RE`)
3. **Plain titles are templates, not editorial summaries.** They use the registry's intervention and condition names, which can still be technical (drug codes, long condition names). Human-written or reviewed lay summaries would need an editorial process and are not included. No machine-generated summaries are used.
4. **Carer consent.** The carer search stores the supported person's cancer details in the carer's own browser, like any search. The quiz tells carers to share only what the person is comfortable with, but there is no recorded consent. Real delegated access (permission, revocation, audit) remains a production gate (`docs/PRODUCTION_GATES.md`).
5. **More stale listings.** Including ClinicalTrials.gov studies with an UNKNOWN overall status improves coverage but adds older listings to the "not confirmed" section. They're labelled and can be hidden with the 12-month filter. Product should decide whether to keep them.
6. **Making tests a required check.** The deploy is blocked by failing tests, but making the "Tests" check required on pull requests needs a branch protection rule, which the repository owner must set in GitHub settings.
7. **Location is state-level only.** Not distance. The "Most recruiting sites in my area" sort counts sites in the chosen state.
8. **ANZCTR studies can't be re-checked live.** They show the date of our copy, and their contacts are hidden after 2 months.
9. **Images.** The home illustration is still a placeholder pending licensed or consented imagery. The quiz step 1 photo cards (added in an earlier commit by another contributor) have licences recorded in `site/img/README.md`. That should be confirmed separately.
10. **Production features stay mock-only.** These remain gated:
    - real accounts
    - storing health data on a server
    - messaging and notifications
    - sponsored recruitment

    Nothing in this branch collects real patient data, sends messages or contacts sponsors.

## Backlog status against the implementation pack

| Backlog item | Status after round 2 |
|---|---|
| P0 site status and local filtering | Done; strengthened (unknown location, overall status UNKNOWN, invitation-only), 1,620-case matrix test |
| P0 evidence, titles, missing data | Done; plain titles restored from registry fields only (A05 respected) |
| P0 provenance, dedup, caching, race | Done; ACTRN "p" de-duplication fixed; search keeps its own answers |
| P0 saved status changes and recheck failures | Done; now safe under concurrent changes |
| P1 home CTA, guest search, edit profile | Done; carer entry is a real search |
| P1 compact results and details | Done; sort and filter added |
| P1 shortlist save/remove/undo | Done |
| P1 appointment report | Done; carer wording |
| P2 demo account, dashboard, profile, updates, preferences, support, sponsor | Done as previews; consistency pass |
| P2 privacy and funding disclosures | Done; About updated for previews and ordering |
| P2 regression, accessibility, security | Done; axe scan, regression tests, CI |
| P3 production architecture and sign-off | Documentation only (`docs/PRODUCTION_GATES.md`); not activated |

## Changed files

- `site/index.html`: all product changes.
- `scripts/anzctr_import.py`: status map, ID normalisation, scientific title, coverage report, `--out`.
- `tests/python/test_anzctr_import.py`: new import unit tests.
- `tests/e2e/regression.test.mjs`: new T35–T45.
- `tests/e2e/acceptance.test.mjs`: T04, T08 and T32 updated as described.
- `tests/e2e/harness.mjs`, `tests/e2e/fixtures.mjs`: new options (`extra`, `idsDelay`, `endless`) and one ANZCTR fixture.
- `tests/e2e/screenshots-round2.mjs`, `docs/screenshots/round2/`: screenshots.
- `tests/e2e/package.json` and lock file: `axe-core` dev dependency.
- `.github/workflows/test.yml` (new) and `.github/workflows/pages.yml` (deploy now needs tests).
- `README.md`, `docs/IMPLEMENTATION_REPORT.md`, `data/raw/README.md`, `site/img/README.md`: docs.

## Rollback

Nothing is deployed by this PR. If it is merged later and needs undoing:
1. Run `git revert -m 1 <merge commit>` on `main` and push.
2. The Pages workflow redeploys the previous site.

Saved shortlists and answers stay compatible both ways:
- the new `who` field is ignored by older code;
- no stored keys were renamed.
