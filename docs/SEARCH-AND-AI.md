# Trialwise Australia | 90-day search and AI discovery plan

18 December 2026 · Working plan for product, engineering, clinical editorial and growth

## Decision

Start with Australian patients and carers who already have a diagnosis and are trying to decide whether a study is worth discussing. A useful visit ends with a shortlist, a question for the oncologist or a concrete next step with a study team. Search demand, referral volume and conversions are currently unmeasured. The order below is an editorial hypothesis, not a keyword-volume ranking.

## What shipped

- The [directory](https://therepublicus.github.io/trialwise/cancer-clinical-trials/) links all 16 cancer pathways and six public guides. A person or crawler can reach them without an account, scripts or a medical profile.
- The [sitemap](https://therepublicus.github.io/trialwise/sitemap.xml) and [JSON directory](https://therepublicus.github.io/trialwise/public-guides.json) list the same 25 public pages. The JSON is optional input for readers and partners. There is no assumption that search engines consume this file. Never expose profiles, study matches or waitlist submissions here.
- The release check in tests/python/test_discovery.py verifies the public link graph, sitemap, schema URLs, canonical tags, sources and separation from the patient dashboard. Keep the public directory and sitemap in sync whenever publishing.
- New articles state who prepared them and link to sources. They have not had independent clinical review. A registry listing cannot establish site-level vacancies or eligibility.

## First 14 days | Establish the baseline

1. Engineering verifies a URL-prefix property for https://therepublicus.github.io/trialwise/ in Search Console and Bing Webmaster Tools. Check the domain owner’s access before using a DNS property. Submit the sitemap once. Check URL inspection for home, directory, brain, melanoma, interstate guide and dashboard. Confirm rendered content, selected canonicals and dashboard exclusion. Record errors before requesting reindexing.
2. Check https://therepublicus.github.io/robots.txt and hosting controls for Googlebot, Bingbot and OAI-SearchBot. A project-folder robots file cannot govern the host. Set GPTBot training policy separately from ChatGPT search. Do not change a shared root on behalf of unrelated projects.
3. Clinical editorial checks the six guides against the cited sources and priority condition pages against current guidance. Document conflicts, limitations and a working correction channel. Only display names, review credentials and dates after actual sign-off. Escalate any misleading eligibility or vacancy claims straight away.
4. Growth runs the benchmark in discovery-benchmark.csv weekly on the same surfaces, in fresh sessions, Australian English, using fictional prompts. Record the source URL and evidence, including when no AI answer appears. Do not submit personal health information. Check search performance reports independently of the benchmark.
5. Product defines privacy-reviewed aggregate counts for landing visits, quiz starts, completions and saves. No analytics scripts were added in this release. Do not log full URLs, hashes, query strings, free text, answers, conditions or patient identifiers. Keep measurement off sensitive pages until consent and data handling have been reviewed. No ad pixels or session replay.

## Days 15–45 | Build useful topic coverage

| Priority | Question | Public answer | Next step |
| --- | --- | --- | --- |
| 1 | Where can I find Australian trials for my diagnosis? | One condition page per cancer, with terminology and questions tailored to that cancer | Start that quiz |
| 2 | Which hospitals accept recurrent glioblastoma? | Check the study group and site separately. Add hospital facts only after confirmation | Bring a question to neuro-oncology |
| 3 | Is this melanoma, BCC or SCC? | Explain the difference in search paths with a pathology example | Choose the appropriate condition page |
| 4 | Can I participate interstate and what will it cost? | Travel, teletrial and expense guides | Request a calendar and written costs |
| 5 | What should I ask about HER2 breast cancer and EGFR lung cancer trials? | Next two briefs for clinical review. Explain the report field and why a study may ask for it | Prepare for an appointment |

Use actual impressions, unanswered questions and feedback to change this order. Avoid duplicated location pages, unsupported promises of the best treatment, automated answers to symptom-diagnosis questions and fabricated endorsements. Public pages should answer one question fully before asking for sign-in.

## Days 46–90 | Earn trust and scale selectively

- Pilot public study summaries only after clinical approval and data-owner clearance. Include a stable study ID, original source, patient group, visit burden, hospital, date confirmed and contact route. Leave personalised matches behind sign-in. Show unverified status when site confirmation is missing or stale. Keep closed studies clearly labelled.
- Offer the travel checklist and plain-language guides to oncology nurses, patient groups, regional clinical trial teams and cancer charities for feedback. Ask for references only if the resources are useful to their patients. Do not buy links or imply partnerships.
- Decide on the permanent domain before wider outreach. Verify ownership of trialwise.com.au and prepare old-to-new redirects, sitemap, metadata and console properties together. Test the migration with fictional profiles. Browser-encrypted accounts belong to the old origin and will not move automatically. Plan secure migration or continued access before redirecting the old dashboard.
- Review at day 90. Expand a topic if it earns relevant queries or accurate citations and helps patients take a next step. Revise pages with impressions but few clicks. Where people start but rarely finish the quiz, improve onboarding before generating additional pages.

## Weekly scorecard

| Metric | Calculation | Decision |
| --- | --- | --- |
| Index coverage | Indexed public canonical pages / submitted public canonical pages | Investigate unexpected exclusions and duplicate canonicals |
| Search reach | Non-brand Australian clicks, impressions and CTR per page over comparable 28-day windows | Compare within query type before changing titles |
| AI citations | Responses citing the expected Trialwise URL / all benchmark responses, by engine | Inspect missing, incorrect and competing sources manually |
| Accuracy | Correctly attributed and factually correct mentions / all mentions reviewed | Flag every unsupported eligibility or opening claim |
| Useful actions | Quiz starts / landing visits, completions / starts, saves / completions | Only after privacy-approved aggregate counts exist |

Report missing data as unknown. Track brand and non-brand prompts separately. A single citation or site search does not establish rank or coverage. Do not promise inclusion, positions or referral growth.

## Official references

- [Google guidance for AI search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
- [Sitemap requirements](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [People-first content and trust](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)
- [OpenAI crawler controls](https://developers.openai.com/api/docs/bots)
