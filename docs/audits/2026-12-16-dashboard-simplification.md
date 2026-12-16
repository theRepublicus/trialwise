# Dashboard simplification audit — 16 Dec 2026

Method:
- Playwright measured every dashboard route on desktop (1366×900) and phone (iPhone 13): visible words in the main area, interactive controls, headings, page length in screens, and sentences repeated across pages.
- Word counts include roughly 13 words of screen-reader-only text per Verified/Unverified badge.

## Measurements

| Page | Words before → after | Screens on phone before → after | Notes |
|---|---|---|---|
| Matches | 428 → 355 | 4.3 → 3.8 | Heaviest page; see changes below |
| Profile | 391 → 358 | 3.8 → 3.6 | Long technical footnote cut |
| Export | 328 | 3.4 | Mostly the printable summary itself, so left as is |
| Compare | 308 | 2.7 | The comparison table is the content, so left as is |
| Study (real) | 217 | 3.0 | No change |
| Updates | 187 | 2.7 | No change |
| Overview | 135 → 119 | 2.1 → 2.0 | Inherits the slimmer match card |
| Saved studies | 122 → 120 | 1.5 | Eyebrow removed |

## Findings and changes

| # | Finding | Change |
|---|---|---|
| 1 | Matches had 4 groups, and 3 of them held one study each | 2 groups: **Recruiting in your area** and **Other studies to ask about**. Each card in the second group keeps its own status line |
| 2 | "✓ Your selected cancer type is listed" and "✓ Recruiting site reported in your state" appeared on every card (4 pages, 6 cards). Every match is already filtered by cancer type and grouped by area | The ✓ lines merge into one: "✓ Your cancer type, recruiting in your area" when nothing else applies, otherwise "✓ Your cancer type is listed". Only items to check (ⓘ) and possible differences (!) are listed separately |
| 3 | The status line "Registry reports recruiting in NSW" repeated the group heading | Hidden in the recruiting group. The Verified/Unverified badge stays |
| 4 | "· Treatment research" appeared on every card | Removed |
| 5 | The "MY TRIALWISE" eyebrow sat above 5 page titles, while the sidebar already shows it | Removed from the pages |
| 6 | Matches had "DISCOVER" and "YOUR SEARCH" eyebrows and an "N example studies" line, which repeats the group counts | Removed |
| 7 | Profile ended with a 40-word technical note, and the intro had 3 sentences | Note removed; intro cut to 2 sentences |

axe: 0 violations across 24 page × viewport runs after the change. No page errors.

## Not changed (judgement)
- **Export and Compare:** their length is the content people came for.
- **Profile:** the 7 sections map to the matching inputs. Splitting it into steps would add clicks, not remove them.
- **Share your experience:** 31 controls, but they're optional survey radios. Fewer questions is a research decision, not a layout one.
