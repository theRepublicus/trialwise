import json
import re
import unittest
from datetime import date
from pathlib import Path

SITE = Path(__file__).resolve().parents[2]/'site'


class RefreshLabels(unittest.TestCase):
    def test_report_snapshot(self):
        folder = SITE/'australian-clinical-trials-report'
        day = date.fromisoformat(json.loads((folder/'snapshot.json').read_text())['date'])
        html = (folder/'index.html').read_text()
        stamp = f'<time datetime="{day}">{day:%d %b %Y}</time>'
        self.assertIn('Report snapshot · '+stamp, html)
        for key in ('map','report','postcode','pipeline'):
            section = html.split(f'<section id="{key}">')[1].split('</section>')[0]
            self.assertIn('Study snapshot · '+stamp,section)

    def test_directory_bounds(self):
        days = sorted({r['listingChecked'] for r in json.loads((SITE/'trial-sites.json').read_text())['records']})
        html = (SITE/'cancer-trial-hospitals/index.html').read_text()
        bar = html.split('class="tw-refresh">')[1].split('</div>')[0]
        self.assertEqual(re.findall(r'datetime="([^"]+)"',bar),sorted(set(days[:1]+days[-1:])))

    def test_public_listing_dates(self):
        for slug,page in json.loads((SITE/'cancer-research.json').read_text())['pages'].items():
            html = (SITE/(slug+'-clinical-trials')/'index.html').read_text()
            checked = date.fromisoformat(page['checked'])
            self.assertIn(f'Listings checked {checked.day} {checked:%B %Y}', html)
