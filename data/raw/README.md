# ANZCTR export drop folder

ANZCTR (anzctr.org.au) has no public API and blocks automated access, so Trialwise uses its built-in XML download instead.

1. Go to https://www.anzctr.org.au/TrialSearch.aspx and open **Advanced search**.
2. Set **Recruitment status** to Recruiting and Not yet recruiting, **Country of recruitment** to Australia and **Condition category** to Cancer. Then search.
3. Choose **Download all results** as XML. You'll get a `.zip`.
4. Delete the old export in this folder, add the new `.zip`, then commit and push.

The Pages build converts it with `scripts/anzctr_import.py`. The date of your commit becomes the "checked" date shown on each ANZCTR trial. Refresh monthly: listings get a warning once the copy is more than a month old, and their contact details are hidden after 2 months.
