# My Trialwise: using the dashboard concept

Source: `docs/concepts/my-trialwise-dashboard.html`. The owner supplied it on 14 Dec 2026. It is a fictional, in-memory prototype with 6 pages, about 28 KB.

## What the concept adds, compared with the live site

| Concept feature | Live today | Verdict |
|---|---|---|
| **Per-study progress stage**: To review → Ready to discuss → Discussed with care team → Contacted study team → Screening underway → Not pursuing | Shortlist only has "include in printout" (max 5) | **Adopt.** This is the highest-value idea. It turns the shortlist into a pipeline. "Ready to discuss" drives the appointment printout, replacing manual ticking. These are the patient's own notes, not clinical status (the concept says so, and we keep that wording). |
| **Sidebar app shell**: Overview / Discover / My trials / For you / Settings, with a 5-tab bar on mobile | Single-column `#my` page, plus a 4-tab mobile bar | **Adopt.** It gives signed-in users a home that is clearly separate from the public search. It is the lifecycle's step 06, "ongoing discovery". |
| **Discover feed** ("meaningful changes, not repeated notifications"): new study listed, new local site recruiting | "New since last visit" count only | **Adopt, with real data.** Two event types we can already compute honestly: new local studies, from the `seen` IDs, and site status changes, from shortlist re-check `diffSites`. No fictional events on the real account. |
| **Appointment page**: studies marked ready + questions to ask | Shortlist print with questions | **Merge.** Keep the existing print sheet (tests T18, T19, T45) and filter by the "Ready to discuss" stage. |
| **"Has anything changed?" chips**: treatment / test results / location / no changes | Treatment / test results / no changes | **Adopt.** Add "My location". Each chip deep-links to the matching quiz step. |
| **Optional subtype question** (HER2, MSI-high, small cell, etc.) | Exists only in the preview `#profile` (fictional) | **Adopt later**, as lifecycle step 05. It must stay optional, with "Not sure" and "Prefer not to answer", and must not narrow search results until it maps to registry criteria. |
| **For you resources carousel** | Resources section being built (separate branch) | **Adopt.** Point it at our own Resources pages for the user's cancer type, with external sources linked from there. |
| **Settings: email / SMS / frequency / pause / separate sponsored opt-in** | Alerts on/off; preview `#preferences` covers channels and sponsor rules (tests T23–T25) | **Adopt in part.** Email alerts, frequency and pause now. SMS later: no SMS provider, and a phone number is extra personal data. The sponsored opt-in stays in preview until there is a consent, ethics and legal review. |
| Header "Updates" bell with count | — | **Adopt.** Same count as the Discover feed. |

## Conflicts to resolve
- **Two dashboards.** The preview module (`#dashboard`, `#profile`, `#updates`, `#preferences`) overlaps this concept. Plan: build the concept as the real, signed-in My Trialwise. Keep the preview pages only for the sponsor, consent and dispatch rules they test (T22–T30). Remove the patient-facing duplicates from navigation.
- **Visual system.** The concept uses Arial and Georgia, with navy `#142454` and sage `#427568`. The live site uses its own font stack, with `--tw-navy` and sage. Use the live tokens, and keep the concept's layout and components.
- **Fictional data.** The concept's studies and events are fictional. The real dashboard must only show registry-derived data, with the same trust labels as result cards.

## Build order
1. Progress stage on shortlist entries, stored with the entry. Migrate old entries to "To review". The printout defaults to "Ready to discuss".
2. Sidebar shell for `#my` with sub-pages `#my/discover`, `#my/trials`, `#my/for-you`, `#my/settings`, and the mobile 5-tab bar.
3. Discover feed from real "new" and "changed" events, a bell count, and "Mark all as read".
4. Settings: alerts on/off, frequency, pause. Delete my details.
5. For you: links into Resources once that branch is merged.
6. Optional subtype question (later; needs criteria mapping).
