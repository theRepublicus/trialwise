"""Build the public download catalogue from an explicit list of published files."""
import csv
import hashlib
import json
import os
from datetime import date
from html import escape
from pathlib import Path

BASE = 'https://trialwise.com.au/'
REPORT = 'australian-clinical-trials-report/'
LIBRARY = BASE + REPORT + '#data-library'
START = '<!-- library:start -->'
END = '<!-- library:end -->'
LIMIT = ('Selected Australian cancer research only. Do not add the finder and report totals. '
         'Neither establishes eligibility, local openings or national totals.')
REUSE = ('Cite the original source, file name and relevant date. Keep a copy of the file and '
         'its checksum. Check each source’s reuse terms before redistributing material.')


def postcode_counts(site):
    """Count IDs within each jurisdiction, including partially coded studies once."""
    folder = site / REPORT
    sample = json.loads((folder / 'snapshot.json').read_text())
    with (folder / 'locations.csv').open(encoding='utf-8', newline='') as stream:
        rows = list(csv.DictReader(stream))
    if {r['study_id'] for r in rows} != set(sample['studies']):
        raise ValueError('Map and snapshot study identifiers differ')
    for state in sorted({r['state'] for r in rows}):
        local = [r for r in rows if r['state'] == state]
        coded = [r for r in local if r['reported_postcode'].strip()]
        ids = {r['study_id'] for r in local}
        coded_ids = {r['study_id'] for r in coded}
        yield dict(snapshot_date=sample['date'], state=state, location_rows=len(local),
                   rows_without_postcode=len(local)-len(coded), distinct_studies=len(ids),
                   studies_with_postcode=len(coded_ids), studies_without_postcode=len(ids-coded_ids),
                   source=BASE+REPORT+'locations.csv', method=BASE+REPORT+'#postcode-coverage')


def coverage_rows(counts):
    return '\n'.join(
        f'<tr><th scope="row">{escape(r["state"])}</th><td>{r["distinct_studies"]}</td>'
        f'<td>{r["studies_with_postcode"]}</td><td>{r["studies_without_postcode"]}</td></tr>'
        for r in counts)


def area_coverage(site):
    """Measure area-level loss if only rows with a postcode were searchable."""
    folder = site / REPORT
    sample = json.loads((folder / 'snapshot.json').read_text())
    with (folder / 'locations.csv').open(encoding='utf-8', newline='') as stream:
        locations = list(csv.DictReader(stream))
    if any(not r['map_area'].strip() for r in locations):
        raise ValueError('Review unmapped rows before describing area coverage')
    totals, cards = [], []
    for area in sorted({r['map_area'] for r in locations}):
        local = [r for r in locations if r['map_area'] == area]
        state, = {r['state'] for r in local}
        ids = {r['study_id'] for r in local}
        coded = {r['study_id'] for r in local if r['reported_postcode'].strip()}
        blanks = [r for r in local if not r['reported_postcode'].strip()]
        missing = ids - coded
        totals.append(dict(snapshot_date=sample['date'], state=state, map_area=area,
                           location_rows=len(local), rows_without_postcode=len(blanks),
                           distinct_studies=len(ids), studies_without_postcode=len(missing),
                           source=BASE+REPORT+'locations.csv', method=BASE+REPORT+'#area-gaps'))
        if not blanks:
            continue
        links = []
        for study_id in sorted({r['study_id'] for r in blanks}):
            record = sample['studies'][study_id]
            label = 'No postcode in this area' if study_id in missing else 'Some locations have postcodes'
            links.append(f'<li>{escape(record["cancer"])} · <a href="{escape(record["source"])}" '
                         f'rel="noreferrer">{escape(study_id)}</a><small>{label}</small></li>')
        cards.append(f'<div><h4>{escape(area)} · {escape(state)}</h4>'
                     f'<p>{len(blanks)} of {len(local)} entries without a postcode</p>'
                     f'<ul>{"".join(links)}</ul></div>')
    gaps = [r for r in locations if not r['reported_postcode'].strip()]
    stamp = date.fromisoformat(sample['date']).strftime('%d %B %Y')
    section = f"""<details id="area-gaps">
<summary>Which {len(cards)} areas have gaps in postcode searches?</summary>
<p>All {len(locations)} entries in the {stamp} sample have a map area. A postcode search misses {len(gaps)} entries across {len({r['study_id'] for r in gaps})} studies because their postcodes were missing or uncertain. Some of those studies still appear under another postcode.</p>
<p>Find your area below and open a study ID to check its ANZCTR record. Ask the study team to confirm the exact campus and whether it has places before you travel.</p>
<div class="gap-areas">
{chr(10).join(cards)}
</div>
<p>To check the counts, group the <a href="locations.csv" download="report-locations.csv">map file</a> by <code>map_area</code>. Compare distinct study IDs before and after removing rows with a blank <code>reported_postcode</code>. Areas group nearby suburbs. A study can appear in several areas.</p>
<p><a href="area-coverage.csv" download>Download all {len(totals)} areas (CSV)</a> · <a href="{BASE}{REPORT}#area-gaps">Cite this comparison</a></p>
</details>"""
    return totals, section


