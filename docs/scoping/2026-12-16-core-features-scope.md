# Scope: teletrials and three core features — data and presentation

16 Dec 2026 · Status: proposal, nothing built yet

Four features in scope:

1. **Live recruiting status for each site.** Status is confirmed with the site, closed sites are hidden, and each listing shows the date it was last confirmed.
2. **Teletrial options.** Which trials run as teletrials, which satellite sites are nearby, and what happens locally versus by video.
3. **Personal trial feed.** Ranked trials that may be relevant, with alerts. Always framed as "discuss with your oncologist".
4. **Understand my cancer.** Upload a pathology report and get the subtype and biomarkers explained. Educational only.

The key point: **features 1 and 2 need the same data-collection step**, which is a confirmation call or email to each site. Feature 3 runs on top of 1 and 2. Feature 4 feeds better inputs into 3. That dependency sets the build order (see the end).

Source notes:
- "Search excerpt" means I read the fact in a search result but could not open the page, because this environment blocks those hosts. Check those facts before quoting them externally.
- Interview references (Sonya, BCA, James, Eva) are from your research, not from me.

---

## 0. What Trialwise has today (fact, from the code)

| Item | Today |
|---|---|
| Hosting | Static GitHub Pages; no server; account data in browser `localStorage` |
| Study data | ClinicalTrials.gov API v2, called live from the browser; optional ANZCTR XML snapshot converted in CI to `site/data/anzctr.json` |
| Site fields available | `facility`, `city`, `state`, `status` (CT.gov only), contacts. ANZCTR copy has **no site-level status** |
| Status shown | Registry status as reported, plus "needs checking" when unknown |
| Teletrial info | None. Neither registry feed the site uses has a teletrial field |
| Alerts | Demo only, no email sent |

---

## 1. Live recruiting status for each site

