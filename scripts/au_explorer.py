"""Build a private offline review page from a merged snapshot. Python 3.10+."""
import json, re, sqlite3, sys
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo
from pathlib import Path
from collections import defaultdict

STATES = dict(zip(('New South Wales','Queensland','Victoria','South Australia',
                   'Western Australia','Tasmania','Australian Capital Territory','Northern Territory'),
                  'NSW QLD VIC SA WA TAS ACT NT'.split()))
EVIDENCE = {'NCT07608848':'STARGET','NCT06909032':'PUMA'}

def state(raw):
    clean = (raw or '').strip().casefold()
    for name, code in STATES.items():
        if clean in (name.casefold(),code.lower(),f'{name} ({code})'.lower()):
            return code
    return ''

def label(value):
    if not value or re.search(r'@|https?://|\d[\d() +.-]{7,}\d|contact|phone|email|call |Dr\.? |investigator',value,re.I):
        return 'Name withheld'
    if re.search(r'^(research site|local institution)$|investigational site|investigative site',value,re.I):
        return 'Site unnamed'
    return ' '.join(value.split())

def records(db):
    terms, sites, pairs = defaultdict(list),defaultdict(list),defaultdict(list)
    statuses = dict(db.execute('SELECT actrn,study_status FROM anz_trial'))
    for key,term in db.execute('SELECT study_id,name FROM condition UNION SELECT actrn,code FROM anz_condition'):
        if term:
            terms[key].append(term)
    for key,facility,city,region,status in db.execute(
            'SELECT study_id,facility,city,state,registry_site_status FROM au_location'):
        sites[key].append([label(facility),city or '',state(region),status or ''])
    for key,facility in db.execute('SELECT actrn,label FROM anz_hospital'):
        sites[key].append([label(facility),'','',''])
    for a,n,aid,title,diff in db.execute('SELECT actrn,nct,additional_id,exact_title,recruiting_differs FROM review_queue'):
        pairs[n].append([a,aid,title,diff])
        pairs[a].append([n,aid,title,diff])
    out = []
    for key,title,kind,status,other in db.execute(
            'SELECT id,title,study_type,study_status,paired_actrn FROM provisional_index ORDER BY id DESC'):
        locs = sites[key]
        if other:
            locs = locs+sites[other]
        if re.search(r'@[\w.-]+\.[a-z]+',title,re.I):
            raise ValueError('Review title before exporting')
        out.append(dict(id=key,t=title,k=kind,s=status,p=pairs[key],l=locs,
                        a=other,secondary=statuses.get(other),c=terms[key]+terms[other],e=EVIDENCE.get(key)))
    return out

def build(source,target):
    db = sqlite3.connect(source.resolve().as_uri()+'?mode=ro',uri=True)
    try:
        data = records(db)
        source_version, built = db.execute('SELECT source_version,retrieved_utc FROM snapshot').fetchone()
        snapshot = date.fromisoformat(source_version[:10])
        imported = datetime.fromisoformat(built).replace(tzinfo=timezone.utc).astimezone(ZoneInfo('Australia/Sydney'))
        export = db.execute('SELECT export_date FROM anz_import').fetchone()[0]
    finally:
        db.close()
    page = Path(__file__).with_name('au_explorer.html').read_text()
    content = json.dumps(data,separators=(',',':')).replace('<',r'\u003c')
    with target.open('x',encoding='utf8') as f:
        f.write(page.replace('SNAPSHOT_DATE',snapshot.strftime('%d %b %Y'))
                .replace('IMPORT_ISO',imported.isoformat())
                .replace('IMPORT_TIME',imported.strftime('%d %b %Y · %H:%M %Z'))
                .replace('ANZ_DATE',date.fromisoformat(export).strftime('%d %b %Y') if export else 'date unavailable')
                .replace('/*DATA*/',content))

if __name__=='__main__':
    build(*map(Path,sys.argv[1:]))
