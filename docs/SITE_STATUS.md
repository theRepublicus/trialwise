# Confirming site status

Registries lag. Trialwise shows a site as **confirmed** only when someone has checked it with the site or sponsor.

## How to add a confirmation
1. Add a row to `data/site-status.csv`, one row per study site. The columns are described in `scripts/site_status.py`.
   - `facility`, `city` and `state` must match the registry's site, as shown in the study's "Australian hospitals" table.
   - `status` is one of `recruiting`, `not_yet`, `paused` or `closed`. `confirmed_at` is the day you checked, written as `YYYY-MM-DD`.
2. Commit to `main`. CI checks every row and **fails the deploy if any row is invalid**, so a typo never publishes a wrong status.
3. To re-confirm a site, add a new row. The newest row for that site wins, and the older rows stay as history.

## What people see
Each study card has a badge: **Verified** (dark blue, with the date) when a site or the sponsor confirmed an open site within 60 days, otherwise **Unverified** (grey). The dashboard (Matches, My studies and each study page) reads the same file, so the two always agree. On a study page, each hospital also shows "✓ Confirmed with the site, date" or "Registry lists …, not confirmed with the site".

| Data | Shown as |
|---|---|
| Confirmed within 60 days | "✓ Confirmed with the site, 11 Dec 2026" (or "with the sponsor"), plus any note |
| Confirmed over 60 days ago | Registry wording, plus "Last confirmed …, over 60 days ago" |
| No confirmation | Registry wording, plus "not confirmed with the site" |
| Confirmed closed | Site hidden. If every Australian site is closed, the study is hidden and the result count says so |

Confirmed-open studies come first in the suggested order. A confirmation also resolves a missing or conflicting overall status, and it works for ANZCTR-only studies, which have no site status of their own.
