# Data model, consent and go-live gates

## Proposed logical data contracts (future production; mock in memory now)
- PatientProfile: id, condition code, region, optional stage/spread and recurrence separately, treatment status/history, age range, optional subtype/biomarker answers with source/self-reported, updatedAt; unknown/declined separate.
- Study: registry ID(s), source URL, title, structured conditions/intervention, study type, global status, recordUpdatedAt, retrievedAt, provenance; locations array {siteId, facility, city, state, status, statusSource, siteVerifiedAt nullable}; raw criteria and reviewed summary version.
- SavedStudy: owner ID, study ID, savedAt, saved global + site status snapshot, last successful check, check outcome, appointmentSelected, optional patient-entered state. Support case uses distinct owner scope.
- ConsentEvent: subject ID, purpose (service alert / sponsor health-profile use / sponsor communication / study-specific referral), channel, affirmative action, notice version, timestamp, status, withdrawal timestamp. Contact verification separate. No implied consent from registration or previous permissions.
- UpdateEvent: type, study/site ID, version, timestamp, source, relevance reason, read/dismissed state, dedup key. Do not create new event from routine polling without change.
- Campaign: sponsor, registry ID, verified sites, approved recruitment text, approval reference/version/expiry, audience specification with reviewed criteria, internal reviewer, status, suppression policy. Report aggregate only.
- Delegation: patient ID, delegate ID, scope, consent/authority, expiry, revocation; never share by guessing a patient identifier.

## Consent gating
Default all marketing/alert choices off. Account use and organic search independent. Ordinary email/SMS permissions separate. Sponsor health-profile use permission separate from ordinary service, with explicit purpose and no identity disclosure; sponsor email and SMS consent individually required as well. Frequency, pause and unsubscribe clear. Study-specific referral requires separate explanation of recipient, fields, purpose, affirmative consent. Do not send an invitation based on inferred consent. Demo must not collect real emails, phones or medical data; use example addresses/disabled external actions.

Future dispatch pseudocode:
1. Check verified contact, account active, channel consent and purpose consent, pause, unsubscribe and suppression.
2. For sponsored events additionally require campaign approved and within expiry, verified local recruiting site, explicit sponsor health-profile use consent and channel-specific sponsor consent; suppress uncertain criteria if material. Recheck all at send time (including queued jobs).
3. Deduplicate by event/profile/channel; cap frequency, avoid repeated pressure. Log decision without diagnosis or raw contact in general logs.
4. Use generic notification content; link to authenticated inbox. Honour opt-out promptly, no sign-in required for unsubscribe; suppress immediately as product policy. Withdrawal cancels pending sends; retain only legally justified minimal suppression records.

## Production gates — no real activation until completed
- Privacy impact assessment, legal review of Privacy Act/APP applicability and state/territory health privacy rules; verify direct marketing and Spam Act requirements. Define purposes, notice, access/correction, retention/deletion, processor contracts, cross-border data flows, breach response. Design explicit consent for sensitive information.
- Secure auth, verified contacts, encryption in transit/at rest, server-side authorisation, least privilege, session controls, audit events, threat modelling, penetration testing, incident response and deletion test. Never store real health records in localStorage; existing browser profile requires clear disclosure and migration/deletion plan.
- Clinical review of trial summaries, inclusion/exclusion handling, no eligibility/recommendation claims, site accuracy and escalation. Assess software intended purpose under TGA rules; disclaimer is not exemption.
- Verify study and local recruiting sites, sponsor identity and relevant ethics-approved recruitment materials; ensure campaign adheres to approved protocol and applicable TGA advertising restrictions. No investigational product promotion or efficacy promises. Obtain institution/ethics/legal sign-off as applicable.
- No third-party ad trackers, retargeting pixels, customer match, health segments, identifiable sponsor analytics. Aggregate reporting with configurable minimum cell size (proposed start k=20, not a legal safe harbour), suppress small cells and differencing; privacy review.
- Verify SMS sender identity/registration and rules applicable at launch, channel opt-in evidence, sender identification, unsubscribe and suppression, no diagnosis on lock screens. Test withdrawal end-to-end. Review all regulatory sources again at launch.

This is product design and engineering guidance, not legal advice or evidence of compliance.
