# Trialwise | Implementation handover
**14 December 2026 · Australian oncology trial discovery**

Target: https://therepublicus.github.io/trialwise/#home
Repository: https://github.com/theRepublicus/trialwise — retain original site, not trialwise-v2.
Baseline inspected: main commit `2a32d99f4b7fb2d8cba7e6512e85c30e5101906f`; the site is now a single-file demo at `site/index.html`. Recheck HEAD before editing; do not assume app.js/styles.css still exist.

## How to use this folder
1. Put this entire folder in the original repository (e.g. `brief/Trialwise_Implementation_Pack/`).
2. Start the coding agent with `01_AGENT_INSTRUCTIONS.md` as its initial prompt; tell it to read all files in the folder.
3. Open `mockups/index.html` in a browser; the scenario controls and navigation are interactive, but all examples are fictional and in-memory.
4. Work in the order specified in the backlog, on a feature branch; require tests and a reviewable PR before publishing. Do not merge automatically.

## Scope decision
Implement the complete **front-end experience** first, including sponsor and support workspaces, using synthetic data for new account/notification/campaign flows. The prior explicit instruction was mockup-only/no backend. Preserve the original live public registry discovery where it exists, correcting its logic; do not mix fictional studies with live registry results. Real authentication, storage of health data, actual messaging and sponsor recruitment are separately gated production work, not activated by this handover.

## Folder guide
- `01_AGENT_INSTRUCTIONS.md`: executable coding-agent brief.
- `analysis/02_CURRENT_SITE_AUDIT.md`: verified code issues and consequences.
- `analysis/03_PRODUCT_COMMERCIAL_STRATEGY.md`: lifecycle, business model, measurement.
- `requirements/04_IMPLEMENTATION_SPEC.md`: screens, workflows, matching, user stories.
- `requirements/05_DATA_CONSENT_SAFETY.md`: data contracts, opt-in logic and production gates.
- `requirements/06_BACKLOG.csv`: ordered tasks and acceptance criteria.
- `requirements/07_COPY_AND_DESIGN.md`: design tokens, wording and example communications.
- `tests/08_ACCEPTANCE_TESTS.md`: regression, fixture and safety test cases.
- `analysis/09_SOURCES.md`: source links and limitations.
- `mockups/`: interactive reference and screenshots (not replacement production code).

Success = informed trial discussions with oncologists, not merely collecting leads. The source site is not changed by this pack.

## Suggested agent invocation
From the existing repo root, after copying the extracted folder:

```bash
# Inspect current branch and working tree first; preserve unrelated work.
git status --short
git log -1 --oneline
# Example for Claude Code (interactive):
claude "Read Trialwise_Implementation_Pack/00_START_HERE.md and all files in that folder. Follow 01_AGENT_INSTRUCTIONS.md, implement the ordered backlog on a feature branch, and report tests. Do not deploy or merge."
# Or paste the same prompt into your coding agent of choice.
```

`tests/09_MOCKUP_VALIDATION.txt` documents what was actually tested in the mockup; the acceptance matrix is for the original-site implementation.
