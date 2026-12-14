# US cancer trial finders vs Trialwise (14 Dec 2026)

## Method and limits
- Scanned 12 US patient-facing tools on 14 Dec 2026.
- Most tool sites were blocked from our research environment. ClinicalTrials.gov loaded, but its pages are rendered by JavaScript and returned no content.
- Most cells therefore come from search snippets, help pages and press coverage. Several of these sources are from 2009–2024, so current interfaces may differ.
- Confidence: medium on feature presence, low on current UI details.
- Key: Y = yes, P = partial, N = no, U = unverified.

## Comparison

| Feature | CT.gov | NCI CTS | Antidote | TrialX | CISCRP | Leal | Massive Bio | BCT.org | Lazarex | ACS ACTS | **Trialwise before** | **Trialwise now** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Profile quiz | P | P | Y | P | staff | Y | Y (records) | Y | P | Y | Y (4 steps) | Y |
| Biomarker inputs | keyword | keyword | U | U | – | Y | Y | Y | – | Y | N (text filter only) | N |
| Postcode plus distance radius | Y | Y | Y | Y | Y | U | Y | U | N | Y | P (state + postcode → state) | P |
| Plain-language summaries | N | P | U | Y (AI) | P | Y | P | Y | N | P | Y | Y |
| Eligibility pre-screen | N | N | Y | U | N | Y | Y (nurse) | Y | P | Y | P ("why this appeared" + quoted criteria) | P |
| Save + email alerts | P / N | U | U | P | N | U | Y | Y | N | U | Y (demo email codes) | Y |
| Free human navigator | N | Y (1-800-4-CANCER) | U | U | Y | P | Y | Y | Y | Y | P (13 11 20 buried in Resources) | **Y (on My matches)** |
| Printable / share with doctor | P | P | P | P | Y | Y | Y | Y | P | P | Y | Y |
| Treatment-approach filter | P | Y (drug/treatment) | – | – | – | – | – | – | – | – | N (type + phase only) | **Y** |
| Travel / cost help | N | P | U | U | U | U | U | U | Y (IMPACT) | Y (rides, lodging) | N ("ask the study team") | **Y (state + sponsor aware)** |
| Business model | Gov, neutral | Gov, neutral | Sponsor-paid | Vendor | Nonprofit | Pharma/payers | Pharma/CRO | Nonprofit | Nonprofit | Nonprofit + Massive Bio | Free, neutral | Free, neutral |

Main sources (all accessed 14 Dec 2026):
- [NLM ClinicalTrials.gov modernisation](https://nlm.nih.gov/news/Modernized_ClinicalTrials.html)
- [NCI CTS help](https://www.cancer.gov/research/participate/clinical-trials-search/help) (search snippet only)
- [Antidote patients](https://antidote.me/patients) (search snippet only)
- [TrialX AI finder press release](https://www.pr.com/press-release/911980)
- [CISCRP search service](https://ciscrp.org/services/search-clinical-trials)
- [Leal Health launch](https://prnewswire.com/news-releases/leal-health-launches-proprietary-platform-for-oncologists-to-obtain-personalized-clinical-trial-matches-for-patients-301838315.html)
- [Massive Bio physician collaboration](https://massivebio.com/physician-collaboration/)
- [BreastCancerTrials.org tour](https://www.breastcancertrials.org/BCTIncludes/Tour/index.html)
- [Lazarex IMPACT (UCSF)](https://cancer.ucsf.edu/clinical-trials/impact-lazarex)
- [ACS ACTS](https://www.cancer.org/cancer/making-treatment-decisions/clinical-trials/acs-acts.html)
- [ASCO Post on ACS ACTS](https://ascopost.com/articles/2025/12-december/american-cancer-society-launches-nationwide-program-to-increase-equity-in-clinical-trials/) (Dec 2025)
- [Blood Cancer United CTSC](https://bloodcancerunited.org/resources/patients/clinical-trial-support-center-ctsc)

## Australian facts used in the build
- **NSW IPTAAS covers non-commercial trials.** Clinical trials are eligible if non-commercial (no company sponsor) and registered on ANZCTR. The patient must not get travel help from the trial itself, and the travel threshold is more than 100 km one way or 200 km a week. Sources: [IPTAAS non-commercial clinical trial fact sheet](https://www.iptaas.health.nsw.gov.au/__data/assets/pdf_file/0006/920499/IPTAAS_Non-commercial-Clinical-Trial-Fact-Sheet.pdf) and [IPTAAS for patients](https://iptaas.health.nsw.gov.au/for-patients).
- **Other states' schemes may not cover trials.** Australian Cancer Trials says other state PATS schemes "do not currently cover travel to take part in a clinical trial". The page is undated, so the copy says "may not cover" and points people to the hospital social worker. Source: [australiancancertrials.gov.au](https://www.australiancancertrials.gov.au/about-clinical-trials/what-will-taking-part-in-a-clinical-trial-mean-to-you.aspx).

## Gaps ranked (value × fit for a free, neutral, static site)
1. **Travel and cost help. Built.** It was the most common practical barrier, and Lazarex and ACS show the value. In Australia the rules differ by state and by sponsor type, and Trialwise already holds sponsor class and the user's state.
2. **Free human navigator. Built.** It is the most common feature across the nonprofit tools. In Australia the equivalent is Cancer Council 13 11 20, which is free, nurse-staffed and not a recruiter.
3. **Treatment-approach filter. Built.** It mirrors NCI's drug/treatment filter and is derived from the registry intervention type, plus names for radiotherapy, surgery and lifestyle.
4. **Distance from postcode. Not built.** It needs postcode centroids under a clear licence (e.g. ABS postal areas) and site coordinates. CT.gov provides geoPoint for its sites, but ANZCTR does not. Estimated effort is 1–2 days.
5. **Optional biomarker question (e.g. HER2, EGFR). Not built.** It is high value for breast and lung cancer, but it adds wrong-answer risk. It should only filter softly, with clear "you don't need to know this" wording.
6. **Share the patient's profile with a site (BCT SecureCONNECT). Not suitable.** It needs a back end and consent handling, and it conflicts with the no-recruiting stance.

## What changed in site/index.html
- **Study details:** "What taking part involves" now has a **Travel and costs** box.
  - Company-run studies: "ask whether the study pays, you shouldn't be out of pocket".
  - NSW: the IPTAAS rule, which differs for company-run and non-commercial studies.
  - Other states: "may not cover trials, check with the hospital social worker".
  - All states: a 13 11 20 pointer.
- **Filters:** a new filter, **What's being tested**, with the options medicines, radiation, surgery or procedure, device or test, and exercise/diet/support.
- **My matches:** a new card, **Talk it through with someone, for free**, with a call link to 13 11 20 and a note that the line is "not a recruiter".
- **Tests:** a new e2e test, T51, covers all three. The suite passes 42/42.
