# AI citation tracking

Purpose: measure whether real search-enabled AI answers cite relevant Trialwise Australia pages and attribute facts accurately. Search visibility, citations and referral sessions are separate measures.

## Fixed weekly cohort

Use the exact prompts and matching expected URLs in [discovery-benchmark.csv](discovery-benchmark.csv). The first fixed cohort covers the seven indexing gaps (melanoma, recurrent glioblastoma, interstate trials, BCC vs melanoma, leukaemia, lymphoma and branded Concierge). Add the remaining 17 prompts as capacity allows, and compare the same cohort and surface across weeks. Keep branded and non-branded results separate.

1. Open a fresh independent search session for each question, in Australian English with Australia search locale where available. Do not include Trialwise in a non-brand question or prime the assistant with a target URL.
2. Start with Google AI Overviews; expand the entire answer and all related sources. Keep Google AI Mode, ChatGPT Search and Perplexity Search separate by surface. A source-list link counts only if it belongs to the actual AI answer, never ordinary web results or an advertisement.
3. Append an observation to [ai-citation-observations.csv](ai-citation-observations.csv) for each attempted question. For a completed answer, record the actual Trialwise URLs (semicolon-separated, blank if absent), correct page cited yes/no, attribution accuracy, observed visible source domains (a representative subset is fine), and a public reproducible search URL. Use `no_answer` if the surface completes without an AI answer; `blocked` if sign-in/access/rate limiting prevents observation. No invented answers or results.
4. Check a cited Trialwise claim against the public page and original source where applicable. Mark attribution `accurate`, `incorrect`, `unknown` or `not_applicable`; the latter is used if there is no Trialwise-specific claim. Record misleading status, vacancy, eligibility or brand identity claims for review; never change medical facts or dates from an AI answer.
5. Regenerate the [scorecard](ai-citation-scorecard.md) with `python3 scripts/score_ai_citations.py` and update [the growth tracker](GROWTH-TRACKER.md) together. Run at most once per Sydney calendar week per prompt and surface; do not overwrite previous observations or count blocked sessions as uncited answers.
6. Use only public fictional questions; no personal data, user prompts, session IDs, cookies, signed-in URLs, analytics identifiers or raw profile details in the repository. Do not share full AI answer transcripts. Public search URLs can reproduce the question but do not guarantee identical responses. Record the date and configuration.

## Metrics and limits

- Answer coverage = completed AI answers / observable attempts (answers plus completed searches without an AI answer).
- Expected-page citation rate = completed answers citing the correct Trialwise canonical URL or its fragment / completed AI answers.
- Any Trialwise citation rate = completed answers with any genuine `trialwise.com.au` cited URL / completed AI answers.
- Attribution accuracy = accurate Trialwise-specific attributions / attributions marked accurate or incorrect. Unknown or not-applicable rows do not enter the accuracy denominator. Brand confusion counts as incorrect attribution even without a Trialwise URL.
- Blocked tests are logged separately and excluded from the rate denominator. Report unknown when there is no denominator. Referrals from identifiable AI assistants in GA4 are a separate aggregate signal; Google AI Overviews and AI Mode do not have distinct referrers in GA4.

19 December 2026 baseline: actual Google Search AI Overviews were observed on all seven prompts with AU locale. The first six non-brand answers and the brand answer did not cite Trialwise Australia. The brand question confused the Australian site with unrelated businesses. Perplexity prompted for sign-in before showing an answer, so that attempt is blocked. Google results can change and a small sample does not establish general market share.
