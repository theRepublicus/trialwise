# Trialwise Australia | Search and AI discovery

## Release checks

The public site has a homepage, 16 condition pages and a Concierge preview. Keep them available without JavaScript or sign-in. Use one canonical URL per public page. The quiz, profiles, saved studies and any future private API must stay out of search results. Personalised profiles and answers must never appear in metadata, logs, analytics events or public markup.

- Submit [the sitemap](https://therepublicus.github.io/trialwise/sitemap.xml) in Google Search Console and Bing Webmaster Tools after verifying site ownership. Inspect the homepage, one cancer page and Concierge. Check indexing again after a week.
- Verify HTTP 200 responses, visible text, canonical URLs, mobile layouts and crawlable links. Validate breadcrumbs with the Google Rich Results Test. Search engines decide whether to index, cite or display enhanced results.
- Check crawler access at the host root. GitHub project pages cannot control the host’s root robots.txt from /trialwise/. On a dedicated domain, allow Googlebot, Bingbot and OAI-SearchBot on public pages. Decide GPTBot training access separately. Do not publish private information on the assumption that a crawler rule protects it.
- When moving to trialwise.com.au, update canonical URLs, social metadata, schema, links and the sitemap together. Configure permanent redirects and verify the new property. Do not operate two competing copies.

## First content sprint

| Patient question | Page to improve | Evidence and next step |
| --- | --- | --- |
| How do I find an Australian cancer trial? | Homepage | Describe search scope, who confirms eligibility, what to bring and how to start. |
| Are there trials for recurrent glioblastoma? | Brain cancer | Explain recurrence and IDH in plain language. Link to a reviewed study summary and the relevant quiz. |
| What’s the difference between melanoma and other skin cancer trials? | Melanoma and skin cancer | Explain pathology terms separately, cross-link the two pages and provide a question for the care team. |
| Can I join a trial interstate? | New travel guide | Explain questions about visits, travel costs and remote follow-up. Verify every claim with hospital or state sources. |
| Is a particular hospital recruiting? | Future public study pages | Show a registry ID, named hospitals, direct public contacts, last confirmation and a source. Distinguish site status from study status. Never infer open places. |

Start with questions that families actually ask. Give a short direct answer before the quiz. Avoid publishing near-identical city or subtype pages. Only create a page when there is enough verified local information to answer the question independently.

## Editorial and engineering controls

1. Assign an oncology reviewer and a patient editor. Display actual names, qualifications, sources, review dates, correction routes and conflicts only after review. Publish a plain-language explanation of matching and its limits.
2. Generate public summaries from reviewed records with a stable study ID. Keep public source data separate from browser accounts. Mark conflicting or stale records for review and show “Check with team”. Do not imply that study availability is confirmed by a recruitment label.
3. Keep structured data consistent with visible text. Add distinct author or study markup only when its evidence is visible on that page. No special AI file or markup guarantees inclusion.
4. Test weekly with a fixed set of Australian questions across Google, Bing and ChatGPT search. Record the date, cited URL, whether eligibility and site status were described accurately, and any missing evidence. Use hypothetical scenarios only.
5. Establish a four-week baseline for indexed public pages, non-brand clicks, quiz starts, completion and source citations. Compare monthly. Keep measurement aggregate, avoid third-party pixels on medical pages and never join search terms to patient accounts.

## Primary guidance

- [Google Search and AI features](https://developers.google.com/search/docs/appearance/ai-features)
- [Google helpful, reliable content](https://developers.google.com/search/docs/fundamentals/creating-helpful-content)
- [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [OpenAI crawler controls](https://developers.openai.com/api/docs/bots)
