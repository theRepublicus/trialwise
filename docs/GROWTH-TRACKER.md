# Trialwise Australia — growth tracker

Last checked: 19 December 2026 (Sydney). Initial baseline source: `main` at [824cc0b](https://github.com/theRepublicus/trialwise/commit/824cc0bad6187acf573036488bb36187fe25fef4), the live public site, and Google Search Console domain property `sc-domain:trialwise.com.au`.

This is the operating roadmap for [the 90-day growth playbook](SEARCH-AND-AI.md). The goal is to help more Australian patients and carers discover relevant cancer research and take an informed next step. Priorities below are proposed execution order, not estimates of search demand.

**Status:** ✅ Shipped / verified · 🟡 In progress / monitoring · ⬜ Next · ⏳ Dependent on data or approval.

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
| [Interstate cancer trials](https://trialwise.com.au/interstate-cancer-trials/) | URL is unknown to Google | High |
| [Melanoma or skin cancer trials](https://trialwise.com.au/melanoma-or-skin-cancer-trials/) | Discovered — currently not indexed | High |
| [Leukaemia clinical trials](https://trialwise.com.au/leukaemia-clinical-trials/) | URL is unknown to Google | Medium |
| [Lymphoma clinical trials](https://trialwise.com.au/lymphoma-clinical-trials/) | URL is unknown to Google | Medium |
| [Concierge preview](https://trialwise.com.au/concierge/) | URL is unknown to Google | Lower; keep coming-soon status clear |

All seven were re-inspected on 19 December and remain unindexed. No technical crawl blocker was found in the live HTML, response headers or robots file. All are linked from other public pages and included in the sitemap. GSC Wizard now monitors all 27 sitemap URLs automatically; pending tracker checks are not indexing failures. The signed-in browser account lacks access to this property, so manual URL Inspection indexing requests have not been submitted. The connected domain property remains readable via GSC Wizard. All links in the indexing queue refer to the public Trialwise domain. Indexing is an observed search state, not a traffic or ranking claim. The dashboard was separately inspected and is unknown to Google; it is outside the public sitemap denominator. Recheck gaps after crawl or meaningful changes; avoid repeated requests for unchanged URLs.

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
| 19 Dec 2026 | Prepared and locally tested direct visit-planning links in the [interstate guide](https://trialwise.com.au/interstate-cancer-trials/) and [cost guide](https://trialwise.com.au/cancer-clinical-trial-costs/), pointing to the report's jurisdiction-by-jurisdiction travel scheme directory and appointment checklist. Added the same paths to [llms.txt](https://trialwise.com.au/llms.txt), citation metadata matching visible source links, and public privacy/corrections links. 29 unit tests and 10 browser tests passed, including keyboard navigation at 320/390px. | Verify this commit's Pages deployment and live links before counting as shipped; review search coverage after Google recrawls. No ranking or citation result inferred. |
