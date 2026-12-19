# Breast cancer partner previews

The [installation page](https://trialwise.com.au/partners/) provides standalone links, live previews and iframe code for So Brave and MBC Action Australia. These are unlisted public examples. Partner sites choose when to install the iframe.

## Data and review

Both previews use the public study-index.json file. The groups in site/partners/finder.js explicitly allow ROSALIE and BREnnA by ID. Review the study focus labels against the original sources before adding an ID or changing a category. The advanced filter does not confirm metastatic cohort availability. Never infer vacancies from a listed location. No user answers, saved lists or contact information should pass to the embedding site.

## Logos

- So Brave logo from the [organisation’s fundraising page](https://so-brave-general-appeal.raiselysite.com/), stored locally as sobrave.png.
- MBC Action Australia logo from the [organisation’s website](https://www.mbcaction.org.au/), stored locally as mbcaction.png.

Use the logos only for the approved previews. Keep the Trialwise attribution, privacy and corrections links, and the reminder to confirm eligibility with the study team.

## Testing

Run node --test partners.test.mjs from tests/e2e with its dependencies and browser installed. Check the live standalone pages and the embedded previews on a narrow screen. Test that saved items clear on reload and that an empty result offers a broader search.
