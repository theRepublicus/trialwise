"""Build the public download catalogue from an explicit list of published files."""
import csv
import hashlib
import json
import os
from collections import Counter, defaultdict
from datetime import date
from html import escape
from pathlib import Path

BASE = 'https://trialwise.com.au/'
REPORT = 'australian-clinical-trials-report/'
LIBRARY = BASE + REPORT + '#data-library'
REUSE_URL = BASE + REPORT + '#dataset-reuse-v1'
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
        areas = defaultdict(set)
        for r in local:
            areas[r['study_id']].add(r['map_area'])
        ids = set(areas)
        coded_ids = {r['study_id'] for r in coded}
        yield dict(snapshot_date=sample['date'], state=state, location_rows=len(local),
                   rows_without_postcode=len(local)-len(coded), distinct_studies=len(ids),
                   studies_with_postcode=len(coded_ids), studies_without_postcode=len(ids-coded_ids),
                   source=BASE+REPORT+'locations.csv', method=BASE+REPORT+'#postcode-coverage',
                   study_area_pairs=sum(map(len, areas.values())),
                   studies_in_multiple_areas=sum(len(a) > 1 for a in areas.values()),
                   area_method=BASE+REPORT+'#area-overlap')


def report_counts(sample, locations):
    """Keep the map snapshot independent of the public finder."""
    if Counter((r['study_id'], r['state']) for r in locations) != Counter(
            (r[0], r[1]) for r in sample['locations']):
        raise ValueError('Location counts per study and jurisdiction differ from the snapshot')
    states = defaultdict(set)
    for row in locations:
        study = row['study_id']
        if not row['state'] or row['source'] != sample['studies'][study]['source']:
            raise ValueError(f'Check jurisdiction or registry source for {study}')
        if row['category'] != sample['studies'][study]['cancer']:
            raise ValueError(f'Check report category for {study}')
        states[study].add(row['state'])
    if set(states) != set(sample['studies']):
        raise ValueError('Missing snapshot studies in the location file')
    distribution = Counter(map(len, states.values()))
    categories = defaultdict(list)
    for study, codes in states.items():
        categories[sample['studies'][study]['cancer']].append(len(codes))
    by_category = [dict(category=name, singleStateStudies=sizes.count(1),
                        multiStateStudies=len(sizes)-sizes.count(1), distinctStudies=len(sizes))
                   for name, sizes in sorted(categories.items())]
    # Count each ID once per side even when a study lists several hospitals.
    nsw = {key for key, codes in states.items() if 'NSW' in codes}
    vic = {key for key, codes in states.items() if 'VIC' in codes}
    pair = dict(citationURL=BASE+REPORT+'#nsw-vic-studies',
                scope='NSW and VIC within this snapshot only. IDs can also occur elsewhere.',
                nswOnly=sorted(nsw-vic), vicOnly=sorted(vic-nsw), both=sorted(nsw & vic),
                distinctStudies=len(nsw | vic))
    example = 'NCT07135882'
    return dict(citationURL=BASE+REPORT+'#study-count', snapshotDate=sample['date'],
                source=BASE+REPORT+'locations.csv', locationRows=len(locations), nswVic=pair,
                studyStatePairs=sum(map(len, states.values())), distinctStudies=len(states),
                multiStateStudies=len(states)-distribution[1],
                scope='Selected report snapshot, all categories and statuses. Excludes the wider finder. No national coverage or local openings implied.',
                method='Count distinct study_id and state pairs, then count each study_id once across the file.',
                categoryCitationURL=BASE+REPORT+'#studies-by-cancer', byCategory=by_category,
                distribution=[dict(jurisdictions=n, studies=k) for n, k in sorted(distribution.items())],
                example=dict(id=example, source=sample['studies'][example]['source'],
                             locationRows=sum(r['study_id'] == example for r in locations),
                             states=sorted(states[example])))


def sample_overlap(snapshot, locations, finder_ids, counts, finder_rows, studies):
    """Compare membership without changing either selection or inferring site changes."""
    mapped = {state: set() for state in finder_ids}
    for row in locations:
        mapped[row['state']].add(row['study_id'])

    def split(a, b):
        return dict(mapTotal=len(a), finderTotal=len(b), mapOnly=sorted(a-b),
                    both=sorted(a & b), finderOnly=sorted(b-a))

    # Keep the cited example tied to the same study, even if the input order changes.
    study_id = 'NCT07135882'
    report = [r for r in locations if r['study_id'] == study_id]
    finder = [r for r in finder_rows if r['trialId'] == study_id]
    sources = {r['source'] for r in report + finder}
    if study_id not in mapped['VIC'] or not finder or study_id in finder_ids['VIC'] or len(sources) != 1:
        raise ValueError('Review the PRIME-Lung Victorian location example against both CSVs')
    example = dict(studyId=study_id, source=sources.pop(),
                   citationURL=BASE+REPORT+'#vic-nct07135882-locations',
                   mapRows=len(report), finderRows=len(finder),
                   vicMapLocalities=sorted({r['locality'] for r in report if r['state'] == 'VIC'}),
                   finderStates=sorted({r['state'] for r in finder}))

    # A Victorian map-only study can still have finder listings elsewhere.
    vic_sources = []
    for key in sorted(mapped['VIC'] - finder_ids['VIC']):
        study = snapshot['studies'][key]
        local = [r for r in locations if r['state'] == 'VIC' and r['study_id'] == key]
        elsewhere = [r for r in finder_rows if r['trialId'] == key]
        if any(r['source'] != study['source'] for r in local + elsewhere):
            raise ValueError(f'Review registry links for {key} before comparing locations')
        vic_sources.append(dict(studyId=key, title=study['title'], cancer=study['cancer'],
                                source=study['source'],
                                localities=sorted({r['locality'] for r in local}),
                                finderStates=sorted({r['state'] for r in elsewhere})))
    vic_sources.sort(key=lambda r: (r['cancer'], r['studyId']))

    # In NSW the exact same ID can have a different source URL in the two
    # files (registry record versus a hospital's source listing). Keep both.
    nsw_sources = []
    for key in sorted(mapped['NSW'] - finder_ids['NSW']):
        study = snapshot['studies'][key]
        local = [r for r in locations if r['state'] == 'NSW' and r['study_id'] == key]
        other = [r for r in finder_rows if r['trialId'] == key]
        if {r['source'] for r in local} != {study['source']}:
            raise ValueError(f'Review NSW map source for {key}')
        links = []
        for state in sorted({r['state'] for r in other}):
            urls = {r['link'] for r in other if r['state'] == state}
            if len(urls) != 1:
                raise ValueError(f'Review finder directory link for {key} in {state}')
            links.append(dict(state=state, directoryURL=urls.pop()))
        nsw_sources.append(dict(studyId=key, title=study['title'], cancer=study['cancer'],
                                mapSource=study['source'],
                                localities=sorted({r['locality'] for r in local}),
                                finderListings=links,
                                finderSources=sorted({r['source'] for r in other})))
    nsw_sources.sort(key=lambda r: (r['cancer'], r['studyId']))

    # The reverse comparison uses the finder index, not the dated report titles.
    index = {study['id']: study for study in studies}
    def finder_only(state):
        records = []
        for key in sorted(finder_ids[state] - mapped[state]):
            study = index[key]
            local = [r for r in finder_rows if r['state'] == state and r['trialId'] == key]
            map_states = sorted(code for code, ids in mapped.items() if key in ids)
            links = {r['link'] for r in local}
            if len(links) != 1 or any(r['source'] != study['sourceURL'] for r in local):
                raise ValueError(f'Review {state} finder links for {key} before comparing locations')
            records.append(dict(studyId=key, title=study['name'], cancer=study['cancer'],
                                studyStatus=study['studyStatus'], source=study['sourceURL'],
                                hospitals=sorted({r['listedName'] for r in local}),
                                directoryURL=links.pop(), summaryURL=study['citationURL'],
                                mapStates=map_states))
        return sorted(records, key=lambda r: (r['cancer'], r['studyId']))

    vic_finder = finder_only('VIC')
    nsw_finder = finder_only('NSW')
    qld_finder = finder_only('QLD')

    return dict(citationURL=BASE+REPORT+'#map-and-finder', example=example,
                victoriaMapOnly=vic_sources, victoriaFinderOnly=vic_finder,
                victoriaFinderOnlyCitationURL=BASE+REPORT+'#vic-finder-only',
                newSouthWalesMapOnly=nsw_sources, newSouthWalesMapOnlyCitationURL=BASE+REPORT+'#nsw-map-only',
                newSouthWalesFinderOnly=nsw_finder, newSouthWalesFinderOnlyCitationURL=BASE+REPORT+'#nsw-finder-only',
                queenslandFinderOnly=qld_finder, queenslandFinderOnlyCitationURL=BASE+REPORT+'#qld-finder-only',
                queenslandFinderOnlyRouteReview=dict(checked='2026-12-30',
                    scope='Automated source URL access observations only, not a new study or site verification.',
                    observations=[
                        dict(studyId='ANZUP 1606', source='https://anzup.org.au/clinical-trial/rampart/',
                             result='HTTP 200 on study page; selected hospital name present'),
                        dict(studyId='ANZUP 2102', source='https://anzup.org.au/clinical-trial/geni-airspace/',
                             result='HTTP 200 on study page; selected hospital name present'),
                        dict(studyId='ANZUP 2205', source='https://anzup.org.au/clinical-trial/daro-lipid/',
                             result='HTTP 403 on direct request; indexed source page included selected hospital name',
                             alternativeURL='https://anzup.org.au/contact/'),
                        dict(studyId='NCT05866458', source='https://www.breastcancertrials.org.au/trials/rosalie/',
                             result='Direct request reached organisation homepage; indexed source page included selected hospital name',
                             alternativeURL='https://www.breastcancertrials.org.au/'),
                    ]),
                mapSource=BASE+REPORT+'locations.csv', snapshotDate=snapshot['date'],
                finderSource=BASE+'cancer-trial-hospitals/locations.csv',
                firstListingCheck=counts['firstListingCheck'], lastListingCheck=counts['lastListingCheck'],
                method='Compare distinct study_id and trialId values within each state. Repeat across both full files for overall, ignoring state.',
                scope='Two selected lists, all statuses. Differences cannot establish changes over time, local openings or national coverage.',
                byState=[dict(state=s, **split(mapped[s], finder_ids[s])) for s in finder_ids],
                overall=split(set().union(*mapped.values()), set().union(*finder_ids.values())))


