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

def reader_text(data):
    lines=['# Trialwise Australia | Selected cancer studies', '', data['scope'],
           'Read each status as of its listing check. Confirm current openings with the study team.',
           'Methods: '+data['methodology'], 'Corrections: '+data['corrections'],
           'Structured records: '+data['indexURL']]
    cancer=None
    for row in sorted(data['studies'],key=lambda t:(t['cancer'],t['id'])):
        if cancer!=row['cancer']:
            cancer=row['cancer']
            lines.extend(['', '## '+cancer, BASE+row['slug']+'-clinical-trials/#studies'])
        lines.extend(['', '### '+row['id']+' | '+row['name'], row['summary'],
                      'Study status: '+row['studyStatus']+' (listing checked '+row['listingChecked']+')',
                      'Listed locations only. Hospital openings and eligibility are unconfirmed.'])
        for state in sorted({s['state'] for s in row['sites']}):
            sites=[s for s in row['sites'] if s['state']==state]
            lines.append('- '+state+': '+' / '.join(s['name'] for s in sites))
        lines.extend(['Source: '+row['sourceURL'], 'Trialwise summary: '+row['citationURL']])
    return '\n'.join(lines)+'\n'

def feed(data):
    import xml.etree.ElementTree as ET
    root=ET.Element('rss',version='2.0')
    channel=ET.SubElement(root,'channel')
    ET.SubElement(channel,'title').text='Trialwise Australia | Study listings'
    ET.SubElement(channel,'link').text=BASE
    ET.SubElement(channel,'description').text='Selected listings. Confirm openings with the team.'
    for r in data['studies']:
        item=ET.SubElement(channel,'item')
        ET.SubElement(item,'guid',isPermaLink='false').text='trialwise-au:'+r['id']
        ET.SubElement(item,'title').text=r['cancer']+' | '+r['name']
        ET.SubElement(item,'category').text=r['cancer']
        ET.SubElement(item,'link').text=r['citationURL']
        ET.SubElement(item,'description').text=r['id']+' · Listing checked '+r['listingChecked']+'. '+r['summary']+' Local openings unconfirmed.'
    ET.indent(root)
    return ET.tostring(root, encoding='unicode',xml_declaration=True)+'\n'

def build_index(site):
    data=make(site)
    (site/"studies.xml").write_text(feed(data),encoding="utf-8")
    (site/'llms-full.txt').write_text(reader_text(data),encoding='utf-8')
    (site/'study-index.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    build_index(Path(__file__).resolve().parents[1]/'site')
