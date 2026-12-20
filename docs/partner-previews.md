# Breast cancer partner previews

The [installation page](https://trialwise.com.au/partners/) provides standalone links, live previews and iframe code for So Brave and MBC Action Australia. These are unlisted public examples. Partner sites choose when to install the iframe.

## Data and review

Both previews use the public study-index.json file. The groups in site/partners/finder.js explicitly allow ROSALIE and BREnnA by ID. Review the study focus labels against the original sources before adding an ID or changing a category. The advanced filter does not confirm metastatic cohort availability. Never infer vacancies from a listed location. No user answers, saved lists or contact information should pass to the embedding site.

## If the finder cannot load

Each standalone and embedded page includes [ROSALIE at Breast Cancer Trials](https://www.breastcancertrials.org.au/trials/rosalie/) and [BREnnA at ANZCTR](https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=25020&isClinicalTrial=True). The latter points directly to the registration record for NCT07413939. These links stay visible until results render successfully. Keep the four HTML lists in sync when the two approved study IDs change. Confirm each original record and keep the guide link outside the iframe for sites that block frames entirely.

## Logos

- So Brave logo from the [organisation’s fundraising page](https://so-brave-general-appeal.raiselysite.com/), stored locally as sobrave.png.
- MBC Action Australia logo from the [organisation’s website](https://www.mbcaction.org.au/), stored locally as mbcaction.png.

Use the logos only for the approved previews. Keep the Trialwise attribution, privacy and corrections links, and the reminder to confirm eligibility with the study team.

## Testing

Run node --test partners.test.mjs partner-install.test.mjs from tests/e2e with its dependencies and browser installed. Check the live standalone pages and the embedded previews on a narrow screen. Test that saved items clear on reload and that an empty result offers a broader search.

## Review before publishing

Use the [printable checklist](https://trialwise.com.au/partners/#review) on the proposed host page. The supplied block puts a plain breast cancer guide link outside and before the frame. Keep that link when editing the block. If the host strips the frame or its content security policy disallows it, use a standalone link instead of weakening site protections.

- Test with a fictional selection. Check the visible Trialwise attribution, initial study focus and access to the original source, privacy and corrections. Filters and saves are temporary. A separate page opens a fresh finder.
- Use a labelled frame and test keyboard entry and exit in both directions. See [W3C H64](https://www.w3.org/WAI/WCAG22/Techniques/html/H64) and [No Keyboard Trap](https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html).
- The [iframe referrer policy](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#referrerpolicy) controls what the host sends when loading the frame. Static files and the public index still load from Trialwise. Confirm that the host adds no tracking parameters, event listeners that capture member choices or session replay.
- For a deployment review record only the public URL, date, browser, viewport, check that failed and any public study ID involved. Do not capture member sessions. A test frame is not evidence of an external installation, referral or endorsement.

Run both partner suites from tests/e2e with `node --test partners.test.mjs partner-install.test.mjs`. The second suite mounts the copied HTML on a separate fixture origin and tests a blocked frame. It never publishes to another site.
