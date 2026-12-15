# Matching simulation: 10 synthetic patients against the framework (15 Dec 2026)

**Run:** `cd tests/e2e && node simulate.mjs`. Every patient, study and site is fictional.
**Method:** Each synthetic patient goes through the real question flow and live-search code. The search runs against a fictional ClinicalTrials.gov registry of 22 studies, where the right answer for each study is known. Each result card is then checked against the acceptance rules in the matching framework (draft v1.0, §6 and §11).

## Patients

| # | Patient | Studies shown | Groups shown |
|---|---|---|---|
| 1 | Breast · NSW · spread · HER2 unknown | 6 | Recruiting in NSW (3), Recruitment or details need checking (3) |
| 2 | Breast · VIC · new diagnosis | 1 | Recruiting in VIC (1) |
| 3 | Breast · WA · no local sites | 0, with 3 offered under "other states" | none (opt-in) |
| 4 | Lung · NSW · type not known | 5 | Recruiting in NSW (3), needs checking (2) |
| 5 | Lung · QLD · spread | 1 | Recruiting in QLD (1) |
| 6 | Ovarian · VIC · came back | 2 | Recruiting in VIC (2) |
| 7 | Bowel · QLD · spread | 3 | Recruiting in QLD (2), needs checking (1) |
| 8 | Bowel · NSW · optional answers skipped | 4 | Recruiting in NSW (2), needs checking (2) |
| 9 | Breast · anywhere in Australia | 6 | Recruiting in Australia (3), needs checking (3) |
| 10 | Breast · NSW · registry down | 2 (ANZCTR copy only) | needs checking (2) |

## Rules checked on every card

No match percentage or eligibility verdict · studies not hidden · one card per study · at most 3 reasons · no tick next to uncertain text · "recruiting near you" only with a recruiting local site · a recruiting local site is always surfaced · upcoming studies kept separate · spread sites aren't primary cancers · small cell and non-small cell lung cancer aren't assumed · the right cancer module · group 1 only for a relevant population · registry failure shows an error, never "no trials".

## Findings: 3 real issues, all fixed

| # | Rule broken (framework ref) | What the simulation saw | Fix |
|---|---|---|---|
| 1 | A breast primary with lung spread is still breast cancer (§3, §11) | Lung patient: a breast study listing "Lung Metastases" got ✓ "Lists Lung Metastases as a condition" | Phrases naming a spread site ("lung metastases", "metastatic to the liver") no longer count as a primary cancer |
| 2 | Don't assume SCLC or NSCLC from a broad "lung cancer" answer (§4, §11) | Lung patient with unknown type: ✓ "Lists Small Cell Lung Cancer" | Shows ? "Lists Small Cell Lung Cancer. Which type of lung cancer you have needs checking." |
| 3 | "Recruiting near you" needs a relevant population (§6E) | That breast study sat in "Recruiting in NSW" for the lung patient | Moved to group 2, renamed "Recruitment or details need checking", with the label "your cancer type isn't listed" |

Also fixed: 3 false alarms in the simulation's own checker. It misread "This is not a finding that there are no trials", missed the opt-in "Show 3 studies recruiting in other states", and had two rules that contradicted each other. None was a site problem.

## Not covered by this simulation

- **Test results, treatment dates, cohorts, AND/OR logic and conflicts between sources.** The live search doesn't collect these yet. The framework pages are marked as a draft for this reason.
- **The dashboard's My details questions.** They are checked separately, by hand. They give ✓ Fits, ? Uncertain or ! May not fit.
- **Real registry data.** Results here only cover the fictional fixtures. A clinician-reviewed benchmark (§11) is still needed before a pilot.

## Regression cover

T56 in `tests/e2e/regression.test.mjs` locks in fixes 1–3. Full suite: 47/47 pass.