def render_sample_overlap(data):
    stamp = date.fromisoformat(data['snapshotDate']).strftime('%d %b %Y')
    checked = ' to '.join(dict.fromkeys(date.fromisoformat(data[k]).strftime('%d %b %Y')
                                        for k in ('firstListingCheck', 'lastListingCheck')))
    vic = next(r for r in data['byState'] if r['state'] == 'VIC')
    nsw = next(r for r in data['byState'] if r['state'] == 'NSW')
    qld = next(r for r in data['byState'] if r['state'] == 'QLD')
    overall = data['overall']
    example = data['example']
    study_id = example['studyId']

    def source_item(record):
        states = ', '.join(record['finderStates']) or 'No listing in this selection'
        places = ', '.join(record['localities'])
        return (f'<li><strong>{escape(record["cancer"])} · {escape(record["title"])}</strong>'
                f'<br>Victorian map locations · {escape(places)}'
                f'<br>Finder locations · {escape(states)}'
                f'<br><a href="{escape(record["source"])}" rel="noreferrer">'
                f'ANZCTR record · {escape(record["studyId"])}</a></li>')

    def nsw_source_item(record):
        places = ', '.join(record['localities'])
        listings = ' · '.join(
            f'<a href="{escape("../"+r["directoryURL"].removeprefix(BASE))}" '
            f'aria-label="{escape(r["state"]+" hospital listing for "+record["studyId"])}">{escape(r["state"])} hospitals</a>'
            for r in record['finderListings']) or 'No matching ID in the finder'
        other_sources = ''.join(
            f' · <a href="{escape(url)}" rel="noreferrer">Finder source (different URL)</a>'
            for url in record['finderSources'] if url != record['mapSource'])
        return (f'<li><strong>{escape(record["cancer"])} · {escape(record["title"])}</strong>'
                f'<br>NSW map localities · {escape(places)}'
                f'<br>Finder locations · {listings}'
                f'<br><a href="{escape(record["mapSource"])}" rel="noreferrer">'
                f'ANZCTR map record · {escape(record["studyId"])}</a>{other_sources}</li>')

    def finder_item(record, area="Victorian"):
        states = ', '.join(record['mapStates']) or 'No matching ID in the full map sample'
        places = ', '.join(record['hospitals'])
        return (f'<li><strong>{escape(record["cancer"])} · {escape(record["title"])}</strong>'
                f'<br>Study ID · {escape(record["studyId"])}'
                f'<br>{area} finder listings · {escape(places)}'
                f'<br>Finder study status · {escape(record["studyStatus"])}'
                f'<br>Map locations · {escape(states)}'
                f'<br><a href="{escape("../"+record["directoryURL"].removeprefix(BASE))}">{area} hospital listing</a> · '
                f'<a href="{escape("../"+record["summaryURL"].removeprefix(BASE))}">Study summary</a> · '
                f'<a href="{escape(record["source"])}" rel="noreferrer">Original source</a></li>')

    elsewhere = sum(bool(r['mapStates']) for r in data['victoriaFinderOnly'])
    absent = len(data['victoriaFinderOnly']) - elsewhere
    nsw_elsewhere = sum(bool(r['finderListings']) for r in data['newSouthWalesMapOnly'])
    nsw_same_source = sum(set(r['finderSources']) == {r['mapSource']} for r in data['newSouthWalesMapOnly'])
    nsw_different_source = nsw_elsewhere - nsw_same_source
    nsw_absent = len(data['newSouthWalesMapOnly']) - nsw_elsewhere
    nsw_presence = (f'All {nsw_elsewhere} have finder locations in other jurisdictions.'
                    if not nsw_absent else
                    f'{nsw_elsewhere} have finder locations in other jurisdictions; {nsw_absent} have no matching ID anywhere in the finder.')

    nsw_finder_elsewhere = sum(bool(r['mapStates']) for r in data['newSouthWalesFinderOnly'])
    nsw_finder_absent = len(data['newSouthWalesFinderOnly']) - nsw_finder_elsewhere
    nsw_finder_presence = (f'All {nsw_finder_absent} have no matching ID anywhere in the map.'
                           if nsw_finder_absent and not nsw_finder_elsewhere else
                           f'Of these, {nsw_finder_elsewhere} appear in another map jurisdiction and {nsw_finder_absent} have no matching ID anywhere in the map.')

    qld_elsewhere = sum(bool(r['mapStates']) for r in data['queenslandFinderOnly'])
    qld_absent = len(data['queenslandFinderOnly']) - qld_elsewhere
    qld_review = data['queenslandFinderOnlyRouteReview']
    access_date = date.fromisoformat(qld_review['checked']).strftime('%d %b %Y')
    qld_presence = (f'All {qld_absent} have no matching ID anywhere in the map.'
                    if qld_absent and not qld_elsewhere else
                    f'Of these, {qld_elsewhere} appear elsewhere in the map and {qld_absent} have no matching ID anywhere in the map.')
    alternatives = {row['studyId']: row['alternativeURL'] for row in qld_review['observations'] if 'alternativeURL' in row}

    def row(label, group):
        return (f'<tr><th scope="row">{label}</th><td>{len(group["mapOnly"])}</td>'
                f'<td>{len(group["both"])}</td><td>{len(group["finderOnly"])}</td></tr>')

    return f"""<details id="map-and-finder">
<summary>Why can the map and trial finder show different studies?</summary>
<p>The map is a dated sample. The <a href="../find-trials/">trial finder</a> uses a separate list of locations. Across Australia, <strong>{len(overall['both'])} study IDs appear in both lists</strong> ({overall['mapTotal']} on the map and {overall['finderTotal']} in the finder).</p>
<p>In Victoria, the map lists {vic['mapTotal']} studies and the finder lists {vic['finderTotal']}. Of these, {len(vic['both'])} have a Victorian location in both lists. <a href="#vic-nct07135882-locations">See how one lung cancer study is counted</a> or <a href="#vic-map-only">check the {len(vic['mapOnly'])} Victorian map-only records</a> and <a href="#vic-finder-only">{len(vic['finderOnly'])} Victorian finder-only records</a>. For NSW, see <a href="#nsw-map-only">{len(nsw["mapOnly"])} map-only records and their sources</a> or <a href="#nsw-finder-only">{len(nsw["finderOnly"])} NSW finder-only records</a>. In Queensland, see <a href="#qld-finder-only">{len(qld["finderOnly"])} finder-only records and their sources</a>.</p>
<table>
<caption>Study IDs by location · Map sample {stamp} · Finder listings checked {checked} · All statuses</caption>
<thead><tr><th scope="col">Area</th><th scope="col">Map only</th><th scope="col">In both</th><th scope="col">Finder only</th></tr></thead>
<tbody>
{chr(10).join(row(r['state'], r) for r in data['byState'])}
</tbody>
<tfoot>{row('Overall', overall)}</tfoot>
</table>
<p>Add “In both” to either “only” column to get that list’s total. For the overall row, count each ID once per list across all locations. Don’t add the state rows.</p>
<div id="vic-nct07135882-locations" tabindex="-1">
<h3>Why is PRIME-Lung missing from the Victorian finder results?</h3>
<p>Filter both CSVs by <strong>{study_id}</strong>. Count the ID once per file, even if several hospitals appear.</p>
<ul>
<li><strong>Map · {stamp}</strong> — {example['mapRows']} location rows across Australia, including {escape(' and '.join(example['vicMapLocalities']))} in Victoria.</li>
<li><strong>Finder · {checked}</strong> — {example['finderRows']} selected location rows in {' and '.join(example['finderStates'])}. None are in Victoria.</li>
</ul>
<p>That puts this study in “Map only” for Victoria and “In both” overall. Neither list covers every trial. A difference does not show that a site opened or closed. Ask the study team “Which Victorian hospitals are taking people in my group for {study_id}?”</p>
<p><a href="{escape(example['source'])}" rel="noreferrer">Check recruitment hospitals on ANZCTR</a> · <a href="../lung-cancer-clinical-trials/#{study_id.lower()}">Read the study summary</a> · <a href="{example['citationURL']}">Cite this example</a></p>
</div>
<div id="vic-map-only" tabindex="-1">
<h3>Which studies list Victorian locations only on the map?</h3>
<p>Of the {vic['mapTotal']} studies on the Victorian map ({stamp}), {len(vic['mapOnly'])} had no Victorian listing in the finder ({checked}). The locations below show where each list recorded the study.</p>
<p>Open the ANZCTR record and look for “Recruitment hospital”. Ask the study team which site is taking people in your group before you travel. A listed location does not confirm an opening.</p>
<ul>
{chr(10).join(source_item(record) for record in data['victoriaMapOnly'])}
</ul>
<a href="{BASE}{REPORT}#vic-map-only">Cite these Victorian records</a>
</div>
<div id="vic-finder-only" tabindex="-1">
<h3>Which Victorian finder listings are missing from the map?</h3>
<p>Of the {vic['finderTotal']} study IDs with Victorian finder locations (checked {checked}), {len(vic['finderOnly'])} have no Victorian location in the {stamp} map sample. Of these, {elsewhere} appear in the map in another state or territory and {absent} have no matching ID anywhere in the map. Different identifiers can refer to the same study; these are counts of exact IDs, not proof that a trial is absent.</p>
<p>The finder includes all statuses, including studies in follow-up. Use the original source and Victorian hospital listing to check the current position before contacting a team or arranging travel. A listing does not confirm an opening.</p>
<ul>
{chr(10).join(finder_item(record) for record in data['victoriaFinderOnly'])}
</ul>
<a href="{data['victoriaFinderOnlyCitationURL']}">Cite these Victorian finder records</a>
</div>
<div id="nsw-map-only" tabindex="-1">
<h3>Which NSW map studies have no NSW finder listing?</h3>
<p>Of the {nsw['mapTotal']} study IDs on the NSW map ({stamp}), {len(nsw['mapOnly'])} have no NSW finder listing ({checked}). {nsw_presence} Among those listed elsewhere, {nsw_same_source} use the same source URL in both files and {nsw_different_source} use different source URLs.</p>
<p>The links below preserve the sources recorded in each file. The map localities are not necessarily named hospitals; see <a href="#unnamed-sites">how numbered sites are handled</a>. If a hospital source page does not load, try the ANZCTR record. Ask the study team about NSW locations before planning a visit. A listing does not confirm an opening, and these differences do not show a site opened or closed.</p>
<ul>
{chr(10).join(nsw_source_item(record) for record in data['newSouthWalesMapOnly'])}
</ul>
<a href="{data['newSouthWalesMapOnlyCitationURL']}">Cite these NSW records</a>
</div>
<div id="nsw-finder-only" tabindex="-1">
<h3>Which NSW finder studies have no NSW map location?</h3>
<p>Of the {nsw['finderTotal']} distinct study IDs with NSW finder listings (checked {checked}), {len(nsw['finderOnly'])} have no NSW location in the {stamp} map sample. {nsw_finder_presence} Different identifiers can refer to the same study; a missing ID in this sample does not mean the study is unavailable.</p>
<p>These source-linked finder records include all study statuses, not just recruiting studies. The hospital listings and study status shown below are from the dated finder, not a confirmation of local availability. Check the original source for context. For a study listed as recruiting or with unclear status, ask the team whether the NSW hospital is taking new participants before planning a visit. A follow-up listing is not an invitation to enrol.</p>
<ul>
{chr(10).join(finder_item(record, 'NSW') for record in data['newSouthWalesFinderOnly'])}
</ul>
<a href="{data['newSouthWalesFinderOnlyCitationURL']}">Cite these NSW finder records</a>
</div>
<div id="qld-finder-only" tabindex="-1">
<h3>Which Queensland finder studies have no Queensland map location?</h3>
<p>Of the {qld['finderTotal']} distinct study IDs with Queensland finder listings (checked {checked}), {len(qld['finderOnly'])} have no Queensland location in the {stamp} map sample. {qld_presence} Different identifiers can refer to the same study; a missing ID does not mean the study is unavailable.</p>
<p>These are selected hospital listings and dated study statuses, not confirmation of local availability. For recruiting or unclear listings, ask the team whether a Queensland site is accepting enquiries for that study before travelling. A follow-up listing is not an invitation to enrol.</p>
<ul>
{chr(10).join(finder_item(record, 'Queensland') for record in data['queenslandFinderOnly'])}
</ul>
<p><strong>When a source link does not open:</strong> an automated access check on {access_date} received an access error for DARO-LIPID and reached the organisation homepage rather than the ROSALIE study page. Keep the exact study ID and use the original source, study summary or listed hospital's trial office to ask about the study. You can also try <a href="{escape(alternatives['ANZUP 2205'])}" rel="noreferrer">ANZUP's general contact page</a> or the <a href="{escape(alternatives['NCT05866458'])}" rel="noreferrer">Breast Cancer Trials website</a>. These link observations are not a new check of recruitment or eligibility.</p>
<a href="{data['queenslandFinderOnlyCitationURL']}">Cite these Queensland finder records</a>
</div>
<p>To check a row, filter both files by state and compare unique <code>study_id</code> values in the <a href="locations.csv" download="report-locations.csv">map CSV</a> with <code>trialId</code> values in the <a href="../cancer-trial-hospitals/locations.csv" download="finder-locations.csv">finder CSV</a>.</p>
<p><a href="data-library.json" download>Download ID lists (JSON, sampleOverlap)</a> · <a href="{data['citationURL']}">Cite this comparison</a></p>
</details>"""