def catalogue(site):
    files = []
    snapshot_date = json.loads((site / REPORT / 'snapshot.json').read_text())['date']

    def add(group, path, title, unit, collection, date_field, date_label, fields,
            study_key=None, filename=None):
        file = site / path
        if file.suffix == '.csv':
            with file.open(encoding='utf-8', newline='') as stream:
                rows = list(csv.DictReader(stream))
            collection = 'CSV rows excluding header'
        else:
            data = json.loads(file.read_text(encoding='utf-8'))
            rows = data[collection]
        values = list(rows.values()) if isinstance(rows, dict) else rows
        if not values:
            raise ValueError(f'Empty download: {path}')
        if date_field == 'snapshot.json.date':
            dates = [snapshot_date]
            if 'study_status_' + snapshot_date.replace('-', '_') not in values[0]:
                raise ValueError('Location CSV status date differs from the report')
        elif date_field == 'date':
            dates = [data['date']]
        else:
            dates = [r.get(date_field) for r in values]
        present = sorted({date.fromisoformat(d).isoformat() for d in dates if d})
        if not present or (None in dates and date_field != 'updated'):
            raise ValueError(f'Missing dates in {path}')
        name = filename or file.name
        entry = dict(group=group, title=title, url=BASE+path, filename=name,
                     citationURL=LIBRARY+'-'+name.replace('.', '-'),
                     sha256=hashlib.sha256(file.read_bytes()).hexdigest(), collection=collection,
                     count=len(rows), unit=unit, dateField=date_field, dateMeaning=date_label,
                     firstDate=present[0], lastDate=present[-1], undatedRows=dates.count(None),
                     fields=fields)
        if study_key:
            ids = set(rows) if study_key == 'object keys' else {r[study_key] for r in values}
            if not all(ids):
                raise ValueError(f'Empty study ID in {path}')
            entry.update(studyKey=study_key, distinctStudies=len(ids))
        files.append(entry)

    finder = 'Public finder'
    add(finder, 'study-index.json', 'Study summaries', 'study records', 'studies',
        'listingChecked', 'Listings checked', {
            'id': 'Study identifier used across finder files.',
            'studyStatus': 'Study-wide label. Ask the team about local openings.',
            'sourceURL': 'Original study source.', 'citationURL': 'Trialwise summary.',
            'sites': 'Selected locations for the study.'}, 'id')
    add(finder, 'cancer-trial-hospitals/locations.csv', 'Listed hospitals and sites',
        'location entries', None, 'listingChecked', 'Listings checked', {
            'listedName': 'Site label. The same facility may appear in several studies.',
            'trialId': 'Count unique values to count studies.',
            'source': 'Original listing.', 'link': 'Directory entry.'},
        'trialId', 'finder-locations.csv')
    add(finder, 'trial-sites.json', 'Studies by state or territory', 'study and jurisdiction pairs',
        'records', 'listingChecked', 'Listings checked', {
            'trialId': 'Join to id in the study index.',
            'state': 'Jurisdiction code.', 'sites': 'Listed site names in this jurisdiction.',
            'source': 'Original listing.'}, 'trialId')

    report = 'Access report snapshot'
    add(report, REPORT+'locations.csv', 'Map locations', 'location entries', None,
        'snapshot.json.date', 'Snapshot', {
            'study_id': 'Count once across the file for the study total.',
            'reported_postcode': 'Keep leading zeros. Blank means missing or uncertain.',
            'map_area': 'Group of localities used on the map.',
            'source': 'Registry record.'}, 'study_id', 'report-locations.csv')
    add(report, REPORT+'snapshot.json', 'Report studies and map data', 'study records', 'studies',
        'date', 'Snapshot', {
            'studies': 'Object keyed by study ID. Each entry includes its registry source.',
            'columns': 'Field order for each location array.',
            'locations': 'Each row starts with the study ID. Repeats are expected.'}, 'object keys')

    add(report, REPORT+'postcode-coverage.csv', 'Postcode coverage by state and territory',
        'jurisdictions', None, 'snapshot_date', 'Snapshot', {
            'location_rows': 'All location entries in the jurisdiction, including repeats.',
            'rows_without_postcode': 'Entries with missing or uncertain postcodes.',
            'distinct_studies': 'Unique study IDs in this jurisdiction across all categories and statuses.',
            'studies_with_postcode': 'IDs with at least one reported postcode here.',
            'studies_without_postcode': 'IDs with no reported postcode here. Do not sum across areas.',
            'source': 'Original map CSV with registry links.', 'method': 'Worked NSW example.'})

    add(report, REPORT+'area-coverage.csv', 'Postcode coverage by map area',
        'map areas', None, 'snapshot_date', 'Snapshot', {
            'map_area': 'Approximate grouping of localities in the dated map.',
            'location_rows': 'All location entries in this area, including repeats.',
            'rows_without_postcode': 'Entries with missing or uncertain postcodes.',
            'distinct_studies': 'Unique IDs in this area across all statuses.',
            'studies_without_postcode': 'IDs with no postcode anywhere in this area. Do not sum across areas.',
            'source': 'Map file with registry links.', 'method': 'Area comparison and counting steps.'})

    evidence = 'Research and travel resources'
    add(evidence, 'cancer-clinical-trials/research.csv', 'Research papers', 'papers', None,
        'guide_prepared', 'Guides prepared', {
            'journal_issue_month': 'Journal issue month. Online publication may differ.',
            'pmid': 'PubMed identifier.', 'doi': 'Digital object identifier of the paper.',
            'pubmed_epub_date': 'PubMed electronic publication date. Blank if absent.',
            'pubmed_url': 'Source for identifiers and electronic publication date.',
            'publication_url': 'Original paper.', 'date_source_url': 'Issue date evidence.',
            'guide_url': 'Plain-language summary.'})
    add(evidence, REPORT+'marker-evidence.csv', 'Biomarker examples', 'term references', None,
        'sample_date', 'Examples selected', {
            'study_id': 'A study may contain several terms.',
            'registry_section': 'Heading in the registry. Read the full rule for the relevant study group.',
            'reading_context': 'What to check in the record. A mention alone cannot establish eligibility.',
            'team_question': 'Question to ask the study team.',
            'example_url': 'Permanent link to the example.',
            'registry_url': 'Registry record.', 'in_summary': 'Term present in the short summary.'},
        'study_id')
    add(evidence, REPORT+'travel-support.csv', 'Travel assistance', 'home jurisdictions', None,
        'source_review', 'Routes checked', {
            'home': 'Where you live.', 'official_url': 'Government scheme page.',
            'first_step': 'Starting point. Confirm coverage before booking.',
            'help_review': 'Date the separate help route was reviewed.',
            'help_label': 'Help available or office to contact.',
            'help_text': 'Form options or questions to ask.',
            'help_url': 'Official help page for the home jurisdiction.'})
    add(evidence, 'cancer-research.json', 'Evidence behind the cancer guides', 'cancer guides',
        'pages', 'checked', 'Guides checked', {
            'trials': 'Selected study summaries.', 'markers': 'Biomarker explanations.',
            'papers': 'Research summaries. Each of these three groups includes source URLs.'})
    add(evidence, 'public-guides.json', 'Public page directory', 'pages', 'pages',
        'updated', 'Page updates where supplied', {
            'url': 'Canonical page.', 'sources': 'References listed for the page.',
            'updated': 'Optional page date. Missing dates are unknown.'})
    return dict(version=1, url=LIBRARY, scope=LIMIT, reuse=REUSE, files=files)


