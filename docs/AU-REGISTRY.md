# Australian study candidate database

Run `python3 scripts/au_registry.py /tmp/new-snapshot.sqlite` with a fresh destination outside the website. No third-party dependencies. Keep each snapshot separate. No automated publishing. Run tests from the repo root with `python3 -m unittest discover -s tests/python -p test_au_registry.py`.

The snapshot table stores the exact ClinicalTrials.gov API v2 query, data timestamp, build time and result count. The search covers all statuses and uses an Australian location plus broad condition keywords. It can include screening, observational, expanded access and non-cancer records and miss relevant studies. It excludes records only present in ANZCTR. Review before use. Source terms: https://clinicaltrials.gov/about-site/terms-conditions

Count unique IDs separately from location rows. Do not infer hospitals from postcodes, deduplicate by name alone, or interpret a missing location status as recruiting. The recruiting_candidates view requires both the study and Australian location to say RECRUITING. It does not establish eligibility, available places or a hospital confirmation. Source position is only meaningful within one snapshot.

```sql
SELECT study_type, count(DISTINCT id) AS studies, count(*) AS location_rows
FROM recruiting_candidates GROUP BY study_type;
```

Next: reconcile the Australian export using explicit cross-registry IDs, checking parent/substudy relationships manually. Preserve registry processing dates separately. Verify site names and conflicting statuses before adding any patient-facing records.
