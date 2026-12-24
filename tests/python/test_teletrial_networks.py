import json
import unittest
from pathlib import Path
from scripts.teletrial_networks import render_panel, START, END, NAV, SCRIPT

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