def render(data):
    out = ['<section id="data-library" aria-labelledby="library-title">',
           '<h2 id="library-title">Open Trialwise Data Library</h2>',
           '<p class="lead">Choose the finder for study listings or the dated report to reproduce the map. '
           'The samples overlap.</p>',
           '<p>'+LIMIT+'</p>']
    current = None
    for f in data['files']:
        if current != f['group']:
            current = f['group']
            out.append('<h3>'+current+'</h3>')
        dates = ' to '.join(dict.fromkeys(date.fromisoformat(f[k]).strftime('%d %b %Y')
                                          for k in ('firstDate','lastDate')))
        count = f"{f['count']} {f['unit']}"
        if 'distinctStudies' in f and f['unit'] != 'study records':
            count += f" across {f['distinctStudies']} studies"
        if f['undatedRows']:
            dates += f" · {f['undatedRows']} undated"
        title = escape(f['title'])
        fmt = f['filename'].split('.')[-1].upper()
        href = f['url'].removeprefix(BASE)
        href = href[len(REPORT):] if href.startswith(REPORT) else '../'+href
        definitions = ''.join(f'<dt>{escape(k)}</dt><dd>{escape(v)}</dd>' for k,v in f['fields'].items())
        anchor = f['citationURL'].split('#')[1]
        out.append(f"""<div class="library-item" id="{anchor}"><div><strong>{title}</strong>
<div>{count}</div><small>{f['dateMeaning']} · {dates}</small></div>
<a href="{href}" download="{f['filename']}" aria-label="Download {title} ({fmt})">{fmt} ↓</a>
<details><summary>Key fields<span> for {title}</span></summary><dl>{definitions}</dl></details></div>""")
    out.extend(['<h3>How to check a count</h3>',
                '<p>In the finder CSV, count distinct <code>trialId</code> values. In the map CSV, use '
                '<code>study_id</code>. For a state total, filter by state first. A study can appear '
                'in several states. Location rows do not count unique hospitals.</p>',
                '<p>'+REUSE+'</p>',
                '<a href="data-library.json" download>Download file list, counts and SHA-256 checksums (JSON)</a>',
                '</section>'])
    return '\n'.join(out)