def render_study_count(counts):
    stamp = date.fromisoformat(counts['snapshotDate']).strftime('%d %B %Y')
    example = counts['example']
    rows = []
    for group in counts['distribution']:
        n, k = group['jurisdictions'], group['studies']
        rows.append(f'<tr><th scope="row">{n}</th><td>{k}</td><td>{n*k}</td></tr>')
    return f"""<details id="study-count">
<summary>Why do {counts['distinctStudies']} studies appear {counts['studyStatePairs']} times across states and territories?</summary>
<p><strong>{counts['multiStateStudies']} of {counts['distinctStudies']} studies</strong> listed sites in more than one state or territory. If you see the same study ID at two hospitals, you can ask the study team whether the closer one is taking people in your group.</p>
<p>For example, the <a href="{escape(example['source'])}" rel="noreferrer">lung cancer study {example['id']} on ANZCTR</a> had {example['locationRows']} location entries across {len(example['states'])} states and territories ({', '.join(example['states'])}) in this sample. It counts once in each of those places and once overall.</p>
<table><caption>Full sample · {stamp} · all cancer types and study statuses</caption>
<thead><tr><th scope="col">States or territories per study</th><th scope="col">Studies</th><th scope="col">Times counted</th></tr></thead>
<tbody>
{chr(10).join(rows)}
</tbody>
<tfoot><tr><th scope="row">Total</th><td>{counts['distinctStudies']}</td><td>{counts['studyStatePairs']}</td></tr></tfoot></table>
<p>Multiply the first two columns in each row to get the third. To check the numbers, start with all {counts['locationRows']} rows in the <a href="locations.csv" download="report-locations.csv">location file (CSV)</a>. Keep one row for each combination of <code>study_id</code> and <code>state</code> to get {counts['studyStatePairs']} rows. Keep one row per <code>study_id</code> to get {counts['distinctStudies']} studies.</p>
<p>These counts cover the dated map sample only. They exclude the wider finder and cannot tell you how many trials are available in Australia. <a href="{counts['citationURL']}">Cite this table</a></p>
</details>"""


