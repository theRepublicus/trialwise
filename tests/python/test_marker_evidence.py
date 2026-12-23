import csv
import json
import unittest
from urllib.parse import urlsplit

from test_discovery import Document, SITE, ROOT


class MarkerEvidence(unittest.TestCase):
    def test_examples_link_to_the_right_study_guide_and_section(self):
        report = 'australian-clinical-trials-report/'
        source = (SITE / report / 'index.html').read_text()
        doc = Document(source)
        self.assertIn('marker-evidence.csv', doc.links)
        self.assertIn(ROOT + report + 'marker-evidence.csv', (SITE / 'llms.txt').read_text())
        studies = {s['id']: s for s in json.loads((SITE / 'study-index.json').read_text())['studies']}
        with (SITE / report / 'marker-evidence.csv').open(newline='') as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len({r['study_id'] for r in rows}), 7)
        self.assertIn('Ten term references across seven public finder studies', source)
        pair = [r for r in rows if r['term'] in ('MSI-high', 'dMMR')]
        self.assertEqual({r['study_id'] for r in pair}, {'NCT07221357'})
        self.assertEqual({r['term_guide'] for r in pair}, {ROOT + report + '#msi-mmr'})
        self.assertEqual(len({r['reading_context'] for r in pair}), 1)
        self.assertEqual(len({r['team_question'] for r in pair}), 1)
        expected = {
            ('ACTRN12623000096651', 'IDH-mutant'): ('384830', 'Key inclusion criteria'),
            ('NCT07659795', 'KRAS G12D'): ('25142', 'Key inclusion criteria'),
            ('NCT07221357', 'MSI-high'): ('24365', 'Key inclusion criteria'),
            ('NCT07221357', 'dMMR'): ('24365', 'Key inclusion criteria'),
            ('NCT07221357', 'BRAF V600E'): ('24365', 'Key inclusion criteria'),
            ('NCT07070232', 'BRAF'): ('24418', 'Key inclusion criteria'),
            ('NCT06731478', 'HER2'): ('24067', 'Key inclusion criteria'),
            ('NCT07413939', 'HER2'): ('25020', 'Key inclusion criteria'),
            ('NCT07135882', 'EGFR'): ('25153', 'Key exclusion criteria'),
            ('NCT07135882', 'ALK'): ('25153', 'Key exclusion criteria'),
        }
        self.assertCountEqual([(r['study_id'], r['term']) for r in rows], expected.keys())
        for r in rows:
            study, term = studies[r['study_id']], r['term']
            number, section = expected[study['id'], term]
            self.assertEqual(r['study_url'], study['citationURL'])
            self.assertEqual(r['study_name'], study['name'])
            self.assertEqual(r['cancer'], study['cancer'])
            self.assertEqual(r['in_summary'], 'yes' if term.lower() in study['summary'].lower() else 'no')
            self.assertEqual(r['registry_section'], section)
            if study['id'].startswith('ACTRN'):
                self.assertEqual(r['registry_url'], 'https://anzctr.org.au/Trial/Registration/TrialReview.aspx?id=' + number)
                self.assertEqual(r['registry_url'], study['sourceURL'])
            else:
                self.assertEqual(r['registry_url'], 'https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=' + number + '&isClinicalTrial=True')
            anchor = 'marker-' + study['id'].lower()
            self.assertEqual(r['example_url'], ROOT + report + '#' + anchor)
            card = source.split('<article id="' + anchor + '"')[1].split('</article>')[0]
            self.assertIn(section, card)
            self.assertIn(r['team_question'], card)
            if term in ('MSI-high', 'dMMR'):
                self.assertIn(r['reading_context'], card)
                self.assertIn('no known dMMR or MSI-high (MSI-H)', r['reading_context'])
                self.assertEqual(r['sample_date'], '2026-12-20')
                self.assertIn(r['term_guide'], (SITE / 'llms.txt').read_text())
            elif study['id'] == 'NCT06731478':
                self.assertEqual(r['sample_date'], '2026-12-22')
                self.assertIn(r['reading_context'], card)
                self.assertIn('item 4', card)
                self.assertIn('new and stored samples', r['reading_context'])
            elif term == 'IDH-mutant':
                self.assertEqual(r['sample_date'], '2026-12-21')
                self.assertIn(r['reading_context'], card)
                self.assertIn('grade 2 or 3 when first diagnosed', r['reading_context'])
                self.assertIn('series of MRI scans', r['reading_context'])
                self.assertIn('Molecular profiling', card)
                self.assertIn(r['example_url'], (SITE / 'llms.txt').read_text())
                brain = (SITE / 'brain-cancer-clinical-trials/index.html').read_text()
                self.assertIn('../' + report + '#' + anchor, Document(brain).links)
            elif term == 'KRAS G12D':
                self.assertEqual(r['sample_date'], '2026-12-21')
                self.assertIn(r['reading_context'], card)
                self.assertIn('local test', r['reading_context'])
                self.assertIn('tumour tissue', r['reading_context'])
                self.assertIn('central lab', r['reading_context'])
                self.assertIn(r['example_url'], (SITE / 'llms.txt').read_text())
                bowel = (SITE / 'bowel-cancer-clinical-trials/index.html').read_text()
                self.assertIn('../' + report + '#' + anchor, Document(bowel).links)
            elif study['id'] == 'NCT07135882':
                self.assertEqual(r['sample_date'], '2026-12-19')
                self.assertIn(r['reading_context'], card)
                self.assertIn('EGFR/ALK/ROS1', r['reading_context'])
                self.assertIn('plan to use an available medicine', r['reading_context'])
                self.assertIn('or both?', r['team_question'])
                self.assertEqual(r['in_summary'], 'no')
            elif term.startswith('BRAF'):
                self.assertIn(r['reading_context'], card)
                self.assertIn(r['example_url'], (SITE / 'llms.txt').read_text())
                self.assertEqual(r['sample_date'], '2026-12-20')
                self.assertIn('no known BRAF V600E' if term == 'BRAF V600E' else 'Cohort 1A', card)
            else:
                self.assertEqual(r['sample_date'], '2026-12-19')
            self.assertIn(r['sample_date'], source)
            for key in ('study_url', 'term_guide', 'registry_url'):
                self.assertIn(r[key], Document(card).links)
                if key != 'registry_url':
                    dest = urlsplit(r[key])
                    guide = (SITE / dest.path.strip('/') / 'index.html').read_text()
                    self.assertIn('id="' + dest.fragment + '"', guide)

    def test_guide_questions_point_back_to_their_own_study_examples(self):
        from scripts.build_priority import marker
        pages = json.loads((SITE / 'cancer-research.json').read_text())['pages']
        with (SITE / 'australian-clinical-trials-report/marker-evidence.csv').open(newline='') as f:
            examples = [r for r in csv.DictReader(f) if r['term'] in ('HER2', 'BRAF V600E', 'BRAF', 'EGFR', 'ALK')]
        self.assertEqual(len(examples), 6)
        for row in examples:
            guide = urlsplit(row['term_guide'])
            href = '../' + row['example_url'].removeprefix(ROOT)
            self.assertIn(row['example_url'], (SITE / 'llms.txt').read_text())
            for slug, page in pages.items():
                path = slug + '-clinical-trials'
                html = (SITE / path / 'index.html').read_text()
                expected = path == guide.path.strip('/')
                self.assertEqual(href in Document(html).links, expected, path)
                if expected:
                    term = next(m for m in page['markers'] if m['name'] == row['term'])
                    block = marker(term, slug)
                    self.assertIn(block, html)
                    self.assertIn(href, Document(block).links)

    def test_her2_contacts_are_study_specific(self):
        source = (SITE / 'australian-clinical-trials-report/index.html').read_text()
        breast = source.split('<article id="marker-nct07413939"')[1].split('</article>')[0]
        stomach = source.split('<article id="marker-nct06731478"')[1].split('</article>')[0]
        routes = {
            'https://forpatients.roche.com/en/studies/cancer/bc/ro7771950-versus-tucatinib-in-combination-with-trastuzu-54968.html': breast,
            'https://www.genesiscare.com/au/clinical-trials/listings/destiny-gastric-05': stomach,
        }
        for link, card in routes.items():
            self.assertIn(link, Document(card).links)
            other = stomach if card == breast else breast
            self.assertNotIn(link, Document(other).links)
            self.assertIn('Confirm local study availability with the hospital', card)
            self.assertIn('securely', card)
            self.assertIn('Contact routes checked', card)
            self.assertNotIn('mailto:', card)
        self.assertIn('WO46069', breast)
        self.assertIn('central lab check', breast)
        self.assertIn('NCT06731478', stomach)
        self.assertIn('stored tissue', stomach)
