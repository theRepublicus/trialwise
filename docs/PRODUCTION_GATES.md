# Production architecture notes and go-live gates (P3)

**Status: documentation only.** Nothing in this file is switched on. The previews at `#account`, `#dashboard`, `#profile`, `#updates`, `#preferences`, `#support` and `#research` are front-end simulations with fictional data held in memory. They create no accounts, store nothing, send nothing and share nothing. Each capability below needs separate, explicit approval before it is built or activated.

Source requirements: `brief/Trialwise_Implementation_Pack/requirements/05_DATA_CONSENT_SAFETY.md`. This is product and engineering guidance, not legal advice or evidence of compliance.

## What exists today (after this change)

| Area | Today | Data stored | Network |
|---|---|---|---|
| Search | Browser calls ClinicalTrials.gov API v2; ANZCTR copy from `site/data/anzctr.json` built at deploy | Search answers (cancer type, optional spread/treatment, state, postcode) in `localStorage` key `tw.profile.v2` | Only cancer-type query terms and "Australia" are sent |
| Shortlist | Saved in the browser, re-check against ClinicalTrials.gov | Registry records plus save/check dates in `tw.shortlist` | `filter.ids` re-check |
| Hospital photos | Opt-in, per study | Photo lookup cache `tw.sitephotos.v1` | Wikipedia API, only after the visitor clicks |
| Previews | In-memory simulation | **None** | **None** |
| Analytics, ads, pixels | None | None | None |

`localStorage` is not authentication or secure medical storage. The site says so on the shortlist and About pages, and offers a clear control that doesn't need an account. The old on-device "account" (a first name, key `tw.account`) is removed when the page loads.

## Proposed production architecture (not built)

- **Static front end stays independent.** Organic search must keep working without an account, sign-in or consent.
- **Account service:** managed identity provider (passwordless email or passkeys), verified contact details stored separately from the health profile, server-side sessions, step-up re-authentication for sensitive changes.
- **Profile service:** stores the `PatientProfile` contract from 05, with self-reported answers dated and labelled, plus "unknown" and "declined" as distinct values. Encrypted at rest. Australian data residency to be confirmed.
- **Registry ingestion service:** scheduled ClinicalTrials.gov and ANZCTR ingestion, with `Study.locations[].status`, `statusSource` and `siteVerifiedAt` stored separately from overall status. It emits `UpdateEvent`s only when a dedup key (study/site/status/version) changes, never on routine polling.
- **Consent service:** append-only `ConsentEvent` log (purpose × channel, notice version, timestamp, withdrawal). The purposes are ordinary alerts, sponsored health-profile use, sponsored communication and study-specific referral. Nothing is implied from registration.
- **Dispatch service:** implements the send-time checks in 05 (see `dispatchDecision` in the preview for the rule shape). It checks verified contact, channel and purpose consent, pause, unsubscribe and suppression. For sponsored invitations it also checks campaign approval and expiry and a verified local recruiting site. Messages use generic content and link to the authenticated inbox. One-click unsubscribe works without sign-in.
- **Delegation service (carers and clinicians):** `Delegation` records with patient authority, scope, expiry, revocation and audit. A patient is never found by guessing an identifier.
- **Sponsor workspace:** a separate application with separate authentication and roles. It works only with aggregates, with minimum cell size k ≥ 20 (configurable) and differencing protection. There are no exports of people, no contact data and no ranking controls. Campaign states are Draft → Review requested → Approved → Paused/Ended. Approval needs internal reviewer sign-off plus ethics references held on file.
- **Logging:** structured logs that never include diagnosis, biomarker answers or raw contact details. A separate audit log records access to profiles and delegations.

## Go-live gates (all must be met before activation)

1. **Privacy and legal:** privacy impact assessment. Legal review of Privacy Act/APP applicability (including APP 7 for direct marketing with sensitive information), state and territory health privacy law, the Spam Act and ACMA requirements for email and SMS, cross-border disclosures, retention and deletion, processor contracts and breach response.
2. **Security:** threat model, secure authentication, server-side authorisation, encryption in transit and at rest, least privilege, session controls, audit events, penetration test, incident response runbook and a tested end-to-end deletion.
3. **Clinical:** clinical review of plain-English summaries, evidence wording, progressive questions (breast, lung, bowel, prostate, melanoma, pancreatic) and the glossary. Confirm no eligibility or recommendation claims. Assess intended purpose under TGA software rules; a disclaimer is not an exemption.
4. **Registry accuracy:** site-status verification process and escalation, ANZCTR coverage and site-level status, and a duplicate-record policy.
5. **Sponsor recruitment:** verify sponsor identity, ethics-approved recruitment materials and TGA advertising restrictions (no investigational product promotion or efficacy claims). Get institution, ethics and legal sign-off. Keep the funding disclosure on the About page accurate.
6. **Messaging:** SMS sender ID registration, opt-in evidence, sender identification, working unsubscribe and suppression, no diagnosis in previews or on lock screens, and end-to-end withdrawal testing.
7. **Tracking:** no third-party ad trackers, retargeting pixels, customer match or health segments on any health journey. Any analytics must be first-party and aggregate, and covered by a privacy review.
8. **Existing browser data:** a migration and deletion plan for `tw.profile.v2` and `tw.shortlist` before accounts launch. Never silently upload browser data to a server.

## Explicitly not done in this change

No authentication, database, backend, analytics, messaging vendor, credentials, third-party targeting or real sponsor recruitment. The research preview has no send, export or ranking control.