### Why (evidence)
- In a study of 313 concluded trials on ClinicalTrials.gov, the median delay before the record showed the trial had ended was **141 days**, and **29%** took over a year. **31%** of trials either had a wrong recruitment status or were updated more than a year late. ([PMC5652524](https://pmc.ncbi.nlm.nih.gov/articles/PMC5652524), search excerpt)
- **24%** (104 of 437) of trials listed as "open" had a completion date in the past (same source family, search excerpt).
- BCA, James and Eva named stale listings as the biggest problem (your interviews).

### Data model (new file `site/data/site-status.json`, built in CI)
```json
{
  "trialId": "NCT07060807",
  "siteKey": "westmead hospital|westmead|NSW",
  "status": "recruiting | not_yet | paused | closed | unknown",
  "source": "site_confirmed | sponsor_confirmed | registry",
  "method": "phone | email | sponsor_list",
  "confirmedAt": "2026-12-03",
  "nextCheckDue": "2027-01-02",
  "teletrial": null,
  "notes": "Referral from treating oncologist required"
}
```
- `siteKey` is the same key the site already uses to remove duplicate sites (`facility|city|state`).
- Precedence: `site_confirmed` beats `sponsor_confirmed`, which beats `registry`. A confirmation older than 60 days falls back to "needs checking".
- **Storage:** start with a CSV or Google Sheet kept by whoever makes the calls. CI converts it to JSON on every deploy, the same way the ANZCTR import works now. This needs no server and leaves a full history in git.

### Presentation
- Result card and study page show one line per site:
  - "✓ Open — confirmed with site 3 Dec 2026"
  - "Registry says recruiting · record updated 12 Oct 2026 · not yet confirmed"
  - Confirmed-closed sites are hidden. If every site is closed, the study is hidden. A footnote says "1 closed site hidden".
- Ranking: confirmed-open studies come before registry-only "recruiting" studies within each group.
- The Sources page explains the three levels in one short table.

### Cost (counted from the registry, plus estimated call time)
- **Counted** with a ClinicalTrials.gov API v2 query on 16 Dec 2026 (cancer terms, location Australia, overall status Recruiting):
  - **863** studies;
  - **2,903** study-site pairs where the Australian site is listed as recruiting;
  - **1,545** unique facility-and-city names. This overstates the number of hospitals, because one hospital is often spelled several ways.
  - These figures exclude studies listed only on ANZCTR.
- **Estimate:** confirmation happens for each study-site pair. At 10 minutes per check, 2,903 × 10 min ≈ **484 hours per full cycle**. Monthly, that is about **3 full-time staff** (160 hours each).
- Ways to cut it:
  - check only pairs that users save or enquire about, plus all teletrial primary sites;
  - ask each trial unit for **one bulk list a month**. Repeat facility names suggest the work spans a few hundred trial units, not 2,903 contacts (judgement; count the trial units properly before planning staff).
  - check confirmed-open pairs every 30 days and the rest when someone needs them.

### Risks
- Sites may not reply. If so, show "Not yet confirmed" honestly; never assume a site is open.
- The confirmation date must be visible; a stale "confirmed" label is worse than "registry says".

---

## 2. Teletrial options

### Why (evidence)
- The Australian Teletrial Program (ATP) is MRFF-funded, and its grant runs **Oct 2021 – Oct 2026**. A Victorian presentation puts the funding at **$75.2m**. ([Cancer Australia slide deck](https://www.canceraustralia.gov.au/sites/default/files/2025-02/6-networked-research-programs-and-fast-tracking-research-findings-into-clinical-practice-a.prof-craig-underhill.pdf), search excerpt)
- A teletrial uses telehealth to connect a **primary site** with a **cluster of satellite sites**. Each primary–satellite pair has its own signed **supervision plan** that sets out who does which trial activity. ([COSA model](https://www.cosa.org.au/media/332607/introduction-to-the-cosa-australasian-tele-trial-model.pdf); [National principles](https://www.australianclinicaltrials.gov.au/sites/default/files/2025-06/national-principles-for-teletrials-in-australia.pdf), search excerpts)
- Regional participation:
  - a 2020 MJA Perspective put regional patients' participation in any trial at **under 5%**;
  - in Victoria in 2017, 426 trial participants (**27%**) lived in regional areas, but only 81 (**5%** of all participants) enrolled at a local site.
  ([MJA 2020](https://www.mja.com.au/journal/2020/teletrials-bring-benefits-regional-cancer-patients), search excerpt)
- **33.1%** of Australians live outside the greater capital cities ([ABS Census](https://www.abs.gov.au/statistics/people/people-and-communities/location-census/latest-release)).
- **The gap:** the ATP patient page says to "speak to your doctor" or use the Australian Clinical Trials website. I found **no public, patient-facing list of open teletrials or their satellite sites** (search excerpt; [ATP patients page](https://australianteletrialprogram.gov.au/patients/)). This supports your "nobody shows it well" point. Confidence: medium, because I couldn't open the page itself.

### Where the data can come from (none of these is complete)

| Source | What it gives | Reliability |
|---|---|---|
| Registry text (CT.gov/ANZCTR) mentioning "teletrial", "satellite", "telehealth" | Candidate trials only | Low. No structured field. Whether ANZCTR has a teletrial field is unverified; check its [data field definitions](https://www.anzctr.org.au/docs/ANZCTR%20Data%20field%20explanation%20V7.pdf) |
| Registry site lists | Satellites are sometimes listed as sites, but they aren't labelled as satellites | Low |
| State teletrial programs (VIC, QLD, TAS, WA, NT, SA, NSW contacts) | Active clusters | Medium. Needs a relationship with each program |
| Primary site trial coordinator (same call as feature 1) | Satellites, what's done where, whether new satellites can be added | **High** |

### Data model (stored in `teletrial` inside each site-status record; one record per primary site)
```json
"teletrial": {
  "role": "primary",
  "satellites": [
    { "facility": "Dubbo Base Hospital", "town": "Dubbo", "state": "NSW",
      "status": "active | can_be_added | closed", "confirmedAt": "2026-12-03" }
  ],
  "activities": {
    "consent":        "video",
    "screening":      "local",
    "bloods":         "local",
    "imaging":        "local",
    "treatment":      "local",
    "dispensing":     "primary_ships",
    "review_visits":  "video",
    "first_visit":    "primary"
  },
  "travelNote": "One visit to the primary site at the start",
  "confirmedAt": "2026-12-03",
  "source": "site_confirmed"
}
```
- Each activity takes one value: `local`, `video`, `primary`, `primary_ships` or `unknown`. Seven fixed activities keep the UI consistent from trial to trial.
- `can_be_added` matters. Under the COSA model, a satellite can sometimes be set up for a patient's local hospital. That is a question for the person's oncologist, not a promise.
- Distance from the user's postcode to the nearest satellite reuses the existing GeoNames postcode data and the existing distance code.

### Presentation
1. **Result card:** a badge, "Teletrial · nearest satellite Dubbo, 38 km". It appears only if a satellite is confirmed active.
2. **Study page:** a "Where you'd go" panel.

   | At your local hospital | By video | At Westmead (primary) |
   |---|---|---|
   | Screening tests, bloods, scans, treatment | Consent, review visits | First visit (once) |

   Underneath: "Confirmed with the trial team 3 Dec 2026. Ask your oncologist whether your hospital could join as a satellite."
3. **Filter:** "Include teletrials near me". On by default when the postcode is outside a capital city (ABS remoteness from postcode).
4. **Doctor printout:** add the satellite and the local-versus-video split, so the oncologist can act on it.

### Risks
- An activity split that is out of date could send someone travelling for nothing. Show the confirmation date and "unknown" per activity, never a guess.
- Small numbers at first. Launch with whatever is confirmed (for example the first 10–20 clusters) and say clearly that coverage is partial.

---

## 3. Personal trial feed (with alerts)

### What exists
- Ranking and grouping are built: "Recruiting in your area", "Upcoming", "Needs checking", "Other states". Evidence states (✓, ?, !) are built too (see `#matching`).
- What's missing: a server that stores the profile, re-checks it daily and sends email.

### Feed events
| Event | Trigger | Data needed |
|---|---|---|
| New match | New or updated study matches the saved profile | Registry daily diff |
| Site opened | Site status changes to recruiting (registry or confirmed) | Feature 1 |
| Site closed | Confirmed closed, or registry closed | Feature 1 |
| Teletrial nearby | New active satellite within the user's radius | Feature 2 |
| Re-confirmed | A saved study's site status was re-confirmed | Feature 1 |

### Storage (judgement)
- A small backend is needed for email alerts. Option: Cloudflare Workers plus D1 (your Cloudflare connector is available). Tables: `profiles`, `saved`, `feed_events`, `deliveries`.
- Data residency for health information under the Privacy Act needs checking. D1 has location hints, and I haven't verified that it has an Oceania option. Verify this, or choose an Australian-region host.
- Store as little as possible:
  - store: cancer type, stage band, biomarkers the user confirmed, postcode, radius, email;
  - don't store: name, date of birth, or any uploaded file.

### Presentation
- Overview shows the 3 newest feed items. The Matches tab shows the full ranked list (the existing page).
- Every item shows phase, nearest site with distance, status with its confirmation date, and "Discuss with your oncologist".
- Words we never use: "eligible", "qualify", "% match". Already enforced by the matching framework and test T56.

### Regulatory note (fact plus judgement)
- TGA: the clinical decision support **exemption covers software that supports a health professional**. Software that "specifies a diagnosis or treatment for a patient" is likely to need ARTG inclusion. ([TGA CDSS guidance](https://www.tga.gov.au/resources/guidance/understanding-regulation-software-based-medical-devices), search excerpt)
- My judgement: a patient-facing feed is safest when it only lists and explains, never recommends.
- Get a regulatory opinion before launching alerts. Check the TGA "excluded software — consumer health products" guidance, which I couldn't open from here.

---

## 4. Understand my cancer (pathology upload)

### Why (evidence)
- In a 2025 randomised trial (n = 66), patients who got a plain-language pathology report knew more about their diagnosis. There was no difference in decisional conflict. ([PubMed 40038122](https://pubmed.ncbi.nlm.nih.gov/40038122/), search excerpt)
- Eligibility now depends on biomarkers. For example, HER2-low breast cancer became a separate treatment group after DESTINY-Breast04 ([Modi et al., NEJM 2022](https://www.nejm.org/doi/full/10.1056/NEJMoa2203690)). Sonya, BCA and Eva raised this (your interviews).

### Design
1. The user uploads a PDF, or types the values in. Extraction runs **on the device** (pdf.js plus a fixed dictionary for each cancer type). **The file is never uploaded or stored.**
2. A "We found these, please check them" screen shows each value next to the line it was read from, and the user confirms or edits it. Nothing is used until the user confirms it.
3. Each confirmed value links to a reviewed plain-language explainer and to "What this can mean for trials" (for example, "Some studies only include HER2-low; ask your oncologist").
4. Confirmed values go into the profile. Matching evidence moves from "?" to "✓" or "!".

### Dictionary for the first version (by cancer type)

| Cancer | Fields |
|---|---|
| Breast | ER %, PR %, HER2 IHC (0 / 1+ / 2+ / 3+), ISH result, Ki-67 %, grade |
| Lung | Histology (NSCLC/SCLC), EGFR, ALK, ROS1, KRAS G12C, PD-L1 TPS % |
| Bowel | MMR/MSI, KRAS/NRAS, BRAF V600E |
| Prostate | ISUP grade group, PSA, BRCA/HRR |
| Melanoma | BRAF V600, stage |

### Data model (stored on the profile; values only, no document)
```json
{ "marker": "HER2", "value": "IHC 1+", "derived": "HER2-low",
  "source": "user_confirmed_from_upload", "reportDate": "2026-09-14", "confirmedAt": "2026-12-16" }
```

### Risks
- **Misreading a value** is the biggest risk. Never use a value until the user has confirmed it. Show the exact source line next to it.
- Scanned reports (images) need OCR. Leave them for version 2, and offer typed entry until then.
- **Using an AI model to read reports** would send health information to a third party. That needs explicit consent, a privacy assessment and a data processing agreement. On-device extraction avoids all of this for version 1.
- Explanations must be reviewed by a clinician before launch.

---

## Build order (recommendation)

| Step | Feature | Why this order | Needs |
|---|---|---|---|
| 1 | Live site status | Trust is the problem people name most, and features 2 and 3 depend on it | Status sheet, CI import, UI lines; whoever makes the site calls |
| 2 | Teletrial options | Same site call collects it, so it costs little extra | Add the teletrial questions to the call script; "Where you'd go" panel |
| 3 | Personal feed and alerts | Needs status data to be worth alerting on; first feature that needs a backend | Backend, email, privacy review, TGA opinion |
| 4 | Understand my cancer | Highest privacy and safety risk; on-device extraction keeps it manageable | Dictionary, explainer review, confirm screen |

Steps 1 and 2 can ship on the current static site with no backend.

## Open decisions for you
1. Who makes the site calls, and how often (this drives the hours estimate above)?
2. Backend host and data residency for the feed (Cloudflare or an Australian-region host).
3. Whether to approach the state teletrial programs for a data-sharing arrangement.
4. Whether to get a TGA or regulatory opinion before alerts or pathology upload go live.

## What would change this plan
- If ANZCTR or CT.gov has a structured teletrial or satellite field, step 2 gets cheaper. Check the ANZCTR data dictionary.
- If the ATP publishes a cluster list, import it instead of collecting by phone.
- If trial units won't send bulk monthly lists, calling 2,903 study-site pairs is about 3 full-time staff. In that case, limit confirmation to saved or enquired studies and teletrial clusters.
