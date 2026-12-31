import json
import unittest
from pathlib import Path
from scripts.teletrial_networks import render_panel, START, END, NAV, SCRIPT, render_finder_case, CASE_START, CASE_END, CASE_LINK

SITE = Path(__file__).resolve().parents[2] / 'site'


class TeletrialNetworks(unittest.TestCase):
    def test_documented_clusters_are_separate_and_reproducible(self):
        folder = SITE / 'cancer-trial-hospitals'
        evidence = json.loads((folder / 'teletrial-networks.json').read_text())
        self.assertEqual(evidence['reviewedOn'], '2026-12-24')
        self.assertEqual(evidence['networkSource'], 'https://gicancer.org.au/health-professionals/teletrial-model/')
        studies = evidence['studies']
        self.assertEqual({s['name']: sum(len(c['satellites']) for c in s['clusters']) for s in studies},
                         {'ASCEND':1, 'ASCOLT':1, 'MONARCC':3, 'RENO':1, 'RESOLUTE':6, 'STOPNET':6})
        self.assertEqual(sum(len(s['clusters']) for s in studies), 10)
        self.assertEqual([s['name'] for s in studies if s['sourceStatus']=='Open'], ['STOPNET'])
        self.assertEqual(next(s for s in studies if s['name']=='RENO')['sourceStatus'], 'Conflicting labels on study page')
        finder = json.loads((SITE/'study-index.json').read_text())['studies']
        for study in studies:
            self.assertFalse(any(study['name'].casefold() in row['name'].casefold() for row in finder))
            self.assertTrue(study['studySource'].startswith('https://gicancer.org.au/clinical-trial/'))
        html = (folder/'index.html').read_text()
        self.assertEqual(html[html.index(START):html.index(END)+len(END)], render_panel(evidence))
        self.assertIn(NAV, html)
        self.assertIn(SCRIPT, html)
        self.assertIn('Local availability and visit arrangements are unconfirmed', html)
        self.assertIn('teletrial-network', (SITE/'llms.txt').read_text())
        self.assertNotIn('teletrial-network', (SITE/'sitemap.xml').read_text())

    def test_socrates_historical_example_matches_exact_finder_id(self):
        evidence = json.loads((SITE/'cancer-trial-hospitals/teletrial-networks.json').read_text())
        case, = evidence['finderEvidence']
        self.assertEqual(case['studyId'], 'ACTRN12621001444875')
        self.assertEqual(case['sourcePublishedOn'], '2025-07-30')
        self.assertEqual(case['sourceReviewedOn'], '2026-12-25')
        self.assertEqual(case['sourceURL'], 'https://clinicaltrialsalliance.org.au/resource/teletrial-insights-socrates-trial/')
        self.assertEqual(case['primary'], {'name':'Flinders Medical Centre','state':'SA'})
        self.assertEqual(case['satellite'], {'name':'Royal Darwin Hospital','state':'NT'})
        finder = json.loads((SITE/'study-index.json').read_text())['studies']
        study, = [row for row in finder if row['id']==case['studyId']]
        self.assertEqual(case['studySource'], study['sourceURL'])
        self.assertNotIn(case['primary']['name'], str(study['sites']))
        self.assertNotIn(case['satellite']['name'], str(study['sites']))
        self.assertTrue(all(site['availability']=='unconfirmed' for site in study['sites']))
        page = (SITE/'liver-cancer-clinical-trials/index.html').read_text()
        self.assertEqual(page[page.index(CASE_START):page.index(CASE_END)+len(CASE_END)], render_finder_case(case))
        self.assertIn(CASE_LINK, page[page.index('id="actrn12621001444875"'):page.index('id="actrn12623000762651"')])
        self.assertIn(case['citationURL'], (SITE/'cancer-trial-hospitals/index.html').read_text())
        self.assertIn(case['citationURL'], (SITE/'llms.txt').read_text())

    def test_historical_card_links_are_exact_id_and_repeatable(self):
        import re
        import tempfile
        import shutil
        from scripts.teletrial_networks import build_card_links, finder_evidence_links, render_card_evidence, render_directory_evidence
        folder = SITE/'cancer-trial-hospitals'
        data = json.loads((folder/'teletrial-networks.json').read_text())
        case, = data['finderEvidence']
        links = finder_evidence_links(data)
        self.assertEqual(list(links), [case['studyId']])
        self.assertEqual(links[case['studyId']]['url'], case['citationURL'])
        html = (folder/'index.html').read_text()
        js = (SITE/'study-briefs.js').read_text()
        self.assertIn(render_card_evidence(data), js)
        listing_rows = re.findall(r'<article[^>]*id="([^"]+)"[^>]*>(.*?)</article>', html, re.S)
        actual = [i for i, row in listing_rows if 'class="teletrial-evidence"' in row]
        index = json.loads((SITE/'trial-sites.json').read_text())['records']
        exact = [row for row in index if row['trialId'] == case['studyId']]
        self.assertCountEqual(actual, [row['link'].split('#')[1] for row in exact])
        for row in exact:
            body = dict(listing_rows)[row['link'].split('#')[1]]
            self.assertIn(render_directory_evidence(links[case['studyId']]), body)
            self.assertIn(row['source'], body)
            self.assertNotIn(case['satellite']['name'], body)
            self.assertNotIn(case['primary']['name'], body)
            self.assertIn('Current local arrangements unconfirmed.', body)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            shutil.copy(SITE/'study-briefs.js', out)
            self.assertEqual(html, build_card_links(out, html, data))
            self.assertEqual(js, (out/'study-briefs.js').read_text())
