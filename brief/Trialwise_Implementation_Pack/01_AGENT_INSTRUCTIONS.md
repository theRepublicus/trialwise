# Coding agent instructions — implement Trialwise improvements

You are working on `theRepublicus/trialwise`, the original public site. Do not create a new product/repo or replace the homepage with an unrelated theme. First read the entire handover folder, inspect current HEAD and architecture, then make a reviewable feature branch. Current baseline is a single `site/index.html`; preserve asset paths, GitHub Pages deployment and legacy hash routes. Keep existing patient-oriented navy/blue/white design system; use mockups as UI reference, not a literal replacement.

## Deliverables and sequence
1. Record HEAD and current routing, data loading, privacy claims and regression tests. Identify any changes since baseline and reconcile this brief with them.
2. P0: fix local site recruitment/status, ungrounded match reasons, data freshness, unsafe assumptions, race/caching, shortlist consistency, editing profile and print failures. Write deterministic fixture tests before touching matching logic.
3. P1: simplify result cards and primary CTA, remove account gate, add appointment-ready shortlist, full trial detail and empty/error states. Preserve existing source links and real registry integration; no invented trial claims.
4. P2: add `#dashboard`, `#profile`, `#updates`, `#preferences`, `#support` and `#research` as distinct flows; add preview account conversion after results/shortlist/no-results. Use state isolated from live patient search. Include fictional demo data, progressive cancer questions, channels/consent, simulated events, carer/clinician tracking and sponsor campaign review. All new account/communication/campaign actions must say demo, never transmit or permanently store health/contact data, never actually send messages or referrals.
5. P3: add production architecture notes and explicit go-live gates only. Do not add real auth, database, analytics pixels, messaging vendors or credentials unless separately approved. Do not turn on third-party targeting. Real sponsor recruitment must remain disabled.
6. Run all acceptance tests, report coverage, browser/mobile/accessibility issues and unresolved gaps. Provide before/after screenshots, changed-file summary, rollback instructions and a draft PR. Do not deploy or merge without review.

## Non-negotiable rules
- Search results are possible options, not a recommendation or eligibility decision. Do not display match percentages or rank based on sponsor payment.
- Treat site status independently from global status. Unknown is unknown; use exact enum comparisons. Do not turn missing or excluded criteria into positive claims. Keep original registry wording and dates accessible.
- Preserve independent organic search; sponsored communications are clearly labelled and separately opted in. No sale of patient lists or identifiable data; no third-party ad retargeting or tracking pixels on health journeys.
- No real patient data in mockups, logs, fixtures, URLs, screenshots, commits or analytics. No automatic communications. Do not present browser localStorage as authentication or secure medical storage; warn about existing shared-device risks and offer clear/delete controls.
- Mockups do not establish regulatory compliance. Production requires privacy, security, clinical, ethics and legal approval (see 05).

## Definition of done
Each item in backlog has a test or documented reason it is not complete. Existing search, glossary, trial details and shortlists remain available. New journeys have working mock interactions at desktop and mobile widths. No real messages sent, no data leaked, no false recruitment claims. Provide a draft PR, test report and implementation decisions. If the scope exceeds one PR, split into ordered small PRs, never silently omit a requirement.
