# Acceptance tests (agent to execute on original site)
Use deterministic mocked registry fixtures for these tests; do not rely on changing live records. Test current Chrome/Chromium and mobile 390px, keyboard-only, print and accessibility. Report pass/fail and evidence, never claim unexecuted tests passed.

| ID | Scenario | Expected |
|---|---|---|
| T01 | Global RECRUITING; NSW closed; VIC RECRUITING | Default NSW excludes from local recruiting; wider view says VIC recruiting, NSW closed. |
| T02 | Global RECRUITING; NSW ACTIVE_NOT_RECRUITING | No local green badge, no local open count; exact enum. |
| T03 | NSW NOT_YET_RECRUITING | Only opening-soon group when opted in. |
| T04 | Global RECRUITING; NSW site status missing (incl ANZ) | Unknown, not recruiting; ANZ snapshot date displayed. |
| T05 | Global TERMINATED; NSW RECRUITING | Conflict/needs verification, not confirmed open. |
| T06 | Eligibility says metastatic disease excluded | No positive stage check based on keyword. |
| T07 | Basket study with no verified condition match | May include, not confirmed; no eligibility score. |
| T08 | Missing ages; no visits/costs information | Not stated, never any age/free/available. |
| T09 | Two registries same verified secondary ID | One study, two provenances; no duplicate count. |
| T10 | Rapid lung then breast searches; lung responds last | Only breast result renders. |
| T11 | Cached CTGOV / older ANZ snapshot | Accurate source/retrieval dates, not 'checked live' for cached data. |
| T12 | Registry down and no cached data | Error distinct from no results, retry; no hardcoded count. |
| T13 | Guest search, skip medical questions | Results accessible, no account or email gate. |
| T14 | Edit profile from results | Existing answers prefilled; change cancer updates results; cancel preserves previous. |
| T15 | Save multiple trials from results | Count updates, no navigation; duplicates not created. |
| T16 | Remove from shortlist | Immediately disappears; count updates; undo restores. |
| T17 | Saved local site closes, global stays recruiting | Show changed local site and date; don't call it recruiting locally. |
| T18 | Recheck fails or omits ID | Last successful date retained, warning on print; no blanket rechecked claim. |
| T19 | Print selected shortlist | Only selected studies, source links, local statuses, honest dates and questions; no optional medical data unless chosen. |
| T20 | Account prompt declined | Search/save/print available; no auto opt-in. |
| T21 | New demo account | No contact data submitted or persisted; explicit demo label. |
| T22 | Profile question unsure/skip | No block, no inferred biomarker result. |
| T23 | Fresh demo preferences | All unchecked; ordinary email independent of SMS; sponsored health use separate from sponsored email/SMS. |
| T24 | Sponsored email enabled without purpose consent | Not eligible for sponsored communication; clear explanation. |
| T25 | Opt-out, pause or revoke after queue | No dispatch (simulate only); no messages sent by demo. |
| T26 | Same new site event twice | One inbox event; no duplicate alert. |
| T27 | Switch between support cases A and B | No cross-case profile, shortlist or tracking leaks; print active case only. |
| T28 | Sponsor draft missing ethics reference or local site | Cannot become preview-ready; no actual launch/send. |
| T29 | Sponsor dashboard | Aggregates only, small cells suppressed; no export of people; no paid rank changes. |
| T30 | Sponsored invitation | Label sponsor and purpose; decline/dismiss, separate study-specific referral authorisation; no automatic sharing. |
| T31 | Mobile and keyboard | No horizontal overflow at 390px; tab order, focus, readable labels/status, reduced motion, 44px targets. |
| T32 | Untrusted registry text / query parameter | Render escaped, no script injection, safe links; no secrets or real health information in logs. |
| T33 | Existing routes and assets | All old hashes functional, GitHub Pages base path works, glossary and original registry detail retained. |
| T34 | Demo privacy | Reload clears new account/profile/campaign demo state; no new network/analytics/storage calls. |

Suggested fixture IDs use `DEMO-` identifiers, not actual trial IDs. Capture before/after screenshots and source/commit hash, tests with expected/actual, limitations and rollback instructions in PR.
