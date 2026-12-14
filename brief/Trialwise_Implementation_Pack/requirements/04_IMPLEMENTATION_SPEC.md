# Functional and UX specification

## Routes and flow
Keep #home, #start, #results, #shortlist, #words, #about. Add #dashboard, #profile, #updates, #preferences, #support, #research. A detail view can be an expandable card or #trial/:id with back navigation. Preserve existing patient routes and links. New preview routes are explicitly labelled and fictional; do not insert demo studies in live results.

| Screen | Content/actions | Empty/error states |
|---|---|---|
| Home | Primary Find my trials; secondary People I support; explain three steps: search, shortlist, discuss; optional sign in; no unverified trial count | No count if unavailable |
| Start | Cancer type, location, optional spread/treatment; edit existing profile; unknown/skip; progress; results directly | Input validation, back, resume safely |
| Results | Profile summary/edit; local recruiting first, other regions and opening soon separate controls; compact cards, sort and pagination; save in place; optional alert CTA | No local trials → widen location / alerts; registry failure distinct from zero |
| Detail | Distinct study identity, purpose, study type/phase, site list with status/date, known vs unknown criteria, original record, logistics if published, contacts if verified | Unknown status/contact explicit; don't invent data |
| Shortlist | Saved items, site-change warnings, selection for appointment, remove/undo, recheck, print/download | Empty → search; failed refresh honest, preserve cached record |
| Account preview | After value: save across devices / updates; no real credentials; guest remains fully functional | Demo confirmation; explain future authentication |
| Dashboard | New studies, saved trials, status changes, upcoming discussion, profile question, pause alerts | No new studies is valid; show last checked |
| Profile | Minimal basics + optional age range, subtype, treatment, biomarkers, travel, appointment; dated answers, unknown/skip, edit | Explain purpose; do not penalise missing info |
| Updates | New study, local site open, saved-site change, separate sponsor-labelled invitations, mark read/dismiss/save | No changes; paused state; last refresh |
| Preferences | Independent email/SMS ordinary alerts, sponsored health-profile use and per-channel consent; frequency, pause, unsubscribe, privacy/deletion | All unchecked initially; no actual dispatch |
| Support | Multiple fictional people, individual details/shortlists, search and tracking, ready-to-discuss print, role labels | No cases; no sharing real records; consent and access controls deferred |
| Research | Campaign form, study ID/site/criteria, approved content reference, internal approval, aggregate funnel, draft/review/preview only | Missing approval/site verification blocks campaign readiness; no actual send |

## Recruitment and relevance engine
- Normalise global status and per-location status separately. Exact enums: RECRUITING, NOT_YET_RECRUITING, ACTIVE_NOT_RECRUITING, ENROLLING_BY_INVITATION, COMPLETED, WITHDRAWN, TERMINATED, SUSPENDED; all other/missing UNKNOWN. Do not infer site status from global status. If global closed or conflicting, display conflict and require verification, never show site as confirmed open. 'Registry reports recruiting' not guaranteed availability.
- Default view shows trials with explicit recruiting site in chosen state AND compatible global status. Optional opening soon and other states; unknown site status separate 'needs verification' group. Trial with local closed site + interstate recruiting never passes local-open filter. A study may have many locations; count studies and sites separately. ANZ snapshot date distinct from live registry check date. Dedup by cross-registry verified IDs, preserve provenance. Unknown location not a local match.
- Use search condition for discovery only. Only claim listed cancer type if supported by structured condition or curated reviewed inclusion; generic basket trials 'may include your cancer'; unknown query has no matching claim. Do not claim stage or prior treatment based on keyword in free text. Distinguish listed, unknown and possible conflict; include evidence/exact source wording on expansion. No numeric match scores. Age/sex not stated = unknown. Recurrence and spread separate concepts; do not imply equivalence. Treatment timing/line requires exact documented evidence. Do not exclude uncertain patients automatically.
- Organic sort: explicit recruiting in preferred area → relevant documented condition → freshness → stable ID. No commercial influence. State is not distance; say preferred state unless actual distance computed. Keep broader studies accessible.
- Search fetch generation token/AbortController; cache key includes source/query, dates and TTL; label cached results; partial source outage visible. Registry record update date ≠ query time ≠ site verification date. Print each source and last successful check. Unknown and failed checks never become 'rechecked'.

## Shortlist and appointment
Save/remove without route change. Show selected trial title, registry ID/link, study type, local sites/status and dates, why appeared, requirements to ask about, contact/source. Select 1–5 trials for concise handout (or paginate additional studies). Questions: eligibility; standard treatment alternatives; risks, burdens and cost/travel; effect on later care; referral; unlisted trials. Never print optional sensitive info without explicit selection. No automatic referral.

## Progressive questions (clinician review required before production)
- Breast: HER2 test reported status, ER/PR, triple-negative if explicitly told; allow exact report wording unknown, avoid treating HER2-low and HER2-negative as mutually exclusive clinical definitions without context.
- Lung: small-cell/non-small-cell, EGFR/ALK/KRAS reported test result; bowel: KRAS/BRAF, mismatch repair/MSI; prostate: hormone sensitivity and prior therapy; melanoma: BRAF and immunotherapy; pancreatic: operability and prior therapy. Other cancers: optional subtype/treatment only. No interpretation of lab values by unvalidated logic.
- One question at a time; explain why, answer/skip/not sure, source self-reported, timestamp, edit/delete.

## Support workspace
Use explicit active person ID and isolated shortlist; never implicitly share with patient account. Statuses To review → Ready to discuss → Discussed → Contacted trial team → Not pursuing (manual, reversible; no inference). Provide counts and filter; selected case print. Real deployment: patient authorisation, delegated access, revocation, role-based boundaries, audit. Demo uses generated aliases and no persistent storage.

## Sponsor workspace
Study campaign states Draft → Review requested → Approved (simulation only) → Paused/Ended; mock approval is not real ethics approval. Show study source, Australian site status and verification date, audience rules, copy and ethics reference, review checklist, sponsor label, aggregate funnel. No real send control; simulated preview only. No payment for organic ranking, individual patient list, downloadable contact data or tiny cohort counts. Patient invitation offers View study, Save, Not interested, manage preferences; separate explicit authorisation for any referral.
