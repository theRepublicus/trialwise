# Trialwise Australia — growth tracker

Last checked: 19 December 2026 (Sydney). Initial baseline source: `main` at [824cc0b](https://github.com/theRepublicus/trialwise/commit/824cc0bad6187acf573036488bb36187fe25fef4), the live public site, and Google Search Console domain property `sc-domain:trialwise.com.au`.

This is the operating roadmap for [the 90-day growth playbook](SEARCH-AND-AI.md). The goal is to help more Australian patients and carers discover relevant cancer research and take an informed next step. Priorities below are proposed execution order, not estimates of search demand.

**Status:** ✅ Shipped / verified · 🟡 In progress / monitoring · ⬜ Next · ⏳ Dependent on data or approval.

## Hourly growth loop

1. Read current main, this tracker, the search plan, keyword map, weekly AI protocol and recent release results. Verify that the existing repository serves the primary domain; check prior shipped work and measurement. A running/conflicting deployment means defer overlapping work.
2. Choose the next highest-impact actionable item, alternating **CONTENT DEPTH** and **TOOL USEFULNESS** after the last verified completed lane (Sydney local hour parity only if no lane is recorded). Serious confirmed regressions outrank rotation. If a lane is blocked, choose an actionable item from the other lane.
3. Research relevant primary sources and the patient need; implement one focused, reversible improvement only when evidence supports it. Do not change clinical guidance, trial facts, eligibility, recruitment status, verification dates, account flows or patient data.
4. Run applicable discovery/mobile/privacy checks, preserve other changes, update main non-forced against the current head, verify the Pages workflow and live canonical URLs. Do not count prepared work as shipped. A release entry can be prepared in the same commit; confirm its workflow and live evidence on the next safe cycle instead of deploying a second time for a documentation-only status change.
5. Record lane, date, item, status, URL/commit, evidence/tests and the next 1–3 priorities. Replenish from real evidence; leave the site unchanged when no substantive improvement is justified. Keep this loop running.
6. Read the existing 27-URL indexing tracker; distinguish pending observations from actual coverage. Rerun the fixed AI answer benchmark at most once per Sydney calendar week per prompt/surface and log only observed answers. Never invent rankings, citations, referrals or clinical facts; no outreach, submissions or private analytics.

| Lane | Scope |
| --- | --- |
| CONTENT DEPTH | Deepen existing priority cancer and patient-question pages, source attribution, questions for appointments, public navigation, logistics and reproducible aggregate research. No near-duplicate pages or new medical guidance. |
| TOOL USEFULNESS | Improve no-login study/hospital search, filtering, accessible print/compare, public report and agent-readable data when their existing evidence supports it. Keep selections private and temporary; no account, matching or patient data changes. |

**Last completed lane (verified) — CONTENT DEPTH** · 19 Dec 2026. [Cancer Research Tracker](https://trialwise.com.au/cancer-clinical-trials/#research-tracker) passed [Pages 50470511169](https://github.com/theRepublicus/trialwise/actions/runs/50470511169). Production HTML, script, stylesheet and CSV matched the tested files.

**Current candidate — TOOL USEFULNESS** · [Find and compare studies](https://trialwise.com.au/australian-clinical-trials-report/#observatory). Verify Pages and live production against the release before recording completion.

1. TOOL USEFULNESS — Hospital Trial Directory. Audit hospital name variants and expose each location's supporting study and listing date without assuming current openings.
2. CONTENT DEPTH — Trial Access Explorer. Document which locations can be mapped in the dated sample and show the missing-location denominator before comparing areas.
3. TOOL USEFULNESS — Biomarker Trial Explorer. Check explicit study sources for breast and lung markers before enabling any record links. Avoid inferred eligibility.

## Eight-tool roadmap

Start with the Observatory. For each tool, publish a useful milestone, verify the live result and record its next gap. Rotate across the eight tools as milestones ship. The content and tool cycles share this queue. Keep the indexing and citation checks running alongside it.

| Priority | Tool | Current evidence | Next milestone |
| --- | --- | --- | --- |
| 1 | [Australian Cancer Trial Observatory](https://trialwise.com.au/australian-clinical-trials-report/#observatory) | Verified on [c4db082](https://github.com/theRepublicus/trialwise/commit/c4db082dce37d90213df6183c0f5f398e96d04f2). Compare distinct studies by jurisdiction for each cancer category, expand registry sources and download the dated sample. | Verify the two-study print comparison. Expand the public index only after deduplication and review of new Australian source records. Keep the dated report separate. |
| 2 | [Cancer Research Tracker](https://trialwise.com.au/cancer-clinical-trials/#research-tracker) | Published a filterable timeline and [CSV](https://trialwise.com.au/cancer-clinical-trials/research.csv) of 32 papers from 16 guides. | Audit availability of identifiers and first-online dates. Only include sourced dates and keep them separate from issue months. |
| 3 | [Hospital Trial Directory](https://trialwise.com.au/cancer-trial-hospitals/) | State search and a temporary appointment list. | Audit site aliases and show which record supports each location. Keep local availability unconfirmed unless separately verified. |
| 4 | Trial Access Explorer | [Hospital map and postcode search](https://trialwise.com.au/australian-clinical-trials-report/#map) | Compare selected areas with distinct study totals and show gaps in location reporting. |
| 5 | Biomarker Trial Explorer | [Cancer guides](https://trialwise.com.au/cancer-clinical-trials/) contain sourced marker explanations. | Pilot reviewed marker-to-record links for breast and lung studies. Require explicit source evidence for each association. |
| 6 | [Patient Travel Support Finder](https://trialwise.com.au/australian-clinical-trials-report/#travel) | Official scheme directory and appointment checklist. | Add a home jurisdiction selector with official application links and questions to ask before booking. |
| 7 | [Embeddable Trial Finder](https://trialwise.com.au/partners/) | Two preview integrations. No verified partner installation implied. | Test accessibility, privacy and source links in each embed and document installation checks. |
| 8 | Open Trialwise Data Library | [Public study index](https://trialwise.com.au/study-index.json), location feed and separate report snapshot. | Publish a catalogue with field definitions, source and reuse limits, snapshot dates and reproducible count checks. |

The Observatory chart and map use the 19 December 2026 sample of 26 selected studies across 15 categories. The guided public finder uses 32 study records across 16 cancer guides. Keep the samples separate. Do not interpret either as a national total or a measure of hospital openings.

## What we have created

| Initiative | Status | Evidence / deliverable | What remains |
| --- | --- | --- | --- |
| Permanent Australian domain | ✅ | [trialwise.com.au](https://trialwise.com.au/); www and the original GitHub Pages home redirect to the canonical home | HTTP home and sampled melanoma deep link now redirect 301 to HTTPS; www deep link redirects to apex. Monitor other paths and preserve browser-local data on the old origin |
| Google Search Console | ✅ | Verified domain property connected with readable access | Use this property for all site-level Google reporting |
| Sitemap and crawler access | ✅ | [Sitemap](https://trialwise.com.au/sitemap.xml) contains 27 URLs; Google read it on 19 Dec with 0 errors and 0 warnings. [robots.txt](https://trialwise.com.au/robots.txt) allows search crawling | Monitor sitemap coverage, selected canonicals and sensitive-route exclusion |
| Google indexing | 🟡 | 20/27 public URLs indexed (74%) at baseline; all seven gaps re-inspected and tracked. Each gap serves 200 with self-canonical and valid schema | GSC Wizard Indexing Tracker enabled for all 27 URLs. Await crawl; manual requests need the owner account |
| Cancer topic coverage | ✅ | [16 condition guides](https://trialwise.com.au/cancer-clinical-trials/) with selected studies, biomarkers, research and source links | Review the five priority cancers first; improve existing pages when useful evidence warrants it |
| Patient questions & internal links | ✅ | Six guides for eligibility, costs, interstate access, recurrent glioblastoma, melanoma vs skin cancer and methods; [106 mapped questions/query families](keyword-map.csv) | Link the relevant answers from related guides, with a targeted focus on unindexed pages |
| Hospital and trial discovery | ✅ | [Hospital directory](https://trialwise.com.au/cancer-trial-hospitals/) and [public study index](https://trialwise.com.au/study-index.json); mobile state-code search corrected | Audit each site's source attribution and coverage; confirm actual hospital availability separately |
| AI-readable data | ✅ | [llms.txt](https://trialwise.com.au/llms.txt), [plain-text catalogue](https://trialwise.com.au/llms-full.txt), [study index](https://trialwise.com.au/study-index.json), [guide index](https://trialwise.com.au/public-guides.json), [location feed](https://trialwise.com.au/trial-sites.json), [cancer research feed](https://trialwise.com.au/cancer-research.json) | Keep schema, public HTML, source links and feeds consistent; track actual citations in [AI scorecard](ai-citation-scorecard.md) |
| Original research | ✅ | [Australian cancer clinical trials access report](https://trialwise.com.au/australian-clinical-trials-report/) with separate dated sample and methods | Plan a repeatable, source-verified update and outreach around useful findings |
| Trust and corrections | 🟡 | [Methods, limitations and corrections](https://trialwise.com.au/how-trialwise-works/#corrections); source links and dates | Independent clinical editorial review remains pending |
| Partner distribution | 🟡 | [So Brave and MBC Action Australia preview installation page](https://trialwise.com.au/partners/) and [partner implementation notes](partner-previews.md); embeddable breast cancer finders | Seek partner feedback and approval; verify actual installations and references before counting them |
| Measurement setup | 🟡 | Homepage analytics consent gate implemented in [9251398](https://github.com/theRepublicus/trialwise/commit/9251398e); GA4 property is linked to the verified www property | Verify consent behaviour and aggregate homepage reporting; agree privacy-reviewed useful-action measurements before adding any |
| Release quality | ✅ | [Discovery tests](../tests/python/test_discovery.py), [mobile tests](../tests/e2e/) and Pages release gate. Latest inspected release passed | Run applicable checks for every material public discovery change |

## Next on the roadmap

| Order | Workstream | What we are creating / doing next | Status | Definition of done |
| --- | --- | --- | --- | --- |
| 1 | Google indexing | Audited all 7 unindexed URLs: 200 responses, self-canonicals, schema URLs, robots access, sitemap inclusion and mobile/link checks. Set up automatic inspection monitoring | 🟡 In progress | Re-inspect after crawl; request indexing in Search Console with a property-owner browser account when available. Do not use the job-posting Indexing API for guides |
| 2 | Search measurement | Establish first reliable 28-day Australian non-brand Search Console baseline by page and query | ⏳ Awaiting data | Settled dates available; record clicks, impressions, CTR and position with the comparison period. Keep unknown metrics blank until data supports them |
| 3 | AI discovery benchmark | Run the [24 existing benchmark questions](discovery-benchmark.csv) across search-enabled AI surfaces in Australian English; initial seven tested in Google AI Overviews, with [append-only tracking and weekly protocol](AI-CITATION-TRACKING.md) | 🟡 In progress | A dated, reproducible run records surface, expected/cited URL, trial ID if relevant, accuracy and any unsupported eligibility or availability claim |
| 4 | Clinical editorial review | Review current priority guides: brain, breast, lung, melanoma and prostate, followed by eligibility, travel/cost and remaining cancer guides | ⏳ Review pending | Document source checks and reviewer sign-off; publish only verified corrections or genuine review credentials/dates |
| 5 | Bing discovery | Connect and verify the canonical site in Bing Webmaster Tools, then submit the existing sitemap and inspect priority pages | ⬜ Next | Verified property and sitemap evidence available; no claimed Bing metrics before connection |
| 6 | High-intent patient content | Improve existing HER2 breast, EGFR lung, recurrent glioblastoma and interstate/cost answers first. Add an appointment question, relevant internal links or sourced explanation where useful | ⬜ Next | One useful answer per intent; clinically reviewed and accessible without login. Use existing pages and anchors unless a distinct, substantive guide is warranted |
| 7 | Partner distribution | Turn the two breast cancer previews into approved partner pilots. Prepare a short installation and feedback checklist for cancer charities, nurses and trial teams | 🟡 In progress | Partner approval and live integration confirmed on the partner's site; track useful feedback and earned references, without implying an endorsement |
| 8 | Research-led links | Package the Australian trial access report with reproducible methods, limitations, useful summary and shareable charts; identify relevant organisations for feedback | ⬜ Next | Publish a substantive, attributable report update; track independently verified references and referral sources. No paid links or mass outreach |
| 9 | Snippet and conversion improvements | Once Search Console has settled data, select relevant queries/pages (initially positions 4–15) for titles, direct answers, accessibility and performance improvements | ⏳ Awaiting data | Baseline plus one measured change per page; compare like-for-like periods. Retain clear patient next steps and assess page usefulness |
| 10 | Privacy-safe measurement | Validate the existing consent gate and agree aggregate-only landing/quiz/shortlist metrics before introducing measurement beyond the public home | ⏳ Privacy review | Consent, isolation, data minimisation and deletion are tested. No patient inputs, conditions, IDs, personal URLs or saved studies in analytics or public logs |
| 11 | Deeper trial and location content | Consider additional public study summaries and state/hospital coverage only where verified information and patient need justify expansion | ⏳ Review/data clearance | Stable source IDs, dates, accurate location and status distinctions; clinical/data-owner approval where needed. No thin suburb pages or individual eligibility/availability claims |
| 12 | 90-day growth review | Review outcomes against the scorecard and prioritise the best-performing useful topics; stop ineffective or duplicate work | ⬜ Later | Evidence-based plan for the next quarter |

## Indexing queue — inspected 19 December 2026

| Public URL | GSC coverage state | Priority |
| --- | --- | --- |
| [Melanoma clinical trials](https://trialwise.com.au/melanoma-clinical-trials/) | Discovered — currently not indexed | High |
| [Recurrent glioblastoma trials](https://trialwise.com.au/recurrent-glioblastoma-trials/) | URL is unknown to Google | High |
| [Interstate cancer trials](https://trialwise.com.au/interstate-cancer-trials/) | Discovered — currently not indexed | High |
| [Melanoma or skin cancer trials](https://trialwise.com.au/melanoma-or-skin-cancer-trials/) | URL is unknown to Google | High |
| [Leukaemia clinical trials](https://trialwise.com.au/leukaemia-clinical-trials/) | URL is unknown to Google | Medium |
| [Lymphoma clinical trials](https://trialwise.com.au/lymphoma-clinical-trials/) | Discovered — currently not indexed | Medium |
| [Concierge preview](https://trialwise.com.au/concierge/) | Discovered — currently not indexed | Lower; keep coming-soon status clear |

GSC Wizard last checked at 19:59 Sydney on 19 Dec. The tracker shows seven known gaps, four indexed pages (home, bowel, brain and breast) and 16 awaiting a first tracker check. All four indexed pages were already in the 20/27 baseline. No newly indexed URL was established. No technical crawl blocker was found in the live HTML, response headers or robots file. All are linked from other public pages and included in the sitemap. GSC Wizard now monitors all 27 sitemap URLs automatically; pending tracker checks are not indexing failures. The owner reported requesting indexing for priority pages. Await observed results. The connected domain property remains readable via GSC Wizard. All links in the indexing queue refer to the public Trialwise domain. Indexing is an observed search state, not a traffic or ranking claim. The dashboard was separately inspected and is unknown to Google; it is outside the public sitemap denominator. Recheck gaps after crawl or meaningful changes; avoid repeated requests for unchanged URLs.

## Growth scorecard

| Metric | Baseline (19 Dec 2026) | Target / next measurement |
| --- | --- | --- |
| Sitemap submitted URLs | 27, 0 errors, 0 warnings | Keep sitemap and public guide index consistent |
| Verified indexed public URLs | 20/27 (74.1%) | Investigate all seven remaining URLs; aim for all appropriate public canonical pages |
| Indexed URLs with matching Google canonical | 20/20 | Maintain canonical consistency |
| Australian organic clicks, impressions, CTR, position | Unknown — API returned no daily rows and no settled-through date for 19 Nov–16 Dec 2026 | Compare settled Australian non-brand 28-day windows once reliable data exists |
| AI citation rate / factual accuracy | [Google AI Overviews baseline](ai-citation-scorecard.md): 0/6 non-brand citations and 0/1 brand citations; the brand answer conflated unrelated companies. One Perplexity attempt blocked before answer | Repeat identical seven prompts weekly; extend to remaining questions and other accessible surfaces |
| AI referrals | GA4 linked property reported no sessions for 19 Nov–16 Dec 2026; no reliable referral baseline | Monitor identifiable AI referrals separately from citations |
| Approved clinical review | Pending | Priority guides reviewed and corrections logged |
| Partner installations / earned references | Two previews shipped; live external installations and earned references unverified | Count only verified external placements |
| Useful patient actions | Unmeasured here | Privacy-approved aggregate measurement only |

## Update rules

- Update this tracker when a material item ships, its status changes or new verified evidence arrives. Add the date, affected URL or commit, test outcome and next step. Record substantive progress, not repetitive hourly checks.
- Weekly: refresh indexing and AI benchmark evidence; when settled search data exists, compare equal 28-day windows. Use the [keyword map](keyword-map.csv) for question rotation and the [benchmark](discovery-benchmark.csv) for fixed prompts and the [observations](ai-citation-observations.csv) plus [scorecard](ai-citation-scorecard.md) for AI results.
- Confirm release status and live behaviour before marking a change shipped. Use the current main head, avoid overlapping deployments and preserve unrelated work.
- Keep this file operational and aggregate. Never log patient inputs, identities, private contact data, saved studies or unverified clinical claims. Do not infer site vacancies, eligibility or citation/ranking performance. Do not alter study facts or verification dates as part of growth work.

## Change log

| Date | Material change / evidence | Next step |
| --- | --- | --- |
| 19 Dec 2026 | Initial tracker created from repository, live URL checks and connected Search Console. Google inspected all 27 public URLs individually: 20 indexed, 7 unindexed, with no canonical conflicts among indexed pages. | Start with the indexing queue and the first AI benchmark; seek clinical and partner review. |
| 19 Dec 2026 | Re-inspected the seven indexing gaps, verified HTTP → HTTPS and www → apex sample redirects, and enabled the indexing tracker for 27 canonical URLs. Established the first seven-prompt Google AI Overview baseline (0/7 expected-page citations; branded query conflated unrelated companies). Added repeatable AI scorecard and clarified the Australian Concierge identity in metadata, visible copy and reader guidance. All seven gap pages passed 360px checks; applicable discovery and mobile tests passed locally. | Wait for crawl; request indexing with the correct owner account if available. Compare the same AI prompts after the next weekly run. |
| 19 Dec 2026 | Prepared and locally tested direct visit-planning links in the [interstate guide](https://trialwise.com.au/interstate-cancer-trials/) and [cost guide](https://trialwise.com.au/cancer-clinical-trial-costs/), pointing to the report's jurisdiction-by-jurisdiction travel scheme directory and appointment checklist. Added the same paths to [llms.txt](https://trialwise.com.au/llms.txt), citation metadata matching visible source links, and public privacy/corrections links. 29 unit tests and 10 browser tests passed, including keyboard navigation at 320/390px. | ✅ Shipped / verified: CONTENT DEPTH, [407ebdd](https://github.com/theRepublicus/trialwise/commit/407ebdd8aaa94aaeab9148cdb2983dd214215e04), [Pages run 50454819711](https://github.com/theRepublicus/trialwise/actions/runs/50454819711). Subsequent cycle checked 44 live URL/crawler combinations (all passed, including all 27 canonical sitemap URLs and new links). No ranking or citation result inferred. |
| 19 Dec 2026 | TOOL USEFULNESS — [public hospital directory](https://trialwise.com.au/cancer-trial-hospitals/) appointment list. Baseline browser print hid every filtered row; no no-login list existed. New keyboard-selectable study/state rows retain original sources, status and checked dates, can be removed or printed together, and clear on reload without storage or new requests. The normal print view retains filtered rows. [Australian Clinical Trials planning resource](https://www.australianclinicaltrials.gov.au/participants/what-you-should-know) and the existing appointment checklist are linked. 29 unit and 11 applicable browser tests passed, including 320/390px, keyboard, print, no-JS fallback and privacy; A4 PDF checked. Public trial feeds, facts and dates unchanged. | ✅ Verified [aa6b58f](https://github.com/theRepublicus/trialwise/commit/aa6b58fd7660815588ac9d6db4e3521880006555), [Pages 50459238122](https://github.com/theRepublicus/trialwise/actions/runs/50459238122). Live directory and assets rechecked on the subsequent release. |
| 19 Dec 2026 | TOOL USEFULNESS · [Observatory](https://trialwise.com.au/australian-clinical-trials-report/#observatory) compares the dated sample across eight jurisdictions. The [home finder](https://trialwise.com.au/) and all 16 cancer guides now use study-index.json for guided search. Legacy account demo stays separate. Local tests compare counts and source URLs to the two datasets. | ✅ Verified [c4db082](https://github.com/theRepublicus/trialwise/commit/c4db082dce37d90213df6183c0f5f398e96d04f2), [Pages 50464480492](https://github.com/theRepublicus/trialwise/actions/runs/50464480492). 51 live URL and crawler checks passed, including 27 self-canonical sitemap pages, report and finder assets. Browser tests on matching files verified counts, source URLs and widening an empty search. |
| 19 Dec 2026 | CONTENT DEPTH — [Cancer Research Tracker](https://trialwise.com.au/cancer-clinical-trials/#research-tracker) unifies the existing guide summaries with original sources and a [CSV](https://trialwise.com.au/cancer-clinical-trials/research.csv). All 32 issue months checked against PubMed ESummary pubdate (30) or Crossref published-print (2). The sample covers the 16 guides only. Separate guide preparation from journal issue, online publication, clinical review and recruitment. Regenerate with `python3 scripts/research_tracker.py`. | ✅ Verified on [Pages](https://github.com/theRepublicus/trialwise/actions/runs/50470511169). 30 unit and 15 browser tests passed on the candidate, including every filter at 320/390px, keyboard navigation, script fallback, no filter requests or storage, source anchors and reproducible CSV. Next up is Hospital Trial Directory evidence. |
| 19 Dec 2026 | TOOL USEFULNESS · [Find and compare](https://trialwise.com.au/australian-clinical-trials-report/#observatory) brings all 32 public listings into the Observatory, including six outside the 26-study map. Compare two records across filters, open original sources and print. No new study facts or verification dates. 30 unit tests and 15 browser tests passed. Checked A4 output, keyboard access, 320px layout and no selection requests or storage. | Prepared for deployment. Verify live files. Next audit hospital aliases and source attribution. No new ANZCTR export was present in data/raw. |
