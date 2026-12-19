"""Build the public study index from the exact same records as the guide cards."""
from pathlib import Path
from collections import Counter
import json, re

BASE='https://trialwise.com.au/'
def make(site):
    read=lambda path:json.loads((site/path).read_text())
    pages=read('cancer-research.json')['pages']
    rows=read('trial-sites.json')['records']
    studies=[]
    for slug,page in pages.items():
        for t in page['trials']:
            matches=[r for r in rows if r['trialId']==t['id']]
            if not matches: raise ValueError('Missing location source')
            if any(r['source']!=t['url'] or r['studyStatus']!=t['status'] or r['listingChecked']!=page['checked']
                   or r['siteAvailability']!='Unconfirmed' for r in matches):
                raise ValueError('Directory and guide sources disagree')
            places=[dict(name=h,state=r['state'],directoryURL=r['link'],availability='unconfirmed')
                    for r in matches for h in r['sites']]
            if Counter(t['sites'])!=Counter(p['name']+', '+p['state'] for p in places):
                raise ValueError('Location mismatch')
            studies.append(dict(id=t['id'],name=t['name'],cancer=matches[0]['cancer'],slug=slug,
                summary=t['summary'],studyStatus=t['status'],listingChecked=page['checked'],
                citationURL=matches[0]['study'],sourceURL=t['url'],sites=places))
    if len({s['id'] for s in studies})!=len(studies):raise ValueError('Duplicate identifier')
    return {'schemaVersion':1,'publisher':'Trialwise Australia','country':'AU',
        'indexURL':BASE+'study-index.json','methodology':BASE+'how-trialwise-works/',
        'corrections':BASE+'how-trialwise-works/#corrections',
        'scope':'Selected public examples only. Status applies to the study. Site availability, cohort openings and individual eligibility are unconfirmed. No complete national coverage.',
        'citationGuide':'Cite sourceURL for registry or investigator evidence and citationURL for the Trialwise summary. listingChecked is the date of the listing review, not the date of hospital confirmation.',
        'studyCount':len(studies),'studies':studies}

def build_index(site):
    data=make(site)
    (site/'study-index.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    build_index(Path(__file__).resolve().parents[1]/'site')
