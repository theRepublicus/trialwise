import csv
import hashlib
import json
import unittest
from urllib.parse import urljoin

from scripts.data_library import finder_counts, directory_coverage, area_coverage, checksum_list, catalogue, render, START, END, REPORT
from test_discovery import Document, SITE, ROOT


class DataLibrary(unittest.TestCase):
    def setUp(self):
        self.folder = SITE / REPORT
        self.manifest = json.loads((self.folder / 'data-library.json').read_text())
        self.files = {entry['filename']: entry for entry in self.manifest['files']}

    def test_map_and_finder_count_each_id_once_at_the_right_scope(self):
        from scripts.data_library import render_sample_overlap
        overlap = self.manifest['sampleOverlap']
        self.assertEqual(overlap['citationURL'], ROOT + REPORT + '#map-and-finder')
        self.assertIn(render_sample_overlap(overlap), (self.folder / 'index.html').read_text())
        with (self.folder / 'locations.csv').open() as source:
            mapped = list(csv.DictReader(source))
        with (SITE / 'cancer-trial-hospitals/locations.csv').open() as source:
            finder = list(csv.DictReader(source))
        self.assertEqual([r['state'] for r in overlap['byState']], 'ACT NSW NT QLD SA TAS VIC WA'.split())
        for group in [*overlap['byState'], overlap['overall']]:
            state = group.get('state')
            a = {r['study_id'] for r in mapped if not state or r['state'] == state}
            b = {r['trialId'] for r in finder if not state or r['state'] == state}
            self.assertEqual((group['mapTotal'], group['finderTotal']), (len(a), len(b)))
            self.assertEqual(sorted(group['both'] + group['mapOnly']), sorted(a))
            self.assertEqual(sorted(group['both'] + group['finderOnly']), sorted(b))
            self.assertEqual(group['both'], sorted(a & b))

    def test_victorian_map_only_sources_match_both_location_files(self):
        with (self.folder / 'locations.csv').open() as f:
            mapped = [r for r in csv.DictReader(f) if r['state'] == 'VIC']
        with (SITE / 'cancer-trial-hospitals/locations.csv').open() as f:
            finder = list(csv.DictReader(f))
        expected = {r['study_id'] for r in mapped} - {r['trialId'] for r in finder if r['state'] == 'VIC'}
        records = self.manifest['sampleOverlap']['victoriaMapOnly']
        self.assertCountEqual((r['studyId'] for r in records), expected)
        page = (self.folder / 'index.html').read_text()
        panel = page.split('id="vic-map-only"')[1].split('</div>')[0]
        self.assertIn(ROOT + REPORT + '#vic-map-only', Document(panel).links)
        self.assertIn('does not confirm an opening', panel)
        for item in records:
            key = item['studyId']
            source_rows = [r for r in mapped if r['study_id'] == key]
            other_rows = [r for r in finder if r['trialId'] == key]
            self.assertEqual({r['source'] for r in source_rows + other_rows}, {item['source']})
            self.assertEqual(item['localities'], sorted({r['locality'] for r in source_rows}))
            self.assertEqual(item['finderStates'], sorted({r['state'] for r in other_rows}))
            row, = [li for li in panel.split('</li>') if key in li]
            self.assertEqual(Document(row).links, [item['source']])
            self.assertIn(', '.join(item['localities']), row)

    def test_nsw_map_only_preserves_distinct_source_routes(self):
        with (self.folder / 'locations.csv').open() as f:
            mapped = [r for r in csv.DictReader(f) if r['state'] == 'NSW']
        with (SITE / 'cancer-trial-hospitals/locations.csv').open() as f:
            finder = list(csv.DictReader(f))
        expected = {r['study_id'] for r in mapped} - {r['trialId'] for r in finder if r['state'] == 'NSW'}
        overlap = self.manifest['sampleOverlap']
        records = overlap['newSouthWalesMapOnly']
        self.assertCountEqual([r['studyId'] for r in records], expected)
        anchor = overlap['newSouthWalesMapOnlyCitationURL']
        self.assertEqual(anchor, ROOT + REPORT + '#nsw-map-only')
        self.assertIn(anchor, (SITE / 'llms.txt').read_text())
        panel = (self.folder / 'index.html').read_text().split('id="nsw-map-only"')[1].split('</div>')[0]
        self.assertIn(anchor, Document(panel).links)
        self.assertIn('does not confirm an opening', panel)
        self.assertIn('do not show a site opened or closed', panel)
        different = []
        for item in records:
            key = item['studyId']
            map_rows = [r for r in mapped if r['study_id'] == key]
            finder_rows = [r for r in finder if r['trialId'] == key]
            self.assertEqual({r['source'] for r in map_rows}, {item['mapSource']})
            self.assertEqual(item['localities'], sorted({r['locality'] for r in map_rows}))
            self.assertEqual(item['finderSources'], sorted({r['source'] for r in finder_rows}))
            self.assertEqual(item['finderListings'], [
                dict(state=state, directoryURL=next(iter({r['link'] for r in finder_rows if r['state'] == state})))
                for state in sorted({r['state'] for r in finder_rows})])
            extras = [url for url in item['finderSources'] if url != item['mapSource']]
            if extras:
                different.append(key)
            row, = [li.split('<li>')[-1] for li in panel.split('</li>') if f'ANZCTR map record · {key}<' in li]
            self.assertIn(', '.join(item['localities']), row)
            self.assertEqual([urljoin(ROOT + REPORT, href) for href in Document(row).links],
                             [r['directoryURL'] for r in item['finderListings']] + [item['mapSource']] + extras)
            for listing in item['finderListings']:
                path, target = listing['directoryURL'].removeprefix(ROOT).split('#')
                self.assertIn('id="' + target + '"', (SITE / path / 'index.html').read_text())
        self.assertCountEqual(different, ['NCT06921837', 'NCT07413939'])
        self.assertIn(f'{len(different)} use different source URLs', panel)

    def test_victorian_finder_only_sources_match_both_location_files(self):
        with (self.folder / 'locations.csv').open() as f:
            mapped = list(csv.DictReader(f))
        with (SITE / 'cancer-trial-hospitals/locations.csv').open() as f:
            finder = [r for r in csv.DictReader(f) if r['state'] == 'VIC']
        index = {s['id']: s for s in json.loads((SITE / 'study-index.json').read_text())['studies']}
        expected = {r['trialId'] for r in finder} - {r['study_id'] for r in mapped if r['state'] == 'VIC'}
        overlap = self.manifest['sampleOverlap']
        records = overlap['victoriaFinderOnly']
        self.assertCountEqual([r['studyId'] for r in records], expected)
        panel = (self.folder / 'index.html').read_text().split('id="vic-finder-only"')[1].split('</div>')[0]
        self.assertIn(overlap['victoriaFinderOnlyCitationURL'], Document(panel).links)
        self.assertIn('Different identifiers can refer to the same study', panel)
        self.assertIn('does not confirm an opening', panel)
        absent = sum(not r['mapStates'] for r in records)
        self.assertIn(f'{absent} have no matching ID anywhere in the map', panel)
        for item in records:
            key = item['studyId']
            rows = [r for r in finder if r['trialId'] == key]
            study = index[key]
            self.assertEqual(item['mapStates'], sorted({r['state'] for r in mapped if r['study_id'] == key}))
            self.assertEqual(item['hospitals'], sorted({r['listedName'] for r in rows}))
            self.assertEqual({r['source'] for r in rows}, {study['sourceURL'], item['source']})
            self.assertEqual({r['link'] for r in rows}, {item['directoryURL']})
            self.assertEqual(item['summaryURL'], study['citationURL'])
            self.assertEqual(item['title'], study['name'])
            self.assertEqual(item['studyStatus'], study['studyStatus'])
            row, = [li for li in panel.split('</li>') if f'Study ID · {key}<' in li]
            self.assertIn(study['studyStatus'], row)
            self.assertEqual([urljoin(ROOT + REPORT, href) for href in Document(row).links],
                             [item['directoryURL'], item['summaryURL'], item['source']])
            for url in (item['directoryURL'], item['summaryURL']):
                path, anchor = url.removeprefix(ROOT).split('#')
                self.assertIn('id="' + anchor + '"', (SITE / path / 'index.html').read_text())

    def test_nsw_finder_only_checks_full_map_and_preserves_sources(self):
        with (self.folder / 'locations.csv').open() as f:
            mapped = list(csv.DictReader(f))
        with (SITE / 'cancer-trial-hospitals/locations.csv').open() as f:
            finder = [r for r in csv.DictReader(f) if r['state'] == 'NSW']
        index = {s['id']: s for s in json.loads((SITE / 'study-index.json').read_text())['studies']}
        expected = {r['trialId'] for r in finder} - {r['study_id'] for r in mapped if r['state'] == 'NSW'}
        overlap = self.manifest['sampleOverlap']
        records = overlap['newSouthWalesFinderOnly']
        self.assertCountEqual([r['studyId'] for r in records], expected)
        self.assertCountEqual(expected, ['ANZUP 1606', 'ANZUP 2205', 'NCT05866458'])
        anchor = ROOT + REPORT + '#nsw-finder-only'
        self.assertEqual(overlap['newSouthWalesFinderOnlyCitationURL'], anchor)
        self.assertIn(anchor, (SITE / 'llms.txt').read_text())
        panel = (self.folder / 'index.html').read_text().split('id="nsw-finder-only"')[1].split('</div>')[0]
        self.assertIn(anchor, Document(panel).links)
        self.assertIn('20 distinct study IDs', panel)
        self.assertIn('All 3 have no matching ID anywhere in the map', panel)
        self.assertIn('does not mean the study is unavailable', panel)
        self.assertIn('not a confirmation of local availability', panel)
        self.assertIn('A follow-up listing is not an invitation to enrol', panel)
        for item in records:
            key = item['studyId']
            rows = [r for r in finder if r['trialId'] == key]
            study = index[key]
            self.assertEqual(item['mapStates'], sorted({r['state'] for r in mapped if r['study_id'] == key}))
            self.assertEqual(item['mapStates'], [])
            self.assertEqual(item['hospitals'], sorted({r['listedName'] for r in rows}))
            self.assertEqual({r['source'] for r in rows}, {study['sourceURL'], item['source']})
            self.assertEqual({r['link'] for r in rows}, {item['directoryURL']})
            self.assertEqual(item['summaryURL'], study['citationURL'])
            self.assertEqual(item['title'], study['name'])
            self.assertEqual(item['studyStatus'], study['studyStatus'])
            row, = [li for li in panel.split('</li>') if f'Study ID · {key}<' in li]
            self.assertIn(study['studyStatus'], row)
            self.assertIn(', '.join(item['hospitals']), row)
            self.assertEqual([urljoin(ROOT + REPORT, href) for href in Document(row).links],
                             [item['directoryURL'], item['summaryURL'], item['source']])
            for url in (item['directoryURL'], item['summaryURL']):
                path, fragment = url.removeprefix(ROOT).split('#')
                self.assertIn('id="' + fragment + '"', (SITE / path / 'index.html').read_text())

    def test_queensland_finder_only_exact_ids_and_original_source_routes(self):
        with (self.folder / 'locations.csv').open() as f:
            mapped = list(csv.DictReader(f))
        with (SITE / 'cancer-trial-hospitals/locations.csv').open() as f:
            finder = [r for r in csv.DictReader(f) if r['state'] == 'QLD']
        index = {s['id']: s for s in json.loads((SITE / 'study-index.json').read_text())['studies']}
        expected = {r['trialId'] for r in finder} - {r['study_id'] for r in mapped if r['state'] == 'QLD'}
        overlap = self.manifest['sampleOverlap']
        records = overlap['queenslandFinderOnly']
        self.assertCountEqual([r['studyId'] for r in records], expected)
        self.assertCountEqual(expected, ['ANZUP 1606', 'ANZUP 2102', 'ANZUP 2205', 'NCT05866458'])
        anchor = ROOT + REPORT + '#qld-finder-only'
        self.assertEqual(overlap['queenslandFinderOnlyCitationURL'], anchor)
        self.assertIn(anchor, (SITE / 'llms.txt').read_text())
        panel = (self.folder / 'index.html').read_text().split('id="qld-finder-only"')[1].split('</div>')[0]
        self.assertIn(anchor, Document(panel).links)
        self.assertIn('20 distinct study IDs', panel)
        self.assertIn('All 4 have no matching ID anywhere in the map', panel)
        self.assertIn('a missing ID does not mean the study is unavailable', panel)
        self.assertIn('not confirmation of local availability', panel)
        self.assertIn('A follow-up listing is not an invitation to enrol', panel)
        review = overlap['queenslandFinderOnlyRouteReview']
        self.assertEqual(review['checked'], '2026-12-30')
        self.assertIn('not a new study or site verification', review['scope'])
        self.assertCountEqual([r['studyId'] for r in review['observations']], expected)
        self.assertIn('not a new check of recruitment or eligibility', panel)
        self.assertIn('30 Dec 2026', panel)
        for item in records:
            key = item['studyId']
            rows = [r for r in finder if r['trialId'] == key]
            study = index[key]
            self.assertEqual(item['mapStates'], sorted({r['state'] for r in mapped if r['study_id'] == key}))
            self.assertEqual(item['mapStates'], [])
            self.assertEqual(item['hospitals'], sorted({r['listedName'] for r in rows}))
            self.assertEqual({r['source'] for r in rows}, {study['sourceURL'], item['source']})
            self.assertEqual({r['link'] for r in rows}, {item['directoryURL']})
            self.assertEqual(item['summaryURL'], study['citationURL'])
            self.assertEqual(item['title'], study['name'])
            self.assertEqual(item['studyStatus'], study['studyStatus'])
            row, = [li for li in panel.split('</li>') if f'Study ID · {key}<' in li]
            self.assertIn(study['studyStatus'], row)
            self.assertIn(', '.join(item['hospitals']), row)
            self.assertEqual([urljoin(ROOT + REPORT, href) for href in Document(row).links],
                             [item['directoryURL'], item['summaryURL'], item['source']])
            obs, = [r for r in review['observations'] if r['studyId'] == key]
            self.assertEqual(obs['source'], item['source'])
            if 'alternativeURL' in obs:
                self.assertIn(obs['alternativeURL'], Document(panel).links)
            for url in (item['directoryURL'], item['summaryURL']):
                path, fragment = url.removeprefix(ROOT).split('#')
                self.assertIn('id="' + fragment + '"', (SITE / path / 'index.html').read_text())

    def test_victorian_example_traces_one_id_through_both_downloads(self):
        overlap = self.manifest['sampleOverlap']
        example = overlap['example']
        study = example['studyId']
        self.assertEqual(study, 'NCT07135882')
        vic = next(r for r in overlap['byState'] if r['state'] == 'VIC')
        self.assertIn(study, vic['mapOnly'])
        self.assertIn(study, overlap['overall']['both'])
        with (self.folder / 'locations.csv').open() as f:
            mapped = [r for r in csv.DictReader(f) if r['study_id'] == study]
        with (SITE / 'cancer-trial-hospitals/locations.csv').open() as f:
            finder = [r for r in csv.DictReader(f) if r['trialId'] == study]
        self.assertEqual((example['mapRows'], example['finderRows']), (len(mapped), len(finder)))
        self.assertEqual(example['vicMapLocalities'], sorted({r['locality'] for r in mapped if r['state'] == 'VIC'}))
        self.assertEqual(example['finderStates'], sorted({r['state'] for r in finder}))
        self.assertEqual({r['source'] for r in mapped + finder}, {example['source']})
        anchor = example['citationURL'].split('#')[1]
        block = (self.folder / 'index.html').read_text().split('id="' + anchor + '"')[1].split('</div>')[0]
        self.assertIn('does not show that a site opened or closed', block)
        self.assertIn(example['source'], Document(block).links)
        self.assertIn(example['citationURL'], Document(block).links)
        self.assertIn('../lung-cancer-clinical-trials/#' + study.lower(), Document(block).links)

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

    def test_teletrial_catalogue_keeps_historical_cases_out_of_location_totals(self):
        evidence = json.loads((SITE / 'cancer-trial-hospitals/teletrial-networks.json').read_text())
        file = self.files['teletrial-networks.json']
        extra = file['supplementaryEvidence']
        self.assertEqual(file['group'], 'Supplementary teletrial evidence')
        self.assertEqual((file['collection'], file['count']), ('studies', len(evidence['studies'])))
        self.assertEqual((file['dateField'], file['firstDate'], file['lastDate']),
                         ('reviewedOn', evidence['reviewedOn'], evidence['reviewedOn']))
        self.assertNotIn('studyKey', file)
        self.assertEqual(extra['primarySatelliteRelationships'],
                         sum(len(c['satellites']) for s in evidence['studies'] for c in s['clusters']))
        self.assertEqual(extra['count'], len(evidence['finderEvidence']))
        self.assertEqual(extra['collection'], 'finderEvidence')
        self.assertEqual(extra['scope'], evidence['coverage'])
        index = json.loads((SITE / 'study-index.json').read_text())['studies']
        self.assertEqual(self.manifest['finderCounts']['totals']['studies'], len(index))
        case, = evidence['finderEvidence']
        self.assertLessEqual(extra['fields'].keys(), case.keys())
        self.assertEqual(extra['cases'], [{k: case[k] for k in extra['cases'][0]}])
        self.assertIn(case['studyId'], {s['id'] for s in index})
        self.assertIn('not a new finder location', extra['fields']['satellite'])
        page = (self.folder / 'index.html').read_text()
        self.assertIn(file['citationURL'], (SITE / 'llms.txt').read_text())
        for url in (extra['networkURL'], evidence['networkSource'], case['citationURL'], case['sourceURL']):
            self.assertIn(url, Document(page).links)
        self.assertIn('18 published primary-to-satellite relationships; plus 1 separate historical finder case', page)
        self.assertIn('30 Jul 2025; source read 25 Dec 2026', page)
        self.assertIn('Source reviewed date is not a site verification date', page)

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

    def test_postcode_coverage_matches_dated_snapshot(self):
        snapshot = json.loads((self.folder / 'snapshot.json').read_text())
        locations = snapshot['locations']
        page = (self.folder / 'index.html').read_text().split('id="postcode-coverage">')[1].split('</section>')[0]
        with (self.folder / 'postcode-coverage.csv').open(newline='', encoding='utf-8') as stream:
            counts = list(csv.DictReader(stream))
        self.assertEqual([r['state'] for r in counts], sorted({loc[1] for loc in locations}))
        self.assertEqual(len(counts), 8)
        self.assertEqual(snapshot['date'], '2026-12-19')
        self.assertEqual(len(snapshot['studies']), 26)
        self.assertEqual(len(set(snapshot['studies']) - {r[0] for r in locations if r[4]}), 3)
        for row in counts:
            self.assertEqual(row['source'], ROOT + REPORT + 'locations.csv')
            self.assertEqual(row['method'], ROOT + REPORT + '#postcode-coverage')
            self.assertEqual(row['snapshot_date'], snapshot['date'])
            local = [r for r in locations if r[1] == row['state']]
            ids = set(r[0] for r in local)
            missed = {i for i in ids if not any(r[4] for r in local if r[0] == i)}
            values = [len(local), sum(not r[4] for r in local), len(ids), len(ids)-len(missed), len(missed)]
            self.assertEqual([int(row[k]) for k in ('location_rows', 'rows_without_postcode',
                              'distinct_studies', 'studies_with_postcode', 'studies_without_postcode')], values)
            self.assertIn('<th scope="row">'+row['state']+'</th>'+''.join(
                f'<td>{v}</td>' for v in values[2:]), page)
            if row['state'] == 'NSW':
                self.assertEqual(values, [58, 5, 23, 21, 2])
                brain = [r for r in local if snapshot['studies'][r[0]]['cancer'] == 'Brain cancer']
                self.assertEqual(len(brain), 7)
                self.assertEqual(len({r[0] for r in brain if r[5] == 'Liverpool Hospital'}), 2)
                for study in {r[0] for r in brain}:
                    self.assertIn('href="'+snapshot['studies'][study]['source']+'">'+study+'</a>', page)

    def test_area_coverage_counts_rows_and_distinct_studies_separately(self):
        snapshot = json.loads((self.folder / 'snapshot.json').read_text())
        locations = snapshot['locations']
        gaps = [r for r in locations if not r[4]]
        self.assertEqual((len(gaps), len({r[0] for r in gaps}), len({r[2] for r in gaps})), (16, 6, 7))
        with (self.folder / 'area-coverage.csv').open(newline='', encoding='utf-8') as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len(rows), 22)
        self.assertEqual([r['map_area'] for r in rows], sorted({loc[2] for loc in locations}))
        for row in rows:
            local = [r for r in locations if r[2] == row['map_area']]
            self.assertEqual({r[1] for r in local}, {row['state']})
            self.assertEqual(snapshot['date'], row['snapshot_date'])
            ids = {r[0] for r in local}
            missing = {i for i in ids if not any(r[4] for r in local if r[0] == i)}
            self.assertEqual([int(row[k]) for k in ('location_rows', 'rows_without_postcode',
                              'distinct_studies', 'studies_without_postcode')],
                             [len(local), sum(not r[4] for r in local), len(ids), len(missing)])
            repeated = {i for i in ids if sum(r[0] == i for r in local) >= 2}
            self.assertEqual(int(row['studies_with_multiple_entries']), len(repeated))
            self.assertEqual(row['counting_method'], ROOT + REPORT + '#area-studies')
        self.assertEqual(sum(int(r['studies_with_multiple_entries']) > 0 for r in rows), 6)
        _, gaps, section = area_coverage(SITE)
        self.assertIn(gaps, (self.folder / 'index.html').read_text())
        self.assertIn(section, (self.folder / 'index.html').read_text())
        from html import escape
        example = [r for r in locations if r[0] == 'NCT07221357' and r[2] == 'Sydney']
        self.assertEqual(len(example), 4)
        for r in example:
            self.assertIn(escape(r[5]) + ' · ' + escape(r[3]), section)
        self.assertIn(escape(snapshot['studies']['NCT07221357']['source']), section)

    def test_state_overlap_counts_different_areas_once_per_study(self):
        sample = json.loads((self.folder / 'snapshot.json').read_text())
        section = (self.folder / 'index.html').read_text().split('id="area-overlap">')[1].split('</details>')[0]
        with (self.folder / 'postcode-coverage.csv').open(newline='', encoding='utf-8') as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual([r['state'] for r in rows], sorted({r[1] for r in sample['locations']}))
        for row in rows:
            state = row['state']
            pairs = {(r[0], r[2]) for r in sample['locations'] if r[1] == state}
            ids = {i for i, area in pairs}
            repeated = sum(sum(i == study for i, area in pairs) > 1 for study in ids)
            self.assertEqual(int(row['study_area_pairs']), len(pairs))
            self.assertEqual(int(row['studies_in_multiple_areas']), repeated)
            self.assertEqual(row['area_method'], ROOT + REPORT + '#area-overlap')
            self.assertIn(f'<th scope="row">{state}</th><td>{len(ids)}</td>'
                          f'<td>{repeated}</td><td>{len(pairs)}</td>', section)
        example = 'ACTRN12620000291987'
        sites = [r for r in sample['locations'] if r[0] == example and r[1] == 'NSW']
        self.assertEqual(len({r[2] for r in sample['locations'] if r[1] == 'NSW'}), 6)
        self.assertCountEqual([r[2] for r in sites], ['Sydney', 'Sydney', 'Albury', 'Lismore', 'Orange'])
        for r in sites:
            self.assertIn(r[3], section)
        self.assertIn(sample['studies'][example]['source'], section)
        self.assertIn('stopped early', section)
        self.assertIn('19 December 2026', section)

    def test_offline_checksums_use_unambiguous_download_names(self):
        lines = (self.folder / 'SHA256SUMS.txt').read_bytes().decode('ascii').splitlines()
        self.assertEqual(len(lines), len(self.files))
        expected = {name: f['sha256'] for name, f in self.files.items()}
        self.assertEqual({line[66:]: line[:64] for line in lines}, expected)
        for line in lines:
            self.assertRegex(line, r'^[a-f0-9]{64} \*[a-zA-Z0-9][a-zA-Z0-9._-]*$')
        self.assertNotEqual(expected['report-locations.csv'], expected['finder-locations.csv'])
        first = self.manifest['files'][0]
        for name in (first['filename'], '../other.csv', 'items.csv\nother', '-option', ''):
            with self.subTest(name=name), self.assertRaises(ValueError):
                checksum_list({'files': [first, dict(first, filename=name)]})

    def test_finder_state_counts_and_directory_links(self):
        counts = self.manifest['finderCounts']
        self.assertEqual(counts['inputs'], ['study-index.json', 'finder-locations.csv', 'trial-sites.json'])
        self.assertEqual(counts['citationURL'], ROOT + REPORT + '#finder-counts')
        folder = SITE / 'cancer-trial-hospitals'
        directory = (folder / 'index.html').read_text()
        with (folder / 'locations.csv').open(encoding='utf-8', newline='') as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual([r['state'] for r in counts['byState']], 'ACT NSW NT QLD SA TAS VIC WA'.split())
        for group in counts['byState'] + [counts['totals']]:
            local = rows
            if 'state' in group:
                state = group['state']
                local = [r for r in rows if r['state'] == state]
                self.assertEqual(group['directoryURL'], ROOT+'cancer-trial-hospitals/#'+state.lower())
                self.assertIn('<section id="'+state.lower()+'">', directory)
            self.assertEqual(group['studies'], len(set(r['trialId'] for r in local)))
            self.assertEqual(group['entries'], len(local))
            self.assertEqual(group['siteNames'], len(set((r['state'], r['listedName']) for r in local)))

    def test_state_pairs_count_each_finder_id_once(self):
        from itertools import combinations
        studies = json.loads((SITE / 'study-index.json').read_text())['studies']
        comparison = self.manifest['finderCounts']['comparison']
        self.assertIn(comparison['citationURL'], (SITE / 'llms.txt').read_text())
        self.assertIn('no listing in this finder selection, not no hospitals',
                      comparison['exportFields']['<state>_hospitals_note'])
        self.assertIn('separate from the dated map sample', comparison['exportFields']['comparison_url'])
        states = 'ACT NSW NT QLD SA TAS VIC WA'.split()
        ids = {state: {s['id'] for s in studies if any(site['state'] == state for site in s['sites'])}
               for state in states}
        self.assertEqual(comparison['pairs'], [
            dict(first=a, second=b, both=len(ids[a] & ids[b]), firstOnly=len(ids[a] - ids[b]),
                 secondOnly=len(ids[b] - ids[a]), total=len(ids[a] | ids[b]))
            for a, b in combinations(states, 2)])

    def test_interstate_list_counts_studies_once_and_links_to_each_guide(self):
        directory = self.manifest['finderCounts']['directory']
        studies = json.loads((SITE / 'study-index.json').read_text())['studies']
        states = {s['id']: sorted({site['state'] for site in s['sites']}) for s in studies}
        self.assertEqual(directory['studyStatePairs'], sum(map(len, states.values())))
        self.assertEqual(directory['singleStateStudies'], sum(len(v) == 1 for v in states.values()))
        expected = {k: v for k, v in states.items() if len(v) > 1}
        self.assertEqual(directory['multiStateStudies'], len(expected))
        self.assertEqual(len(directory['listings']), len(expected))
        self.assertEqual({r['id']: r['states'] for r in directory['listings']}, expected)
        self.assertIn(directory['citationURL'], (SITE / 'llms.txt').read_text())
        for row in directory['listings']:
            path, anchor = row['citationURL'].removeprefix(ROOT).split('#')
            self.assertIn('id="' + anchor + '"', (SITE / path / 'index.html').read_text())

    def test_directory_cross_check_rejects_drift_even_if_row_totals_match(self):
        studies = json.loads((SITE / 'study-index.json').read_text())['studies']
        records = json.loads((SITE / 'trial-sites.json').read_text())['records']
        with (SITE / 'cancer-trial-hospitals/locations.csv').open(newline='') as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(directory_coverage(studies, rows, records[::-1]),
                         self.manifest['finderCounts']['directory'])
        first = records[0]
        for broken in [records[1:], [first, first, *records[2:]],
                       [dict(first, sites=first['sites']*2), *records[1:]],
                       [dict(first, sites=['Other']), *records[1:]],
                       [dict(first, listingChecked='2000-01-01'), *records[1:]],
                       [dict(first, source='wrong'), *records[1:]],
                       [dict(first, link='wrong'), *records[1:]]]:
            with self.assertRaises(ValueError):
                directory_coverage(studies, rows, broken)
        with self.assertRaises(ValueError):
            directory_coverage(studies, [dict(rows[0], link='wrong'), *rows[1:]], records)

    def test_join_preserves_repeated_names_and_rejects_mismatches(self):
        stamp = '2026-12-18'
        a = dict(trialId='A', state='SA', listedName='Example', listingChecked=stamp)
        b, c = dict(a, trialId='B'), dict(a, state='NSW')
        sites = [dict(name='Example', state=r['state']) for r in [a, c]]
        studies = [dict(id='A', sites=sites, listingChecked=stamp),
                   dict(id='B', sites=sites[:1], listingChecked=stamp)]
        rows = [a, b, c]
        self.assertEqual(finder_counts(studies, rows)['totals'], dict(studies=2, entries=3, siteNames=2))
        for records, locations in [(studies*2, rows), (studies, rows+[a]), (studies, rows[1:]),
                                   (studies, [a, b, dict(c, trialId='C')]),
                                   (studies, [a, b, dict(c, listedName='Elsewhere')]),
                                   (studies, [a, b, dict(c, listingChecked='2025-12-18')])]:
            with self.assertRaises(ValueError):
                finder_counts(records, locations)

    def test_hospital_name_example_preserves_registry_labels(self):
        sample = json.loads((self.folder / 'snapshot.json').read_text())
        with (self.folder / 'locations.csv').open(newline='') as f:
            rows = [r for r in csv.DictReader(f) if 'Royal Brisbane' in r['registry_site_label']]
        self.assertEqual((len(rows), len({r['study_id'] for r in rows})), (9, 9))
        self.assertEqual({r['reported_postcode'] for r in rows}, {'4029'})
        panel = (self.folder / 'index.html').read_text().split('<details id="hospital-names">')[1].split('</details>')[0]
        self.assertIn(f'9 of the {len(sample["studies"])} studies', panel)
        self.assertEqual(panel.count('<th scope="row">'), 2)
        for label, suburb, total in [('Royal Brisbane & Womens Hospital', 'Herston', 6),
                                     ("Royal Brisbane and Women's Hospital", 'Brisbane', 3)]:
            group = [r for r in rows if r['registry_site_label'] == label]
            self.assertEqual(len(group), total)
            self.assertEqual({r['locality'] for r in group}, {suburb})
            key = label.replace('&', '&amp;') + '<br>' + suburb
            cell = panel.split(key)[1].split('</tr>')[0]
            self.assertIn(f'<td>{total}</td>', cell)
            self.assertTrue(any(r['source'].replace('&', '&amp;') in cell for r in group))
            for row in group:
                self.assertIn([row['study_id'], 'QLD', 'Brisbane', suburb, '4029', label], sample['locations'])

    def test_unnamed_sites_match_the_dated_map(self):
        sample = json.loads((self.folder / 'snapshot.json').read_text())
        with (self.folder / 'locations.csv').open(newline='') as f:
            rows = list(csv.DictReader(f))
        missing = [r for r in rows if r['registry_site_label'].startswith('Unnamed site ')]
        self.assertEqual((len(rows), len(sample['studies']), len(missing)), (215, 26, 5))
        self.assertEqual({r['study_id'] for r in missing}, {'NCT06921837'})
        self.assertEqual({r['reported_postcode'] for r in missing}, {''})
        panel = (self.folder / 'index.html').read_text().split('<details id="unnamed-sites">')[1].split('</details>')[0]
        self.assertEqual(panel.count('<th scope="row">'), len(missing))
        self.assertIn('5 of 215 location entries', panel)
        for row in missing:
            label = row['registry_site_label']
            registry = label.replace('Unnamed site', 'AUS Site')
            self.assertIn(f'<th scope="row">{label}</th><td>{registry}</td><td>{row["locality"]}, {row["state"]}</td>', panel)
            self.assertIn(row['source'].replace('&', '&amp;'), panel)
            self.assertIn([row[k] for k in ('study_id', 'state', 'map_area', 'locality',
                                             'reported_postcode', 'registry_site_label')], sample['locations'])

    def test_report_counts_reconcile_the_snapshot_across_states(self):
        from collections import Counter
        from scripts.data_library import report_counts
        sample = json.loads((self.folder / 'snapshot.json').read_text())
        counts = self.manifest['reportCounts']
        section = (self.folder / 'index.html').read_text().split('id="study-count">')[1].split('</details>')[0]
        self.assertEqual(counts['snapshotDate'], sample['date'])
        self.assertEqual(counts['citationURL'], ROOT + REPORT + '#study-count')
        self.assertIn(counts['citationURL'], (SITE / 'llms.txt').read_text())
        self.assertIn(counts['citationURL'], Document(section).links)
        self.assertIn('locations.csv', Document(section).links)
        pairs = {(r[0], r[1]) for r in sample['locations']}
        per_id = Counter(i for i, state in pairs)
        self.assertEqual(counts['locationRows'], len(sample['locations']))
        self.assertEqual(counts['studyStatePairs'], len(pairs))
        self.assertEqual(counts['distinctStudies'], len(sample['studies']))
        self.assertEqual(counts['multiStateStudies'], sum(v > 1 for v in per_id.values()))
        expected = Counter(per_id.values())
        self.assertEqual(counts['distribution'], [
            dict(jurisdictions=n, studies=k) for n, k in sorted(expected.items())])
        for n, k in expected.items():
            self.assertIn(f'<th scope="row">{n}</th><td>{k}</td><td>{n*k}</td>', section)
        example = counts['example']
        sites = [r for r in sample['locations'] if r[0] == example['id']]
        self.assertEqual(example['states'], sorted({r[1] for r in sites}))
        self.assertEqual(example['locationRows'], len(sites))
        self.assertIn(sample['studies'][example['id']]['source'], Document(section).links)
        with (self.folder / 'locations.csv').open(newline='') as f:
            rows = list(csv.DictReader(f))
        with self.assertRaises(ValueError):
            report_counts(sample, rows[1:])

    def test_nsw_victoria_overlap_uses_distinct_report_ids(self):
        from scripts.data_library import render_state_example
        sample = json.loads((self.folder / 'snapshot.json').read_text())
        counts = self.manifest['reportCounts']
        pair = counts['nswVic']
        panel = render_state_example(counts, sample)
        self.assertIn(panel, (self.folder / 'index.html').read_text())
        self.assertEqual(pair['citationURL'], ROOT + REPORT + '#nsw-vic-studies')
        self.assertIn(pair['citationURL'], (SITE / 'llms.txt').read_text())
        links = Document(panel).links
        self.assertIn(pair['citationURL'], links)
        self.assertIn('locations.csv', links)
        nsw, vic = [{r[0] for r in sample['locations'] if r[1] == code} for code in ('NSW', 'VIC')]
        self.assertEqual(pair['both'], sorted(nsw & vic))
        self.assertEqual(pair['nswOnly'], sorted(nsw - vic))
        self.assertEqual(pair['vicOnly'], sorted(vic - nsw))
        self.assertEqual(pair['distinctStudies'], len(nsw | vic))
        self.assertIn(f'{len(nsw & vic)} of {len(nsw | vic)} studies', panel)
        self.assertEqual(panel.count('scope="row"'), len(nsw | vic))
        for study in nsw | vic:
            self.assertIn(sample['studies'][study]['source'], links)
            label = 'Both' if study in nsw & vic else 'NSW only' if study in nsw else 'VIC only'
            self.assertIn(f'<span>{study}</span></a></th><td>{label}</td>', panel)

    def test_one_or_multiple_jurisdictions_per_report_category(self):
        from scripts.data_library import report_counts, render_category_counts
        sample = json.loads((self.folder / 'snapshot.json').read_text())
        counts = self.manifest['reportCounts']
        page = (self.folder / 'index.html').read_text()
        panel = render_category_counts(counts, sample)
        self.assertIn(panel, page)
        self.assertEqual(counts['categoryCitationURL'], ROOT + REPORT + '#studies-by-cancer')
        self.assertIn(counts['categoryCitationURL'], Document(panel).links)
        self.assertIn(counts['categoryCitationURL'], (SITE / 'llms.txt').read_text())
        self.assertIn('locations.csv', Document(panel).links)
        groups = {}
        for study, info in sample['studies'].items():
            states = {row[1] for row in sample['locations'] if row[0] == study}
            groups.setdefault(info['cancer'], []).append(states)
        self.assertEqual(len(counts['byCategory']), len(groups))
        for result, name in zip(counts['byCategory'], sorted(groups)):
            sites = groups[name]
            one = sum(len(codes) == 1 for codes in sites)
            many = sum(len(codes) > 1 for codes in sites)
            self.assertEqual(result, dict(category=name, singleStateStudies=one,
                                          multiStateStudies=many, distinctStudies=len(sites)))
            self.assertIn(f'<th scope="row">{name}</th><td>{one}</td><td>{many}</td><td>{len(sites)}</td>', panel)
            self.assertIn(len(sites), (1, 2))
        for study, places in [('ACTRN12625000197437', ['Brisbane', 'Brisbane']),
                              ('ACTRN12621000901808', ['Brisbane', 'Brisbane', 'Sydney'])]:
            self.assertEqual(sample['studies'][study]['cancer'], 'Skin cancer')
            self.assertEqual(sorted(row[2] for row in sample['locations'] if row[0] == study), places)
            self.assertIn(sample['studies'][study]['source'], Document(panel).links)
        with (self.folder / 'locations.csv').open(newline='') as f:
            rows = list(csv.DictReader(f))
        rows[0]['category'] = 'wrong category'
        with self.assertRaisesRegex(ValueError, 'category'):
            report_counts(sample, rows)
