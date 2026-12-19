"""Triage registry leads offline. Never promote a lead or change a public record."""
import collections, datetime, json, pathlib, re, sys, time, urllib.parse, urllib.request
from zoneinfo import ZoneInfo
ROOT = pathlib.Path(__file__).resolve().parents[1]
FIELDS = ('NCTId,OrgStudyId,SecondaryId,BriefTitle,Condition,OverallStatus,LocationFacility,'
          'LocationCountry,LocationState,LocationStatus,LastUpdatePostDate')
CANCER = re.compile(r'cancer|carcinoma|tumou?r|neoplasm|lymphoma|leuka?emia|myeloma|melanoma|sarcoma|glioma|glioblastoma|mesothelioma|oncolog|metasta|malignan', re.I)

def norm(value):
    return re.sub('[^A-Z0-9]', '', value.upper())

def fetch(ids):
    data = {}
    for start in range(0, len(ids), 40):
        batch = ids[start:start+40]
        query = urllib.parse.urlencode({'filter.ids':','.join(batch),'pageSize':100,'fields':FIELDS}, safe=',')
        url = 'https://clinicaltrials.gov/api/v2/studies?' + query
        for attempt in range(3):
            try:
                with urllib.request.urlopen(url, timeout=60) as response:
                    page = json.load(response)
                break
            except OSError:
                if attempt == 2: raise
                time.sleep(3*(attempt+1))
        for item in page['studies']:
            p = item['protocolSection']
            key = p['identificationModule']['nctId']
            if key not in batch or key in data: raise ValueError('unexpected ID')
            data[key] = p
        time.sleep(1)
    if set(ids) != set(data): raise ValueError('Incomplete registry response')
    return data

def screen(leads, published, data, today):
    owners = collections.defaultdict(set)
    for key in set(published) | set(data):
        ident = data.get(key,{}).get('identificationModule',{})
        for value in [key,ident.get('orgStudyIdInfo',{}).get('id','')]+[v['id'] for v in ident.get('secondaryIdInfos',[]) if v.get('id')]:
            token = norm(value)
            if len(token)>=6 and any(c.isdigit() for c in token): owners[token].add(key)
    shared = set().union(*(v for v in owners.values() if len(v)>1))
    result = []
    for key in leads:
        record = data[key]
        info = record['identificationModule']
        status = record['statusModule']
        date = status['lastUpdatePostDateStruct']['date']
        au = [s for s in record.get('contactsLocationsModule',{}).get('locations',[]) if s.get('country')=='Australia']
        named = [s for s in au if s.get('facility','').strip() and s.get('status')=='RECRUITING']
        conditions = record.get('conditionsModule',{}).get('conditions',[])
        flags = []
        if key in shared or key in published: flags.append('identifier_overlap')
        if status.get('overallStatus')!='RECRUITING': flags.append('overall_status')
        if not CANCER.search(' '.join([info['briefTitle'],*conditions])): flags.append('check_scope')
        if not named: flags.append('no_named_au_recruiting_row')
        if not 0 <= (today-datetime.date.fromisoformat(date)).days <= 90: flags.append('outside_90_day_window')
        result.append(dict(id=key,flags=flags,registryUpdated=date,namedRecruitingRows=len(named),
                           title=info['briefTitle'],record='https://clinicaltrials.gov/api/v2/studies/'+key))
    return sorted(result,key=lambda r:(len(r['flags']),-datetime.date.fromisoformat(r['registryUpdated']).toordinal(),r['id']))

if __name__=='__main__':
    src, dest = map(pathlib.Path,sys.argv[1:])
    if ROOT in dest.resolve().parents: raise ValueError('Output must remain outside the repository')
    leads = [r['id'] for r in json.loads(src.read_text())['leads']]
    if len(set(leads))!=len(leads) or not all(re.fullmatch(r'NCT[0-9]{8}',i) for i in leads): raise ValueError('Invalid registry ID list')
    published = {s['id'] for s in json.loads((ROOT/'site/study-index.json').read_text())['studies']}
    data = fetch(sorted(set(leads)|{k for k in published if k.startswith('NCT')}))
    today = datetime.datetime.now(ZoneInfo('Australia/Sydney')).date()
    rows = screen(leads,published,data,today)
    with dest.open('x') as output:
        json.dump(dict(date=today.isoformat(),reviewRequired=True,rows=rows),output,indent=2)
    print(len(rows),'screened,',sum(not r['flags'] for r in rows),'first-pass candidates')
    print(collections.Counter(f for row in rows for f in row['flags']))
