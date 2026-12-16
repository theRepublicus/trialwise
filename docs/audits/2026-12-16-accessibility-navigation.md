# Accessibility and navigation audit — 16 Dec 2026

Scope: home page and all 11 dashboard routes, desktop (1366×900) and phone (iPhone 13).
Method: axe-core 4.x (WCAG 2.0/2.1/2.2 A and AA, plus best practice) in Chromium, plus scripted checks for skip link, tab stops before main content, heading order and target size.

## Findings before changes

| # | Finding | Where | Severity |
|---|---|---|---|
| 1 | 7 sidebar items in 4 labelled groups (Overview · Discover: My matches, Research updates · Your studies: My trials, My experience · Account: Export, Settings) | Dashboard | Navigation load |
| 2 | Phone bar had 5 buttons, 3 pages hidden behind "More" | Dashboard, phone | Findability |
| 3 | No skip link; 10 tab stops before main content on desktop | Dashboard | WCAG 2.4.1 (A) |
| 4 | Heading jumps h1 → h3 | Dashboard, My experience | axe heading-order (moderate) |
| 5 | Radio buttons 13×13px | Share your experience | Below 24px; passes 2.5.8 only via 44px label |
| 6 | "Viewing as" demo bar sits outside any landmark | Home | axe region (moderate) |

## Changes

- Sidebar cut from 7 items to 4 sections with no group labels: **Overview · Matches · My studies · Account**.
  - Matches = Matches + Research updates (tabs)
  - My studies = Saved studies + My experience (tabs; Compare and study pages sit under it)
  - Account = Settings + Export (tabs; profile sits under Settings)
- Section tabs are real links (`<a href>` with `aria-current`), so each page can be bookmarked and opened in a new tab.
- Phone bar: 4 equal buttons, "More" menu removed. Nothing is hidden.
- Skip link added; it's the first Tab stop and moves focus to `<main>`.
- Heading order fixed; radios now 20px; demo bar is a labelled `<aside>`.
- Old routes (`#updates`, `#experience`, `#export`) still work.

## Results after changes

| Check | Before | After |
|---|---|---|
| Sidebar items | 7 (+4 group labels) | 4 |
| Phone bar items hidden behind "More" | 3 | 0 |
| axe violations (24 page × viewport runs) | 3 | 0 |
| Skip link on dashboard | No | Yes |
| e2e tests | 47/47 | 47/47 |

## Not changed (judgement)

- The "Matches" badge shows unread research updates (3), because those now live under Matches. If that reads as "3 matches", move the badge to the Research updates tab only.
- Inline text links under 24px tall are exempt from WCAG 2.5.8, so I left them alone.

## Simplification pass 2 (same day)

| Page | Before | After | Change |
|---|---|---|---|
| Home | 242 words · 4.4 screens · 6 sections | 206 words · 3.6 screens · 5 sections | Removed "More options to talk about" band; the mission section already covers why research matters |
| About | 499 words · 2.3 screens | 262 words · 1.4 screens | Removed paragraphs repeated on Matching (result order) and Sources (recruiting status), now one linked line; removed the 7-step list that repeated the home page's 3 steps; removed the "messaging coming soon" note |
| Footer | 3 groups · 10 links | 2 groups · 8 links | Groups are now "Find trials" and "How it works"; registry links live on the Sources page |

axe: 0 violations after the change. e2e: 47/47.