def render_category_counts(counts, sample):
    stamp = date.fromisoformat(counts['snapshotDate']).strftime('%d %B %Y')
    rows = [
        f'<tr><th scope="row">{escape(r["category"])}</th><td>{r["singleStateStudies"]}</td>'
        f'<td>{r["multiStateStudies"]}</td><td>{r["distinctStudies"]}</td></tr>'
        for r in counts['byCategory']
    ]
    total, multi = counts['distinctStudies'], counts['multiStateStudies']
    qld, both = 'ACTRN12625000197437', 'ACTRN12621000901808'
    sources = sample['studies']
    return f"""<details id="studies-by-cancer">
<summary>Compare states and territories per study by cancer type</summary>
<table><caption>Study counts by number of states or territories listed · {stamp} · all categories and statuses</caption>
<thead><tr><th scope="col">Cancer type</th><th scope="col">One only</th><th scope="col">Two or more</th><th scope="col">Total</th></tr></thead>
<tbody>
{chr(10).join(rows)}
</tbody>
<tfoot><tr><th scope="row">All types</th><td>{total-multi}</td><td>{multi}</td><td>{total}</td></tr></tfoot></table>
<p>Each category has only one or two studies. This selected sample excludes the wider finder. It cannot tell us which cancers have more trials nationally or whether a hospital has places.</p>
<p><strong>Why count states separately from hospitals?</strong> Both skin cancer studies listed two hospitals in Brisbane. <a href="{escape(sources[qld]['source'])}" rel="noreferrer">{qld}</a> listed only those two. <a href="{escape(sources[both]['source'])}" rel="noreferrer">{both}</a> also listed a Sydney hospital.</p>
<p><strong>Before travelling, ask</strong> “Is the closer hospital taking people in my study group? Which visits would I need to make there?”</p>
<p>To check the table, group the <a href="locations.csv" download="report-locations.csv">location records (CSV)</a> by <code>category</code> and <code>study_id</code>. Count different <code>state</code> codes for each ID, including territories. Count each ID once, under “One only” or “Two or more”.</p>
<p><a href="{counts['categoryCitationURL']}">Cite this table</a> · <a href="#study-count">Check the full sample totals</a> · <a href="../interstate-cancer-trials/">Questions about interstate trials</a></p>
</details>"""


def render_state_example(counts, sample):
    pair = counts['nswVic']
    stamp = date.fromisoformat(counts['snapshotDate']).strftime('%d %B %Y')
    shared = len(pair['both'])
    nsw, vic = len(pair['nswOnly']), len(pair['vicOnly'])
    rows = []
    for key, label in [('nswOnly', 'NSW only'), ('vicOnly', 'VIC only'), ('both', 'Both')]:
        for study in sorted(pair[key], key=lambda i: (sample['studies'][i]['cancer'], i)):
            record = sample['studies'][study]
            rows.append(f'<tr><th scope="row"><a href="{escape(record["source"])}" rel="noreferrer">'
                        f'{escape(record["cancer"])}<br><span>{escape(study)}</span></a></th><td>{label}</td></tr>')
    return f"""<details id="nsw-vic-studies">
<summary>Which studies did NSW and Victoria share?</summary>
<p><strong>{shared} of {pair['distinctStudies']} studies appeared in both states.</strong> In the {stamp} sample, NSW listed {nsw+shared} studies and Victoria listed {vic+shared}. Counting the shared IDs once gives {nsw+shared} + {vic+shared} − {shared} = {pair['distinctStudies']} distinct studies.</p>
<p>Within this pair, {nsw} appeared only in NSW and {vic} only in Victoria. A study could also have sites elsewhere. This comparison covers all statuses in the {counts['distinctStudies']}-study report sample, separate from the <a href="#compare-states">wider finder</a>. It cannot confirm local openings.</p>
<p><strong>Before travelling, ask the study team</strong> “I found the same study ID in both states. Is the closer hospital taking people in my group, and which visits could I have there?”</p>
<details>
<summary>Check the {pair['distinctStudies']} study IDs on ANZCTR</summary>
<table><caption>Locations in the {stamp} sample · registry records may have changed</caption>
<thead><tr><th scope="col">Cancer type and study ID</th><th scope="col">Listed in</th></tr></thead>
<tbody>
{chr(10).join(rows)}
</tbody></table>
</details>
<p>To check the count, filter the <a href="locations.csv" download="report-locations.csv">location CSV</a> to NSW and VIC in <code>state</code>. Keep each <code>study_id</code> once per state. IDs that remain twice are shared.</p>
<p><a href="{pair['citationURL']}">Cite this comparison</a> · <a href="../interstate-cancer-trials/">Plan for interstate visits</a></p>
</details>"""


def area_overlap(site, counts):
    """Show the difference between counting distinct studies per state and per area."""
    sample = json.loads((site / REPORT / 'snapshot.json').read_text())
    stamp = date.fromisoformat(sample['date']).strftime('%d %B %Y')
    example = 'ACTRN12620000291987'
    source = escape(sample['studies'][example]['source'])
    nsw = next(r for r in counts if r['state'] == 'NSW')
    rows = [
        f'<tr><th scope="row">{escape(r["state"])}</th><td>{r["distinct_studies"]}</td>'
        f'<td>{r["studies_in_multiple_areas"]}</td><td>{r["study_area_pairs"]}</td></tr>'
        for r in counts]
    return f"""<details id="area-overlap">
<summary>Why can the same study appear in several areas?</summary>
<p>Hospitals in different towns can take part in the same study. In NSW, <strong>{nsw["studies_in_multiple_areas"]} of {nsw["distinct_studies"]} studies</strong> listed sites in more than one map area. Adding the six area counts gives {nsw["study_area_pairs"]} because some studies count more than once.</p>
<p><strong>One study, five locations.</strong> This <a href="../multiple-myeloma-clinical-trials/#{example.lower()}">multiple myeloma study</a> stopped early. Its <a href="{source}" rel="noreferrer">registry record ({example})</a> lists two sites in the Sydney area (Concord and Darlinghurst) and one each in Albury, Lismore and Orange. That counts as four areas and one NSW study.</p>
<p>When comparing sites for a study you’re considering, ask the team “Is the closer hospital taking people in my group? Which visits would I still need to travel for?”</p>
<table><caption>Studies by state or territory · {stamp} sample · all study statuses</caption>
<thead><tr><th scope="col">State or territory</th><th scope="col">Studies</th><th scope="col">Studies in 2+ areas</th><th scope="col">Area counts added</th></tr></thead>
<tbody>
{chr(10).join(rows)}
</tbody></table>
<p>These figures cover the {len(sample["studies"])} selected studies in this report, separate from the wider finder. They cannot confirm available places. A study can also appear in several states, so <a href="#study-count">count each study once across Australia</a>.</p>
<p>To check the counts, group the <a href="locations.csv" download="report-locations.csv">location rows (CSV)</a> by <code>state</code>. Count each <code>study_id</code> once, then count how many IDs appear in two or more different <code>map_area</code> values. For the last column, count each ID once per area.</p>
<p><a href="postcode-coverage.csv" download>Download state and territory counts (CSV)</a> · <a href="{BASE}{REPORT}#area-overlap">Cite this comparison</a></p>
</details>"""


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
        frequency = Counter(r['study_id'] for r in local)
        ids = set(frequency)
        coded = {r['study_id'] for r in local if r['reported_postcode'].strip()}
        blanks = [r for r in local if not r['reported_postcode'].strip()]
        missing = ids - coded
        totals.append(dict(snapshot_date=sample['date'], state=state, map_area=area,
                           location_rows=len(local), rows_without_postcode=len(blanks),
                           distinct_studies=len(ids), studies_without_postcode=len(missing),
                           source=BASE+REPORT+'locations.csv', method=BASE+REPORT+'#area-gaps',
                           studies_with_multiple_entries=sum(n > 1 for n in frequency.values()),
                           counting_method=BASE+REPORT+'#area-studies'))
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
    repeated = [r for r in totals if r['studies_with_multiple_entries']]
    rows = [f'<tr><th scope="row">{escape(r["map_area"])}</th><td>{r["location_rows"]}</td>'
            f'<td>{r["distinct_studies"]}</td><td>{r["studies_with_multiple_entries"]}</td></tr>'
            for r in repeated]
    example = 'NCT07221357'
    sites = [r for r in locations if r['study_id'] == example and r['map_area'] == 'Sydney']
    if len(sites) < 2:
        raise ValueError('Review the Sydney example before replacing the map sample')
    names = [f'<li>{escape(r["registry_site_label"])} · {escape(r["locality"])}</li>' for r in sites]
    source = escape(sample['studies'][example]['source'])
    comparison = f"""<details id="area-studies">
<summary>Why are there more locations than studies?</summary>
<p>One study can run at several hospitals. The map counts its study ID once in each area. Each location gets its own entry.</p>
<p>For example, this <a href="../bowel-cancer-clinical-trials/#{example.lower()}">bowel cancer study</a> has {len(sites)} Sydney entries under one ID in the <a href="{source}" rel="noreferrer">ANZCTR registry ({example})</a>.</p>
<ul>{''.join(names)}</ul>
<a hidden href="#count" data-example="{example}">Clear map filters and show these Sydney locations</a>
<p><strong>Before travelling, ask the study team</strong> “Is this hospital taking people in my group? Which visits would I need to make here, and which could I have closer to home?”</p>
<table><caption>Areas with more than one entry for a study · {len(repeated)} of {len(totals)} areas in the {stamp} sample</caption>
<thead><tr><th scope="col">Area</th><th scope="col">Entries</th><th scope="col">Studies</th><th scope="col">Studies with 2+ entries</th></tr></thead>
<tbody>
{chr(10).join(rows)}
</tbody></table>
<p>These counts include all study statuses. They cover only this sample, separate from the wider finder. They cannot confirm open places. See <a href="#area-overlap">how to count a study listed in several areas</a>.</p>
<p>To check the table, group the <a href="locations.csv" download="report-locations.csv">location rows (CSV)</a> by <code>map_area</code>. Count each <code>study_id</code> once in that area. For the last column, count only IDs with two or more rows there.</p>
<p><a href="area-coverage.csv" download>Download all {len(totals)} areas (CSV)</a> · <a href="{BASE}{REPORT}#area-studies">Cite this table</a></p>
</details>"""
    return totals, section, comparison


