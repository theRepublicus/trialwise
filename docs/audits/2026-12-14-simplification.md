# Simplification audit: 14 Dec 2026 (scheduled, 16:43 UTC)

Method: the deployed code (commit fd50ffe) run in headless Chromium against the e2e test fixtures (fictional studies), at 1280 px and 390 px. Counts are visible words and visible controls (links, buttons, inputs) in the current view; card details are counted folded unless stated. The live site wasn't reachable from the audit environment, so fixtures stand in for real registry data: word counts per card will differ with real studies.

## Measurements (before → after this audit)

| View (1280 px) | Words | Controls | Notes |
|---|---|---|---|
| Home | 692 | 12 | Page is 5,479 px tall (7,594 px at 390 px) |
| Questions (step 1) | 50 | 10 | |
| Guest gate | 81 | 3 | |
| My matches | 776 → 708 | 42 → 40 (whole page) | Controls above the first study: about 15 → 3. First study starts about 310 px higher |
| Study card (folded) | 71 average, 80 max | | |
| Study card (details open) | 394 → 359 | | Registry record line and registry title were each shown twice |
| My trials | 255 | 18 → 16 | |
| Discover | 424 | 18 | |
| My resources | 142 | 10 | |
| Settings | 130 | 14 | |
| Resources home | 323 | 35 | |
| Medical words | 1,173 | 23 | Glossary: long by design |
| About | 499 | 1 | |

Header: 4 items for guests (Resources, About, Sign in, Find my trials) and 3 for signed-in users on My matches (Edit my search is now hidden there).

## Fixed in this audit
1. "Also show" (4 toggles) and the sort/filter controls (6) moved into one folded "Filter and sort" panel, closed by default on every screen size (it used to open by default on desktop).
2. Removed the 5-colour status legend: every card already names its status in words.
3. My matches had three ways to edit the search (header button, Edit answers, New search). The header button is hidden on that page.
4. Study details: removed the repeated registry record line and the repeated registry title; the official title only shows when it differs.

## Not fixed (needs a decision or more work)
- Home page length: 692 words over about 5.5 screens on desktop and 9 on a phone. Candidates to cut: the FAQ block and the example appointment notes.
- Status line above the list ("5 studies with a recruiting site in NSW (5 sites) · 2 studies with recruitment status not confirmed…") is accurate but long; tests rely on its wording.
- "New since your last visit" appears on every card for a new account, so it carries little information on the first visit.
- Old preview pages' code (about 400 lines) is unreachable and can be deleted.
