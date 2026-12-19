import csv
import hashlib
import json
import unittest
from urllib.parse import urljoin

from scripts.data_library import catalogue, render, START, END, REPORT
from test_discovery import Document, SITE, ROOT


class DataLibrary(unittest.TestCase):
    def setUp(self):
        self.folder = SITE / REPORT
        self.manifest = json.loads((self.folder / 'data-library.json').read_text())
        self.files = {entry['filename']: entry for entry in self.manifest['files']}

    def test_public_files_and_static_library_are_current(self):
        page = (self.folder / 'index.html').read_text()
        section = page.split(START)[1].split(END)[0].strip()
        self.assertEqual(self.manifest, catalogue(SITE))
        self.assertEqual(section, render(self.manifest))
        self.assertIn('href="#data-library"', page)
        self.assertIn(ROOT + REPORT + 'data-library.json', (SITE / 'llms.txt').read_text())
        self.assertEqual(len(self.files), len(self.manifest['files']))
        downloads = {a['download']: urljoin(ROOT + REPORT, a['href'])
                     for tag, a in Document(section).tags if tag == 'a' and a.get('download')}
        self.assertEqual(downloads, {name: f['url'] for name, f in self.files.items()})
        for f in self.files.values():
            self.assertIn('id="' + f['citationURL'].split('#')[1] + '"', section)
            self.assertTrue(f['url'].startswith(ROOT))
            path = SITE / f['url'].removeprefix(ROOT)
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), f['sha256'])
            if path.suffix == '.csv':
                with path.open(newline='', encoding='utf-8') as stream:
                    rows = list(csv.DictReader(stream))
                fields = rows[0].keys()
            else:
                data = json.loads(path.read_text())
                rows = data[f['collection']]
                values = rows.values() if isinstance(rows, dict) else rows
                fields = data.keys() if 'columns' in data else set().union(*values)
            self.assertEqual(len(rows), f['count'])
            self.assertLessEqual(f['fields'].keys(), fields)

    def test_location_counts_use_distinct_ids_per_sample(self):
        index = json.loads((SITE / 'study-index.json').read_text())
        snapshot = json.loads((self.folder / 'snapshot.json').read_text())
        for filename, ids, count in [
            ('finder-locations.csv', {s['id'] for s in index['studies']},
             sum(len(s['sites']) for s in index['studies'])),
            ('report-locations.csv', set(snapshot['studies']), len(snapshot['locations']))
        ]:
            f = self.files[filename]
            self.assertEqual(f['count'], count)
            self.assertEqual(f['distinctStudies'], len(ids))
            with (SITE / f['url'].removeprefix(ROOT)).open(newline='', encoding='utf-8') as stream:
                self.assertEqual({row[f['studyKey']] for row in csv.DictReader(stream)}, ids)
        self.assertEqual(self.files['report-locations.csv']['firstDate'], snapshot['date'])
        self.assertNotEqual(self.files['report-locations.csv']['group'], self.files['finder-locations.csv']['group'])