def build_library(site):
    folder = site / REPORT
    counts = list(postcode_counts(site))
    with (folder / 'postcode-coverage.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=counts[0].keys(), lineterminator='\n')
        writer.writeheader()
        writer.writerows(counts)
    areas, section = area_coverage(site)
    with (folder / 'area-coverage.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=areas[0].keys(), lineterminator='\n')
        writer.writeheader()
        writer.writerows(areas)
    data = catalogue(site)
    page = folder / 'index.html'
    before, body = page.read_text(encoding='utf-8').split(START)
    head, tail = before.split('<!-- gaps:start -->')
    before = head+'<!-- gaps:start -->\n'+section+'\n<!-- gaps:end -->'+tail.split('<!-- gaps:end -->')[1]
    intro, table = before.split('<!-- counts:start -->')
    _, rest = table.split('<!-- counts:end -->')
    before = intro+'<!-- counts:start -->\n'+coverage_rows(counts)+'\n<!-- counts:end -->'+rest
    _, after = body.split(END)
    page.write_text(before+START+'\n'+render(data)+'\n'+END+after, encoding='utf-8')
    (folder/'data-library.json').write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n',
                                           encoding='utf-8')


if __name__ == '__main__':
    build_library(Path(os.getenv('TW_SITE_DIR', Path(__file__).resolve().parents[1]/'site')))
