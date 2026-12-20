import csv
import unittest
from urllib.parse import urlsplit

from test_discovery import SITE, ROOT, Document


class TravelSupport(unittest.TestCase):
    def test_download_matches_static_directory(self):
        report = 'australian-clinical-trials-report/'
        source = (SITE / report / 'index.html').read_text()
        directory = source.split('<div class="travel">')[1].split('</div>')[0]
        with (SITE / report / 'travel-support.csv').open(newline='') as f:
            rows = list(csv.DictReader(f))
        self.assertEqual([r['home'] for r in rows], 'ACT NSW NT QLD SA TAS VIC WA'.split())
        self.assertEqual([r['official_url'] for r in rows], Document(directory).links)
        self.assertIn('travel-support.csv', Document(source).links)
        self.assertIn(ROOT + report + 'travel-support.csv', (SITE / 'llms.txt').read_text())
        for r in rows:
            help_row = source.split('data-home="' + r['home'] + '"')[1].split('</li>')[0]
            self.assertEqual(Document(help_row).links, [r['help_url']])
            self.assertIn(r['help_label'], help_row)
            self.assertIn(r['help_text'], help_row)
            dest = urlsplit(r['official_url'])
            self.assertEqual(dest.scheme, 'https')
            self.assertTrue(('.' + dest.hostname).endswith('.' + r['home'].lower() + '.gov.au'))
            card = directory.split('href="' + r['official_url'] + '"')[1].split('</a>')[0]
            for key in ['home', 'scheme', 'first_step']:
                self.assertIn(r[key], card)
            self.assertIn('Confirm coverage', r['limitation'])
            self.assertIn(r['source_review'], source.split('Official routes checked')[1].split('</time>')[0])