def directory_coverage(studies, rows, records):
    """Compare each study and jurisdiction before counting listings across states."""
    index = {s['id']: s for s in studies}
    directory_links = {}
    for study in studies:
        for loc in study['sites']:
            key = study['id'], loc['state']
            if directory_links.setdefault(key, loc['directoryURL']) != loc['directoryURL']:
                raise ValueError(f'Conflicting directory links for {key}')
    expected = defaultdict(list)
    for row in rows:
        key = row['trialId'], row['state']
        if (row['link'] != directory_links.get(key) or
                row['source'] != index[key[0]]['sourceURL']):
            raise ValueError(f'Finder CSV link or source mismatch for {key}')
        expected[key].append(row['listedName'])

    regions = defaultdict(list)
    for record in records:
        key = record['trialId'], record['state']
        trial, state = key
        names = expected.pop(key, None)
        if names is None or sorted(names) != sorted(record['sites']):
            raise ValueError(f'Unexpected, repeated or changed directory listing for {key}')
        study = index[trial]
        if (record['source'] != study['sourceURL'] or record['study'] != study['citationURL']
                or record['link'] != directory_links[key]
                or any(record[k] != study[k] for k in ('listingChecked', 'studyStatus', 'cancer', 'name'))):
            raise ValueError(f'Directory metadata mismatch for {key}')
        regions[trial].append(state)
    if expected:
        raise ValueError(f'Missing directory listings for {sorted(expected)}')

    multiple = [dict(id=trial, name=index[trial]['name'], cancer=index[trial]['cancer'],
                     studyStatus=index[trial]['studyStatus'], citationURL=index[trial]['citationURL'],
                     states=sorted(states))
                for trial, states in regions.items() if len(states) > 1]
    multiple.sort(key=lambda item: (item['cancer'], item['name'], item['id']))
    return dict(citationURL=BASE+REPORT+'#interstate-listings',
                studyStatePairs=len(records), multiStateStudies=len(multiple),
                singleStateStudies=len(regions)-len(multiple), listings=multiple)


def finder_counts(studies, rows):
    """Validate the one-to-many join without expanding the dated report sample."""
    states = ('ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA')
    index = {s['id']: s for s in studies}
    if len(index) != len(studies) or not all(index):
        raise ValueError('Expected one finder record per study ID')
    expected = [(s['id'], loc['state'], loc['name']) for s in studies for loc in s['sites']]
    actual = [(r['trialId'], r['state'], r['listedName']) for r in rows]
    if sorted(expected) != sorted(actual) or len(set(actual)) != len(actual):
        raise ValueError('Finder locations differ from index or repeat a study and site')
    if any(r['state'] not in states or not r['listedName'].strip() or
           r['listingChecked'] != index[r['trialId']]['listingChecked'] for r in rows):
        raise ValueError('Review finder jurisdiction, site name or listing date')

    def counts(group):
        return dict(studies=len({r['trialId'] for r in group}), entries=len(group),
                    siteNames=len({(r['state'], r['listedName']) for r in group}))

    dates = sorted({r['listingChecked'] for r in rows})
    return dict(citationURL=BASE+REPORT+'#finder-counts',
                firstListingCheck=dates[0], lastListingCheck=dates[-1],
                inputs=['study-index.json', 'finder-locations.csv', 'trial-sites.json'],
                join='Match each finder-locations.csv trialId to study-index.json studies[].id. Group by trialId and state. Match each group to one trial-sites.json record with the same site names.',
                method='Count distinct IDs with locations, all location rows and exact (state, listedName) pairs. Recount IDs across the file for the total. Count IDs in two or more jurisdictions once each for multiStateStudies.',
                scope='Selected finder listings across all statuses. Site names may vary. Zero means no rows in this selection. No local availability or national coverage implied. Excludes the separate map sample.',
                totals=counts(rows), byState=[
                    dict(state=state, directoryURL=BASE+'cancer-trial-hospitals/#'+state.lower(),
                         **counts([r for r in rows if r['state'] == state])) for state in states])


def render_interstate(counts, dates):
    directory = counts['directory']
    groups = defaultdict(list)
    for item in directory['listings']:
        url = escape(item['citationURL'].removeprefix(BASE))
        groups[item['cancer']].append(
            f'<dt><a href="../{url}">{escape(item["name"])}</a></dt>'
            f'<dd><strong>{", ".join(item["states"])}</strong> · {escape(item["studyStatus"])}'
            f'<br>{escape(item["id"])}</dd>')
    panels = '\n'.join(f'<details><summary>{escape(cancer)} ({len(items)})</summary>'
                       f'<dl>{"".join(items)}</dl></details>' for cancer, items in groups.items())
    return f"""<div id="interstate-listings" tabindex="-1">
<h3>Which studies list sites in more than one state or territory?</h3>
<p><strong>{directory['multiStateStudies']} of {counts['totals']['studies']} studies</strong> in this selection list sites in more than one state or territory. Listings checked {dates}. Includes closed studies.</p>
<p>Choose a cancer type, then a study to see the hospitals and original source. Status applies to the whole study. Ask the team whether your group is open at a site closer to home.</p>
{panels}
<p><a href="../interstate-cancer-trials/">Questions to ask before travelling interstate</a> · <a href="{directory['citationURL']}">Cite this list</a></p>
</div>"""


def render_comparison(counts, dates):
    comparison = counts['comparison']
    example = next(pair for pair in comparison['pairs']
                   if pair['first'] == 'NSW' and pair['second'] == 'VIC')
    return f"""<div id="compare-states" tabindex="-1">
<h3>Compare two states or territories</h3>
<p>See which studies list hospitals in both places and which appear in just one of the two. A study may also run elsewhere.</p>
<p id="state-example">Of the {example['total']} distinct studies listed across NSW and Victoria, {example['both']} appear in both, {example['firstOnly']} in NSW alone and {example['secondOnly']} in Victoria alone. Use the state links above to check hospitals.</p>
<div id="state-tool" hidden>
<p>Filter both lists by cancer type. In the CSV, find a study by the title on your appointment sheet (<code>study_title</code>), short study name (<code>study_name</code>) or ID. Open the summary or hospital links to check the source. The saved CSV includes a hospital note for each state: a blank link with no listing does not rule out other hospitals. It also links back to this comparison.</p>
<div class="state-fields"><label>First location<select id="state-first" autocomplete="off"></select></label>
<label>Second location<select id="state-second" autocomplete="off"></select></label>
<label class="state-type">Cancer type<select id="state-cancer" autocomplete="off"><option value="">All cancer types</option></select></label></div>
<p id="state-total" role="status"></p>
<div id="state-groups"></div>
<button id="state-export" type="button">Download comparison (CSV)</button>
</div>
<p>Selected finder listings checked {dates}, including closed studies. A missing listing does not rule out other hospitals. Ask the study team about local openings before travelling.</p>
<p>We count each study ID once across both lists. The separate map sample is excluded. <a href="{comparison['citationURL']}">Cite the comparison tool</a></p>
</div>"""


