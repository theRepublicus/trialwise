import unittest
import json
from pathlib import Path


SITE = Path(__file__).resolve().parents[2] / "site"


class PublicEntrypoints(unittest.TestCase):
    def test_public_catalogue(self):
        from scripts.public_index import make, reader_text
        data=make(SITE)
        body=(SITE/'llms-full.txt').read_text()
        self.assertEqual(body,reader_text(data))
        self.assertIn(data['indexURL'].replace('study-index.json','llms-full.txt'),(SITE/'llms.txt').read_text())
        self.assertEqual(body.count('### '),data['studyCount'])
        for row in data['studies']:
            block=body.split('### '+row['id']+' | ',1)[1].split('### ',1)[0]
            for key in ('sourceURL','citationURL','listingChecked','studyStatus'):
                self.assertIn(row[key],block)
            self.assertIn('eligibility are unconfirmed',block)
            for place in row['sites']:
                self.assertIn(place['name'],block)

    def test_browse_before_finder(self):
        for slug in json.loads((SITE/'cancer-research.json').read_text())['pages']:
            with self.subTest(slug=slug):
                page=(SITE/(slug+'-clinical-trials')/'index.html').read_text()
                self.assertLess(page.index('id="studies"'),page.index('data-finder='))
                self.assertIn('../finder.js',page)
                self.assertNotIn('fictional answers only',page)
                self.assertNotIn('../my-trials/#'+slug,page)
                for section in ('privacy','corrections'):
                    self.assertIn('how-trialwise-works/#'+section,page.split('<footer')[-1])
        home=(SITE/'index.html').read_text()
        self.assertLess(home.index('id="quick-find"'),home.index('id=pick'))
        self.assertNotIn('startQuiz(',home)
        from scripts.public_index import make
        index=json.loads((SITE/'study-index.json').read_text())
        self.assertEqual(index,make(SITE))
        for study in index['studies']:
            self.assertTrue(study['citationURL'].startswith('https://trialwise.com.au/'))
            self.assertTrue(study['sourceURL'].startswith('https://'))
        self.assertIn('href="./find-trials/"',home)
        self.assertIn('../find-trials/',(SITE/'demo/index.html').read_text())
        for route in ['my-trials','find-trials']:
            page=(SITE/route/'index.html').read_text()
            self.assertNotIn('examples.js',page)
            self.assertNotIn('patient.js',page)
            self.assertNotIn('fictional answers only',page)
        self.assertIn('../study-index.json',(SITE/'find-trials/search.js').read_text())

    def test_brain_selector_targets_public_guide(self):
        source = (SITE / "index.html").read_text()
        self.assertIn(
            '<option value="./brain-cancer-clinical-trials/">Brain cancer</option>',
            source,
        )
        self.assertNotIn(
            '<option value="./my-trials/#brain-cancer">Brain cancer</option>',
            source,
        )

    def test_shared_demo_password_is_not_promoted(self):
        for relative_path in ["index.html", "how-trialwise-works/index.html"]:
            source = (SITE / relative_path).read_text()
            self.assertNotIn("password “test”", source)
            self.assertNotIn("test demo", source.lower())


if __name__ == "__main__":
    unittest.main()
