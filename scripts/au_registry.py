"""Build an offline Australian oncology candidate database. No patient data."""
import gzip, json, sqlite3, time, urllib.request, urllib.parse
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse

API = 'https://clinicaltrials.gov/api/v2/'
QUERY = {'filter.advanced':'AREA[LocationCountry]Australia',
         'query.cond':'cancer OR leukemia OR lymphoma OR myeloma OR melanoma OR sarcoma OR glioma OR mesothelioma OR neoplasm',
         'fields':'NCTId,BriefTitle,OverallStatus,LastUpdatePostDate,Condition,Phase,StudyType,LocationFacility,LocationCity,LocationState,LocationZip,LocationCountry,LocationStatus',
         'countTotal':'true','pageSize':500}

def fetch(path):
    for i in range(4):
        try:
            req = urllib.request.Request(API+path,headers={'Accept-Encoding':'gzip'})
            with urllib.request.urlopen(req,timeout=90) as response:
                raw = response.read()
                return json.loads(gzip.decompress(raw) if raw.startswith(bytes([31,139])) else raw)
        except (OSError,ValueError):
            if i == 3:
                raise
            time.sleep(2**i)

def download(folder):
    version = fetch('version')['dataTimestamp']
    q = QUERY.copy()
    count = 0
    seen = set()
    while True:
        page = fetch('studies?'+urllib.parse.urlencode(q))
        if not count:
            total = page['totalCount']
        if not page['studies'] or total != page.get('totalCount', total):
            raise ValueError('Empty or changing registry result')
        (folder/f'{count}.json').write_text(json.dumps(page['studies']))
        count += len(page['studies'])
        print(count, '/', total,flush=True)
        token = page.get('nextPageToken')
        if not token:
            break
        if token in seen:
            raise ValueError('Reused cursor')
        seen.add(token)
        q['pageToken'] = token
    if count != total or version != fetch('version')['dataTimestamp']:
        raise ValueError('Incomplete or changing source')
    (folder/'manifest').write_text(json.dumps(dict(version=version,total=total,query=QUERY)))

SCHEMA = """
PRAGMA foreign_keys=ON;
CREATE TABLE snapshot(source TEXT, source_version TEXT, retrieved_utc TEXT, query_json TEXT,
    result_count INTEGER, limitations TEXT);
CREATE TABLE study(id TEXT PRIMARY KEY, title TEXT NOT NULL, overall_status TEXT,
    last_update_posted TEXT, study_type TEXT, phases TEXT, source_url TEXT NOT NULL);
CREATE TABLE condition(study_id TEXT REFERENCES study, name TEXT, PRIMARY KEY(study_id,name));
CREATE TABLE au_location(study_id TEXT REFERENCES study, source_position INTEGER,
    facility TEXT, city TEXT, state TEXT, postcode TEXT, registry_site_status TEXT,
    PRIMARY KEY(study_id,source_position));
CREATE INDEX by_city ON au_location(city,postcode);
CREATE INDEX by_condition ON condition(name);
CREATE INDEX by_status ON study(overall_status);
CREATE VIEW site_review AS SELECT s.*,l.*, 'UNCONFIRMED' AS hospital_availability
    FROM study s JOIN au_location l ON s.id=l.study_id;
CREATE VIEW recruiting_candidates AS SELECT * FROM site_review
    WHERE overall_status='RECRUITING' AND registry_site_status='RECRUITING';
"""

def ingest(db, record):
    p = record['protocolSection']
    ident, status = p['identificationModule'], p['statusModule']
    sid = ident['nctId']
    design = p.get('designModule', {})
    db.execute('INSERT INTO study VALUES(?,?,?,?,?,?,?)', (
        sid, ident['briefTitle'], status.get('overallStatus'),
        status.get('lastUpdatePostDateStruct',{}).get('date'),
        design.get('studyType'), ','.join(design.get('phases',[])) or None,
        'https://clinicaltrials.gov/study/'+sid))
    for name in set(p.get('conditionsModule',{}).get('conditions',[])):
        db.execute('INSERT INTO condition VALUES(?,?)',(sid,name))
    for pos, loc in enumerate(p.get('contactsLocationsModule',{}).get('locations',[])):
        if loc.get('country') == 'Australia':
            db.execute('INSERT INTO au_location VALUES(?,?,?,?,?,?,?)', (
                sid, pos, loc.get('facility'), loc.get('city'), loc.get('state'),
                loc.get('zip'), loc.get('status')))

def build(folder, target):
    from contextlib import closing
    meta = json.loads((folder/'manifest').read_text())
    with closing(sqlite3.connect(target)) as db, db:
        db.executescript(SCHEMA)
        db.execute("INSERT INTO snapshot VALUES(?,?,datetime('now'),?,?,?)", (
            API,meta['version'],json.dumps(meta['query']),meta['total'],
            'ClinicalTrials.gov search candidates across all statuses. Recheck oncology relevance and site status. No confirmed vacancies. No ANZCTR-only records.'))
        for path in sorted(folder.glob('*.json')):
            for record in json.loads(path.read_text()):
                ingest(db, record)
        n = db.execute('SELECT count(*) FROM study').fetchone()[0]
        if n != meta['total'] or db.execute('SELECT count(DISTINCT study_id) FROM au_location').fetchone()[0] != n:
            raise ValueError('Missing records or Australian locations')
        if db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise ValueError('Failed integrity check')
        for table in ('site_review','recruiting_candidates'):
            print(table,db.execute('SELECT count(DISTINCT id), count(*) FROM '+table).fetchone())

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='New SQLite path outside site/')
    out = parser.parse_args().output.resolve()
    if out.exists() or 'site' in out.parts:
        parser.error('Use a fresh output path outside site/')
    with TemporaryDirectory(dir=out.parent) as tmp:
        root = Path(tmp)
        download(root)
        build(root, root/'snapshot.sqlite')
        (root/'snapshot.sqlite').rename(out)