def render_finder_counts(data):
    counts = data['finderCounts']
    dates = ' to '.join(dict.fromkeys(date.fromisoformat(counts[k]).strftime('%d %b %Y')
                                      for k in ('firstListingCheck', 'lastListingCheck')))

    def row(label, group):
        return (f'<tr><th scope="row">{label}</th><td>{group["studies"]}</td>'
                f'<td>{group["entries"]}</td><td>{group["siteNames"]}</td></tr>')

    body = '\n'.join(row(f'<a href="../{r["directoryURL"].removeprefix(BASE)}">{r["state"]}</a>', r)
                     for r in counts['byState'])
    example = next((r for r in counts['byState'] if r['siteNames'] == 1 and r['studies'] > 1), None)
    note = (f'In the {example["state"]} listings, {example["studies"]} studies share one site name. '
            if example else 'Different studies can also list the same site. ')
    total = counts['totals']
    return f"""<div id="finder-counts" tabindex="-1">
<h3>How many studies are listed in my state?</h3>
<p>The <a href="../find-trials/">finder</a> lists <strong>{total['studies']} studies</strong> with {total['entries']} location entries. Choose a state or territory to see its listings. A zero means we have no entries here. Other studies may exist.</p>
<table>
<caption>Finder listings checked {dates} · All study statuses</caption>
<thead><tr><th scope="col">State or territory</th><th scope="col">Studies</th><th scope="col">Location entries</th><th scope="col">Site names</th></tr></thead>
<tbody>
{body}
</tbody>
<tfoot>{row('Overall', total)}</tfoot>
</table>
<p>One study can list several sites and appear in several states. Count it once overall. {note}Names can vary across listings. Only the study team can confirm local places.</p>
<p><a href="#map-and-finder">Compare these listings with the dated map sample</a></p>
{render_comparison(counts, dates)}
{render_interstate(counts, dates)}
<h4>How to reproduce the totals</h4>
<ol>
<li>Check the three finder files against the <a href="#library-checklist">SHA-256 checklist</a>. Keep the separate map sample out of this calculation.</li>
<li>Match each <code>trialId</code> in <a href="#data-library-finder-locations-csv">finder-locations.csv</a> to one <code>id</code> under <code>studies</code> in <a href="#data-library-study-index-json">study-index.json</a>. Keep every location row.</li>
<li>Group the CSV by study ID and state. Each group matches one of the {counts['directory']['studyStatePairs']} records in <a href="#data-library-trial-sites-json">trial-sites.json</a>. Count an ID once in the interstate list if it appears in at least two states or territories.</li>
<li>For each state, count distinct IDs, all rows and distinct <code>listedName</code> values. For the overall row, count IDs across the whole CSV and pair each exact name with its state.</li>
</ol>
<p><a href="{counts['citationURL']}">Cite this table</a> · <a href="#library-manifest">Get counts and method in JSON</a></p>
</div>"""


