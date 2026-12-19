"""Collect Australian registry leads for editorial review. Never writes to the public site."""
import argparse, json, pathlib, re, time, urllib.parse, urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[1]
API='https://clinicaltrials.gov/api/v2/studies'
def collect(pages, published):
    seen=set(published)
    for page in pages:
        for row in page['studies']:
            p=row['protocolSection']
            ident=p['identificationModule']
            key=ident['nctId']
            if not re.fullmatch('NCT[0-9]{8}',key) or key in seen:
                continue
            au=[s for s in p.get('contactsLocationsModule',{}).get('locations',[]) if s.get('country')=='Australia']
            if not au:continue
            seen.add(key)
            yield dict(id=key,title=ident['briefTitle'],registryUpdated=p['statusModule']['lastUpdatePostDateStruct']['date'],
                       australianLocationRows=len(au),states=sorted({s['state'] for s in au if s.get('state')}),
                       record=API+'/'+key)
def download():
    params={'query.cond':'Cancer','query.locn':'Australia','filter.overallStatus':'RECRUITING','pageSize':100,
            'fields':'NCTId,BriefTitle,LocationCountry,LocationState,LastUpdatePostDate'}
    for _ in range(20):
        with urllib.request.urlopen(API+'?'+urllib.parse.urlencode(params,safe=','),timeout=60) as response:
            page=json.load(response)
        yield page
        if not page.get('nextPageToken'):return
        params['pageToken']=page['nextPageToken']
        time.sleep(1)
if __name__=='__main__':
    import itertools
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=pathlib.Path)
    out=parser.parse_args().output.resolve()
    if ROOT in out.parents:parser.error('Keep unreviewed files outside this repository')
    current=json.loads((ROOT/'site/study-index.json').read_text())['studies']
    leads=list(itertools.islice(collect(download(),[s['id'] for s in current]),600))
    with out.open('x') as f:
        json.dump({'scope':'Unreviewed registry leads only. Check cancer relevance, cross-registration, current source and local status before use.', 'leads':leads},f,indent=2)
    print(len(leads),'distinct candidate IDs outside the current index. No site changes.')
