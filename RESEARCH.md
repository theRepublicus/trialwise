# Trialwise: research, audit and decisions
_14 Dec 2026. Live API figures were measured that day. Sources are linked. Where we could only see search-engine excerpts, we say so._

## 1. Reference: "Eva" (Garvan Institute / Kinghorn Cancer Centre)
- **What it is:** "Eva – Clinical Trials Navigator", a **research pilot, not a public product**. It was led by Prof Elgene Lim and Dr Jeremy Mo (Garvan) with Kate Saw (Kinghorn Cancer Centre). Funded by a Pfizer grant (2024) and Gilead (2024–25). [UNSW](https://www.unsw.edu.au/medicine-health/our-schools/population-health/research/transforming-health-systems/implementation-to-impact) · [grants](https://www.elgenelim.com/grants/)
- **Method:** LLMs rewrite registry text into lay language. In a 2024 study with a blinded expert panel, accuracy varied a lot between LLMs, and the authors concluded expert supervision is needed. [AJCO](https://onlinelibrary.wiley.com/doi/10.1111/ajco.14116)
- **Patient result:** ASCO 2026 crossover RCT with n=30 breast cancer patients in Sydney. Patients preferred GPT-4 rewrites over registry text (adj. p=0.048). [abstract](https://www.citedrive.com/en/discovery/patient-preference-for-large-language-model-llmoptimised-oncology-trial-information-a-randomised-controlled-crossover-study/)
- **Not found:** a public URL, the UI, the onboarding flow or a launch date. We reused the *ideas*: lay language, a personalised shortlist and a doctor-in-the-loop design. We did not copy Eva's name, branding or UI.

## 2. Australian data sources
| Source | API | Status | Use in Trialwise |
|---|---|---|---|
| ClinicalTrials.gov API v2 | Yes, keyless, CORS `*` (verified) | Data timestamp 11 Dec 2026; refreshed on weekdays | **Primary, fetched live** |
| ANZCTR | None found. XML export from search only | Breached Feb 2025, later restored ([Crikey](https://www.crikey.com.au/2025/03/07/australian-clinical-trials-cyberattack-anzctr/)) | Link out with a prefilled search |
| Australian Cancer Trials (Cancer Australia) | None | Reported "currently unavailable" ([Cancer Australia](https://www.canceraustralia.gov.au/research/australian-cancer-trials)) | Removed |
| Australian Clinical Trials (Dept of Health) | None | Live; sourced from ANZCTR | Link out |

**Coverage measured on 14 Dec 2026**, for recruiting cancer trials with an Australian location on ClinicalTrials.gov (n=861):
- 92% were updated in the last 12 months; 78% in the last 6 months.
- 90% have at least one Australian site that is still recruiting. We drop the other 10%: the location text matched, but the Australian sites are closed.
- 79% are industry-sponsored.
- **Known gap:** trials registered only on ANZCTR, often investigator-led, are not shown. The UI says so and links out.

## 3. US trial finders audit
| App | Built for | Who pays | Lesson |
|---|---|---|---|
| ClinicalTrials.gov | Everyone, but registry-first | US government | Good: free, neutral, saved studies. Bad: jargon, eligibility criteria buried |
| NCI cancer.gov | Patients and clinicians | US government | Good: free human helpline and a "details checklist" |
| Antidote Match | Patients | Sponsors (recruitment, white-label) | Good: condition and location first; criteria one click away. Bad: searches build an opted-in contact database |
| Power | Patients | Sites, via a recruitment marketplace | Good: LLM plain English. Bad: prescreeners written by sites |
| Massive Bio | Cancer patients | Sponsors (pay-for-performance) | Good: human coordinator. Bad: payment model not visible to patients |
| Leal Health | Patients and oncologists | B2B | Bad: self-reported data presented as "matches" |
| TrialJectory | Cancer patients | Pharma (recruitment and analytics) | Bad: patient data is the product |
| TrialX Trial Finder | Volunteers | Free (launched Jun 2024) | Good: AI rewrites and alerts |
| Carebox Connect | Advocacy-group embeds | Sponsor-branded versions | Good: daily sync with NLM data; AI plus human review of criteria |

**What we copied:** condition and location first; full criteria one click away; plain-English layer; save and print; a "last updated" date on every listing; "ask your oncologist" framing; a human-review route for summaries.
**What we avoided:** sponsor-paid ranking; lead databases; calling results "matches"; depending on one Australian source that can go offline; location text-matching without checking each site's status.

## 4. Decision: open direct contact with trial teams?
**Decision: in-app messaging is "coming soon". Published Australian site contacts are shown only when the listing meets a quality bar.**
- 95% of listings have a central contact, but on industry trials this is often a global sponsor line. Example: Novartis listings give a US 1-888 number and a generic inbox.
- Only **43%** name a contact at an Australian site, and **33%** give an Australian site email.
- Rule in `site/index.html` (`contactInfo`): show contacts only if an Australian site is recruiting, names a phone or email, **and** the listing was updated within 12 months. Otherwise show "Direct contact: coming soon. Ask your oncologist." The sponsor's general contact is collapsed below, labelled "may be overseas".
- What would let us switch messaging on: site-verified contacts (a site opt-in form), a consent and privacy flow under the Australian Privacy Principles, and a routing SLA from the site teams.

## 5. Colours
The rwa.xyz look is a light, dense, data-first table UI. Its brand ink `#1D2124` comes from [Brandfetch](https://brandfetch.com/rwa.xyz). We couldn't fetch rwa.xyz itself from the build environment, so the other tokens are approximations. They are in the `:root` blocks of the `<style>` in `site/index.html`.

## 5b. Home page design
The home page follows the harrison.ai/au visual system: deep navy ink, a bright blue accent bar and arrow tiles, periwinkle square motifs, large tight headlines and uppercase nav. Tokens were judged by eye from screenshots, because the site blocks automated access. Only the style is reused: no logo, copy or photography. The tokens are in the `<style>` block of `site/index.html`.

## 5c. Homepage design language (Dec 2026)
The homepage follows the design language of hims.com.au: a #fafafa canvas with stacked white sheets (2rem radius, 8px gaps), a fluid type scale from 40 to 82px for display text at weight 400, one gradient word in the headline, black pill buttons, 16:9 photo tiles with an arrow chip, a coloured spotlight block with a bento grid, a 3:4 card rail, a closing split section with a checklist, and a black footer. An agent read these values from their CSS. Trialwise uses its own colours, copy and imagery. Tokens are in the `<style>` block of `site/index.html`.

## 6. Next steps
1. Add ANZCTR-only trials via the WHO ICTRP export or ANZCTR's XML export, in a nightly GitHub Action. De-duplicate on NCT and ACTRN IDs.
2. Write LLM lay summaries offline, have an oncologist review them, and cache them per NCT ID. Do not generate them live in the browser (the Eva study above found accuracy varied too much without expert review).
3. Alerts for new matching trials and status changes.
4. A site-contact verification pilot with 2–3 NSW and VIC centres to unlock messaging.