def catalogue(site):
    files = []
    inputs = {}
    snapshot = json.loads((site / REPORT / 'snapshot.json').read_text())
    snapshot_date = snapshot['date']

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
        if path in (REPORT+'locations.csv', 'study-index.json', 'cancer-trial-hospitals/locations.csv', 'trial-sites.json'):
            inputs[path] = rows
        values = list(rows.values()) if isinstance(rows, dict) else rows
        if not values:
            raise ValueError(f'Empty download: {path}')
        if date_field == 'snapshot.json.date':
            dates = [snapshot_date]
            if 'study_status_' + snapshot_date.replace('-', '_') not in values[0]:
                raise ValueError('Location CSV status date differs from the report')
        elif date_field in ('date', 'reviewedOn'):
            dates = [data[date_field]]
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

    add(report, REPORT+'postcode-coverage.csv', 'Postcode coverage and area overlap by state and territory',
        'jurisdictions', None, 'snapshot_date', 'Snapshot', {
            'location_rows': 'All location entries in the jurisdiction, including repeats.',
            'rows_without_postcode': 'Entries with missing or uncertain postcodes.',
            'distinct_studies': 'Unique study IDs in this jurisdiction across all categories and statuses.',
            'studies_with_postcode': 'IDs with at least one reported postcode here.',
            'studies_without_postcode': 'IDs with no reported postcode here. Do not sum across areas.',
            'source': 'Original map CSV with registry links.', 'method': 'Worked NSW example.',
            'study_area_pairs': 'Sum of distinct study counts across areas in this jurisdiction.',
            'studies_in_multiple_areas': 'Study IDs in at least two different map areas here.',
            'area_method': 'How to count studies across areas.'})

    add(report, REPORT+'area-coverage.csv', 'Study counts and postcode coverage by map area',
        'map areas', None, 'snapshot_date', 'Snapshot', {
            'map_area': 'Approximate grouping of localities in the dated map.',
            'location_rows': 'All location entries in this area, including repeats.',
            'rows_without_postcode': 'Entries with missing or uncertain postcodes.',
            'distinct_studies': 'Unique IDs in this area across all statuses.',
            'studies_without_postcode': 'IDs with no postcode anywhere in this area. Do not sum across areas.',
            'studies_with_multiple_entries': 'Distinct IDs with at least two location rows in this area.',
            'counting_method': 'How to count repeated study IDs within an area.',
            'source': 'Map file with registry links.', 'method': 'Area comparison and counting steps.'})

    evidence = 'Research and travel resources'
    add(evidence, 'cancer-clinical-trials/research.csv', 'Research papers', 'papers', None,
        'guide_prepared', 'Guides prepared', {
            'journal_issue_month': 'Journal issue month. Online publication may differ.',
            'pmid': 'PubMed identifier.', 'doi': 'Digital object identifier of the paper.',
            'pubmed_epub_date': 'PubMed electronic publication date. Blank if absent.',
            'pubmed_url': 'Source for identifiers and the PubMed date.',
            'online_date': 'Online sort date. PubMed first, then journal or Crossref. Blank if unconfirmed.',
            'online_date_source': 'Source used for the online sort date.',
            'online_date_source_url': 'Evidence for the online sort date.',
            'first_edition_date': 'Earlier edition where identified. Excluded from sorting.',
            'first_edition_source_url': 'Evidence for the earlier edition.',
            'publication_url': 'Original paper.', 'date_source_url': 'Issue date evidence.',
            'guide_url': 'Plain-language summary.'})
    add(evidence, REPORT+'marker-evidence.csv', 'Biomarker examples', 'term references', None,
        'sample_date', 'Examples selected', {
            'study_id': 'Count each study ID once, even if several terms occur in the same rule.',
            'term': 'Finder wording. The ROSETTA registry record abbreviates MSI-high as MSI-H.',
            'term_guide': 'Explanation of the term in a cancer guide or the report.',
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
            'help_url': 'Official help page for the home jurisdiction.',
            'language_service': 'Additional general interpreter information for SA, NT and WA. Blank elsewhere means no separate route recorded.',
            'language_phone': 'General interpreter contact in Australia. In NT this number is for the Interpreting and Translating Service NT only. Direct claim questions to the travel office.',
            'language_steps': 'Suggested steps for requesting language help. Availability and costs require confirmation.',
            'language_url': 'Official source for general interpreter help.',
            'language_review': 'Date the additional language route was checked.',
            'medical_reimbursement': 'WA specialist medical reimbursement steps from official_url. Blank where not reviewed.',
            'medical_advance': 'WA specialist medical advance application steps from official_url. Approval is not guaranteed.',
            'forms_review': 'Date the separate medical form steps were checked.',
            'trial_rule_url': 'NSW and VIC non-commercial trial rules or QLD section 2.2 exclusion. For VIC see pages 6, 7 and 21. Blank means no rule recorded.',
            'office_url': 'Queensland contact directory for separate specialist visits.',
            'appointment_steps': 'NSW trial and referral questions on Form 1 or QLD attendance evidence for separate specialist visits, or VIC online claim steps.',
            'accommodation_steps': 'QLD confirmation for approved stays or VIC questions about an extra night before flying home.',
            'travel_review': 'Date the trial rule and claim steps were checked.',
            'trial_form_url': 'NSW Form 1, page 2, or VIC Specialist Confirmation Form for online claims.',
            'forms_checker_url': 'NSW IPTAAS form selection tool.',
            'interstate_nearest': 'Nearest interstate service for Victorian rural and regional zones. Blank interstate fields mean not reviewed.',
            'interstate_steps': 'Written confirmation for a service unavailable in Victoria, for all Victorian zones.',
            'interstate_rule_url': 'VPTAS interstate referral rules, page 9.',
            'interstate_letter': 'VIC specialist letter for travel beyond the closest service. Separate from online attendance confirmation.',
            'interstate_letter_url': 'VPTAS supporting documents, page 18.',
            'flight_booking': 'VIC commercial flight questions before paying. Blank flight fields elsewhere mean not reviewed.',
            'flight_confirmation': 'VIC clinician confirmation in addition to the usual claim documents.',
            'flight_form_url': 'Victorian Flight Confirmation Form.',
            'flight_evidence': 'Proof of airfare costs for VPTAS.',
            'flight_rule_url': 'VPTAS commercial flights and change charges, page 14. See also pages 12, 13, 15 and 18.',
            'flight_review': 'Date the Victorian flight sources were checked.',
            'flight_change': 'VIC specialist evidence for extra flight charges after a treatment schedule change.',
            'flight_flexible': 'VIC exceptional circumstances for flexible fares. Confirm with VPTAS before paying.',
            'flight_flexible_url': 'VPTAS flexible fare exception, page 15.',
            'accommodation_rule_url': 'VIC overnight stay conditions and specialist confirmation, pages 16–18.',
            'accommodation_invoice': 'VIC commercial accommodation tax invoice details.',
            'accommodation_invoice_url': 'VPTAS invoice checklist, page 12.',
            'accommodation_review': 'Date the separate Victorian accommodation guidance was checked.',
            'accommodation_change': 'Victorian evidence rule and practical questions for an unused room charge after a specialist changes treatment dates.',
            'accommodation_change_url': 'Victorian guidance on charges for unused accommodation after a schedule change.',
            'support_admission': 'NSW and VIC patient and support-person accommodation during hospital admission; rules differ by home jurisdiction. Blank elsewhere means no separate review.',
            'support_admission_url': 'NSW IPTAAS section 4.2.5, page 21, or VPTAS page 17 (see also pages 16 and 18).',
            'support_travel': 'NSW escort claim questions or VIC specialist confirmation and separate drop-off and pick-up travel questions.',
            'support_travel_url': 'NSW IPTAAS section 3.7, page 15, or VPTAS page 10 (see also page 13).',
            'support_review': 'Date the support-person guidance was checked.',
            'bulk_bill_booking': 'NSW direct accommodation billing conditions and questions before booking. Blank bulk_bill fields elsewhere mean no separate review.',
            'bulk_bill_provider_url': 'NSW Health list of registered accommodation providers.',
            'bulk_bill_approval': 'NSW Form 3 and written approval timing, including return stays.',
            'bulk_bill_rule_url': 'IPTAAS assessment guidelines section 5.5, page 24 (see also page 25 for subsidy limits).',
            'bulk_bill_application_url': 'IPTAAS Form 3, provider responsibilities, page 3.',
            'bulk_bill_checkout': 'NSW Form 2 and supporting evidence to finalise accommodation billing.',
            'bulk_bill_finalise_url': 'IPTAAS Form 2, additional travel and accommodation claims.',
            'bulk_bill_self_pay': 'NSW tax invoice evidence for self-paid for-profit or not-for-profit accommodation.',
            'bulk_bill_invoice_url': 'IPTAAS assessment guidelines sections 4.2.1 and 4.2.2, page 20.',
            'bulk_bill_review': 'Date the NSW accommodation billing guidance was checked.',
            'limitation': 'Check the trial funding conditions and confirm the visit with the scheme.'})
    add(evidence, 'cancer-research.json', 'Evidence behind the cancer guides', 'cancer guides',
        'pages', 'checked', 'Guides checked', {
            'trials': 'Selected study summaries.', 'markers': 'Biomarker explanations.',
            'papers': 'Research summaries. Each of these three groups includes source URLs.'})
    add(evidence, 'public-guides.json', 'Public page directory', 'pages', 'pages',
        'updated', 'Page updates where supplied', {
            'url': 'Canonical page.', 'sources': 'References listed for the page.',
            'updated': 'Optional page date. Missing dates are unknown.'})
    # Supplementary evidence is not an input to either location-counting sample.
    teletrial_path = 'cancer-trial-hospitals/teletrial-networks.json'
    networks = json.loads((site / teletrial_path).read_text(encoding='utf-8'))
    add('Supplementary teletrial evidence', teletrial_path, 'Published teletrial examples',
        'GI Cancer Trials study examples', 'studies', 'reviewedOn', 'Network source read', {
            'name': 'Study name in the network source; not a registry identifier. Do not join by name.',
            'studySource': 'Original GI Cancer Trials study page.',
            'sourceStatus': 'Study-wide source label when reviewed, including conflicting labels. Not a local opening.',
            'clusters': 'Published primary and satellite site groups. Count each satellite within its primary group; these are relationships, not distinct hospitals.'})
    supplement = networks['finderEvidence']
    files[-1]['supplementaryEvidence'] = dict(
        scope=networks['coverage'],
        primarySatelliteRelationships=sum(len(cluster['satellites']) for study in networks['studies'] for cluster in study['clusters']),
        collection='finderEvidence',
        count=len(supplement),
        unit='separate historical finder case records',
        fields={
            'studyId': 'Exact registry ID; join only to id in study-index.json. Not an additional finder or report study.',
            'sourcePublishedOn': 'Publication date of the historical account.',
            'sourceReviewedOn': 'Date that account was read. Neither date confirms an opening.',
            'sourcePublisher': 'Publisher of the historical account.',
            'sourceURL': 'Historical source; separate from the original registry studySource.',
            'coordinatorSource': 'Study coordinator source.',
            'primary': 'Primary site in the historical account.',
            'satellite': 'Satellite site in the historical account; not a new finder location.',
            'reportedArrangement': 'What the source reported; not a confirmed plan for your visits.',
            'limitations': 'Current arrangements and availability are unconfirmed.',
            'citationURL': 'Trialwise explanation with original evidence links.'},
        cases=[{k: case[k] for k in ('studyId', 'studyName', 'sourcePublishedOn', 'sourceReviewedOn',
                'sourceURL', 'studySource', 'citationURL')} for case in supplement],
        networkURL=BASE+'cancer-trial-hospitals/#teletrial-network',
        networkSource=networks['networkSource'], modelSource=networks['modelSource'])
    studies = inputs['study-index.json']
    rows = inputs['cancer-trial-hospitals/locations.csv']
    counts = finder_counts(studies, rows)
    counts['directory'] = directory_coverage(studies, rows, inputs['trial-sites.json'])
    ids = {r['state']: {loc['trialId'] for loc in rows if loc['state'] == r['state']}
           for r in counts['byState']}
    counts['comparison'] = dict(
        citationURL=BASE+REPORT+'#compare-states',
        exportFields=dict(study_title='Title shown in the comparison and patient study sheet, or study name if the title is unavailable.',
                          study_name='Study name in study-index.json.',
                          study_summary_url='Canonical Trialwise study summary anchor. Join by study_id, not by title.',
                          **{'<state>_hospitals_note': 'A note for each selected jurisdiction explaining its hospital link or absence of a link. A zero in <state>_listed means no listing in this finder selection, not no hospitals. A listed hospital does not confirm local availability.',
                             'comparison_url': 'Stable comparison tool URL. Selected finder listings only, separate from the dated map sample.'}),
        method='The published pairs include all cancer types. To reproduce a filtered comparison, first select study-index.json studies whose cancer field exactly matches the chosen label. Count distinct finder IDs per jurisdiction. For each pair, group by inclusion in both, first alone or second alone. Other jurisdictions are ignored.',
        pairs=[dict(first=a, second=b, both=len(ids[a] & ids[b]),
                    firstOnly=len(ids[a] - ids[b]), secondOnly=len(ids[b] - ids[a]),
                    total=len(ids[a] | ids[b])) for a in ids for b in ids if a < b])
    return dict(version=1, url=LIBRARY, scope=LIMIT, reuse=REUSE, reuseTerms=REUSE_URL, files=files, finderCounts=counts,
                sampleOverlap=sample_overlap(snapshot, inputs[REPORT+'locations.csv'], ids, counts, rows, studies),
                reportCounts=report_counts(snapshot, inputs[REPORT+'locations.csv']))


def checksum_list(data):
    """Use the download names. Two different source URLs end in locations.csv."""
    names = [f['filename'] for f in data['files']]
    if len(names) != len(set(names)) or any(
            not name.isascii() or not name[0:1].isalnum()
            or not all(c.isalnum() or c in '._-' for c in name) for name in names):
        raise ValueError('Downloads need unique, safe filenames')
    return ''.join(f"{f['sha256']} *{f['filename']}\n" for f in data['files'])


def render(data):
    out = ['<section id="data-library" aria-labelledby="library-title">',
           '<h2 id="library-title">Open Trialwise Data Library</h2>',
           '<p class="lead">Choose the finder for study listings or the dated report to reproduce the map. '
           'The samples overlap. Published teletrial examples are supplementary evidence, not extra study listings.</p>',
           '<p>'+LIMIT+'</p>',
           '<nav aria-label="Data library shortcuts"><a href="#finder-counts">Finder counts by state</a>'
           '<a href="#compare-states">Compare two states</a>'
           '<a href="#interstate-listings">Find studies listed across states</a>'
           '<a href="#data-library-teletrial-networks-json">Teletrial evidence</a>'
           '<a href="#check-downloads">Check your downloads offline</a></nav>']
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
        extra = ''
        if 'supplementaryEvidence' in f:
            evidence = f['supplementaryEvidence']
            extra = (
                f"<p>{evidence['primarySatelliteRelationships']} published primary-to-satellite relationships; "
                f"plus {evidence['count']} separate historical finder case. {escape(evidence['scope'])}</p>"
                f'<p><a href="{evidence["networkURL"]}">Read the network examples</a> · '
                f'<a href="{evidence["networkSource"]}">GI Cancer Trials source</a> · '
                f'<a href="{evidence["modelSource"]}">Australian Teletrial Program</a></p>')
            definitions += '<dt>finderEvidence</dt><dd>Separate historical accounts linked by exact ID; not counted in studies or either listing sample.</dd>'
            definitions += ''.join(f'<dt>{escape(k)}</dt><dd>{escape(v)}</dd>' for k, v in evidence['fields'].items())
            for case in evidence['cases']:
                published = date.fromisoformat(case['sourcePublishedOn']).strftime('%d %b %Y')
                reviewed = date.fromisoformat(case['sourceReviewedOn']).strftime('%d %b %Y')
                definitions += (f'<dt>{escape(case["studyId"])}</dt><dd><a href="{escape(case["citationURL"])}">'
                                f'{escape(case["studyName"])} case</a> · published {published}; source read {reviewed}. '
                                f'<a href="{escape(case["sourceURL"])}">Historical account</a> · '
                                f'<a href="{escape(case["studySource"])}">Registry record</a>.</dd>')
        anchor = f['citationURL'].split('#')[1]
        out.append(f"""<div class="library-item" id="{anchor}"><div><strong>{title}</strong>
<code class="download-name">{escape(f['filename'])}</code>
<div>{count}</div><small>{f['dateMeaning']} · {dates}</small>{extra}</div>
<a href="{href}" download="{f['filename']}" aria-label="Download {title} ({fmt})">{fmt} ↓</a>
<details><summary>Key fields and checksum<span> for {title}</span></summary><dl>{definitions}<dt>SHA-256</dt><dd><code>{f['sha256']}</code></dd></dl></details></div>""")
    out.extend([render_finder_counts(data),
                '<p>For the separate map CSV, count distinct <code>study_id</code> values.</p>',
                '<div id="dataset-reuse-v1"><h3>Data credits and reuse terms</h3>'
                '<p><small>Version 1 · 21 December 2026</small></p>'
                '<p>Trialwise Australia compiled the public study index and the dated access report from the cited sources. '
                'The files are available to read, download and cite when checking our published findings. '
                'Registry records and other third-party material remain subject to their original terms. '
                'Trialwise does not grant a blanket open-data licence or additional rights to those records.</p>'
                '<p>For reuse, check the <a href="https://www.anzctr.org.au/Support/Terms.aspx">ANZCTR terms</a> '
                'and the <a href="https://clinicaltrials.gov/terms-conditions">ClinicalTrials.gov terms</a> '
                'as applicable, plus any other cited source terms. Preserve attribution, dates and descriptions of changes. '
                'Check current registry records before using the data as current listings.</p>'
                '<p>'+REUSE+'</p></div>',
                f"""<div id="check-downloads">
<h3>Check your downloads offline</h3>
<p>Save the checklist with your files before opening them in a spreadsheet. A match means the file is identical to the listed version. It cannot tell you whether a study is still open.</p>
<a id="library-checklist" href="SHA256SUMS.txt" download>Download SHA-256 checklist for {len(data['files'])} files (TXT)</a>
<details><summary>How to check one file or the whole collection</summary>
<p>Open a terminal in the folder where you saved the downloads. To check one file, replace <code>report-locations.csv</code> with its download name. Compare all 64 characters with the entry for that name in the checklist. Upper and lower case are equivalent.</p>
<dl>
<dt>Windows PowerShell</dt><dd><code>(Get-FileHash -Algorithm SHA256 report-locations.csv).Hash</code></dd>
<dt>macOS</dt><dd><code>shasum -a 256 report-locations.csv</code></dd>
<dt>Linux</dt><dd><code>sha256sum report-locations.csv</code></dd>
</dl>
<p>For the full collection, keep the original filenames and run <code>shasum -a 256 -c SHA256SUMS.txt</code> on macOS or <code>sha256sum -c SHA256SUMS.txt</code> on Linux. Look for OK beside every file.</p>
<p>If a check fails, check the filename first. The finder and report use different location lists. A later release or saving changes in a spreadsheet can also change a checksum. Download fresh copies of the file and checklist together and try again. Keep earlier versions separate.</p>
</details>
<a id="library-manifest" href="data-library.json" download>Download file list, finder counts, method and SHA-256 checksums (JSON)</a>
</div>""",
                '</section>'])
    return '\n'.join(out)


def build_library(site):
    folder = site / REPORT
    counts = list(postcode_counts(site))
    with (folder / 'postcode-coverage.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=counts[0].keys(), lineterminator='\n')
        writer.writeheader()
        writer.writerows(counts)
    areas, section, comparison = area_coverage(site)
    with (folder / 'area-coverage.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=areas[0].keys(), lineterminator='\n')
        writer.writeheader()
        writer.writerows(areas)
    data = catalogue(site)
    (folder / 'SHA256SUMS.txt').write_bytes(checksum_list(data).encode('ascii'))
    page = folder / 'index.html'
    before, body = page.read_text(encoding='utf-8').split(START)
    head, tail = before.split('<!-- study-count:start -->')
    sample = json.loads((folder / 'snapshot.json').read_text())
    before = (head+'<!-- study-count:start -->\n'+render_study_count(data['reportCounts'])+
              '\n'+render_category_counts(data['reportCounts'], sample)+
              '\n'+render_state_example(data['reportCounts'], sample)+
              '\n'+render_sample_overlap(data['sampleOverlap'])+
              '\n<!-- study-count:end -->'+tail.split('<!-- study-count:end -->')[1])
    head, tail = before.split('<!-- gaps:start -->')
    before = head+'<!-- gaps:start -->\n'+section+'\n<!-- gaps:end -->'+tail.split('<!-- gaps:end -->')[1]
    head, tail = before.split('<!-- area-studies:start -->')
    before = head+'<!-- area-studies:start -->\n'+comparison+'\n<!-- area-studies:end -->'+tail.split('<!-- area-studies:end -->')[1]
    head, tail = before.split('<!-- area-overlap:start -->')
    before = (head+'<!-- area-overlap:start -->\n'+area_overlap(site, counts)+
              '\n<!-- area-overlap:end -->'+tail.split('<!-- area-overlap:end -->')[1])
    intro, table = before.split('<!-- counts:start -->')
    _, rest = table.split('<!-- counts:end -->')
    before = intro+'<!-- counts:start -->\n'+coverage_rows(counts)+'\n<!-- counts:end -->'+rest
    _, after = body.split(END)
    page.write_text(before+START+'\n'+render(data)+'\n'+END+after, encoding='utf-8')
    (folder/'data-library.json').write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n',
                                           encoding='utf-8')


if __name__ == '__main__':
    build_library(Path(os.getenv('TW_SITE_DIR', Path(__file__).resolve().parents[1]/'site')))
