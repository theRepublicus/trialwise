"""Run after updating site/cancer-research.json. Regenerate public HTML and the discovery index."""
from html import escape as h
from pathlib import Path
import json, os, re
from datetime import date
ROOT=Path(os.getenv('TW_SITE_DIR',Path(__file__).resolve().parents[1]/'site'))
BASE='https://therepublicus.github.io/trialwise/'
def dump(data):
    return json.dumps(data,ensure_ascii=False).replace('<','\\u003c')
def anchor(value):
    return re.sub('[^a-z0-9]+','-',str(value).lower()).strip('-')
def ref(item,label):
    assert item['url'].startswith('https://') and 'clinicaltrials.gov' not in item['url'].lower()
    return f'<div class="refline"><a href="{h(item["url"])}" aria-label="{h(label)} · {h(item["name"])} (opens in new tab)" rel="noreferrer" target="_blank">{h(label)} ↗</a></div>'
def trial(t):
    tone={'Listed as recruiting':'listed','Not yet recruiting':'future','Check with team':''}.get(t['status'],'closed')
    hospitals=''.join('<li>'+h(s)+'</li>' for s in t['sites'])
    return f"""<div class="record exampleTrial" id="{anchor(t['id'])}">
    <div class="panelhead"><span class="flag {tone}">{h(t['status'])}</span><span>{h(t['id'])}</span></div>
    <h3>{h(t['name'])}</h3><p>{h(t['summary'])}</p>
    <b class="siteLabel">Australian sites on record</b><ul>{hospitals}</ul>{ref(t,'View study listing')}</div>"""
def marker(m):
    return f"""<div class="record marker" id="marker-{anchor(m['name'])}"><h3>{h(m['name'])}</h3><p>{h(m['text'])}</p>{ref(m,'Read the source')}</div>"""
def paper(r):
    lines=''.join(f'<h4>{label}</h4><p>{h(r[key])}</p>' for label,key in [('What did researchers test?','experiment'),('What did they find?','result'),('What could this mean for my care?','meaning')])
    return f"""<div class="record paper" id="paper-{anchor(r['name'])}"><span class="eyeline">Published {int(r['year'])}</span><h3>{h(r['name'])}</h3>{lines}{ref(r,'Read the paper')}</div>"""
def build():
    data=json.loads((ROOT/'cancer-research.json').read_text())['pages']
    file=ROOT/'public-guides.json'
    index=json.loads(file.read_text())
    for slug,d in data.items():
        path=slug+'-clinical-trials/'
        name=slug.replace('-',' ')
        url=BASE+path
        page=ROOT/path/'index.html'
        s=page.read_text()
        desc=h(d['description'])
        checked=date.fromisoformat(d['checked']).strftime('%d %B %Y').lstrip('0')
        refs=list(dict.fromkeys(r['url'] for group in ['trials','markers','papers'] for r in d[group]))
        entry=next(x for x in index['pages'] if x['url']==url)
        entry.update(summary=d['description'],sources=refs,updated=d['checked'],research=BASE+'cancer-research.json',sections=[url+'#'+i for i in ['studies','biomarkers','research','questions']])
        entry['topics'] = {
            'trials':[{'id':x['id'],'name':x['name'],'link':url+'#'+anchor(x['id'])} for x in d['trials']],
            'biomarkers':[{'name':x['name'],'link':url+'#marker-'+anchor(x['name'])} for x in d['markers']],
            'papers':[{'name':x['name'],'link':url+'#paper-'+anchor(x['name'])} for x in d['papers']]
        }
        s=re.sub(r'<!-- research:start -->.*?<!-- research:end -->','',s,flags=re.S)
        s=re.sub(r'<meta name=description content="[^"]*">',f'<meta name=description content="{desc}">',s)
        s=s.replace('<body>',f'<!-- research:start --><meta property="og:description" content="{desc}"><link rel="stylesheet" href="../research.css"><link rel="alternate" type="application/json" title="Trialwise cancer research" href="../cancer-research.json"><!-- research:end --><body>')
        s=re.sub(r'<main[^>]*>',f'<main class="focus" data-cancer="{slug}">',s,count=1)
        s=re.sub(r'</h1><p>.*?</p><a class=cta',f'</h1><p>{h(d["intro"])}</p><a class=cta',s,count=1)
        states={'NSW':'New South Wales','QLD':'Queensland','ACT':'Australian Capital Territory','VIC':'Victoria','SA':'South Australia','TAS':'Tasmania','WA':'Western Australia','NT':'Northern Territory'}
        block=f"""<!-- research:start --><div class="wrap">
        <div class="jump" role="navigation" aria-label="On this page"><a href="#studies">Trials and hospitals</a><a href="#biomarkers">Biomarkers</a><a href="#research">New research</a><a href="#questions">Questions</a></div>
        <div class="hub" id="studies"><h2>Australian {name} trials and hospitals</h2>
        <p>These are examples. Recruitment labels apply to the study overall. Check your hospital’s availability before arranging travel.</p>
        <div class="duo">{''.join(map(trial,d['trials']))}</div>
        <small class="scope">Listings checked {checked} · Hospital places unconfirmed</small></div>
        <div class="hub" id="biomarkers"><h2>Biomarkers in {name}</h2>
        <p>A biomarker is a feature that can be measured in a test. You can start the quiz without these results.</p>
        <div class="duo">{''.join(map(marker,d['markers']))}</div></div>
        <div class="hub" id="research"><h2>Recent {name} research</h2>
        <p>These published findings are separate from the trial listings above. Your care team can explain how they apply to you.</p>
        <div class="duo">{''.join(map(paper,d['papers']))}</div>
        <small class="scope">Prepared by Trialwise · {checked} · General information, pending independent clinical review.</small></div>
        <div class="actionline"><div><h2>Explore studies for your situation</h2><p>The quiz uses a selected set of studies. Your results may differ from these examples.</p></div><a class="resume" href="../my-trials/#{slug}">Start the {name} quiz →</a></div>
        </div><!-- research:end -->"""
        related={'skin-cancer':['melanoma'],'melanoma':['skin-cancer'],'lymphoma':['leukaemia','multiple-myeloma'],'leukaemia':['lymphoma','multiple-myeloma'],'multiple-myeloma':['lymphoma','leukaemia']}
        if slug in related:
            links=''.join(f'<a href="../{other}-clinical-trials/">{other.replace("-"," ").capitalize()} clinical trials</a>' for other in related[slug])
            s=s.replace('<h3>Useful guides</h3><div class="twlinks">', '<h3>Useful guides</h3><div class="twlinks"><!-- research:start -->'+links+'<!-- research:end -->')
        s=s.replace('<div class="wrap twprepare">',block+'<div class="wrap twprepare">')
        faq=f'<!-- research:start --><details><summary>{h(d["question"])}</summary><p>{h(d["answer"])}</p></details><!-- research:end -->'
        s=s.replace('<h2>Questions you may have</h2><div>','<h2>Questions you may have</h2><div>'+faq)
        schema=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',s)[1])
        schema.update({'@type':'MedicalWebPage','dateModified':d['checked'],'description':d['description'],'about':{'@type':'MedicalCondition','name':name.capitalize()},'audience':{'@type':'PeopleAudience','audienceType':'Patients and carers in Australia'},'citation':refs,
        'mainEntity':{'@type':'ItemList','name':'Selected Australian '+name+' trials','itemListElement':[{'@type':'ListItem','position':i+1,'item':{'@type':'MedicalTrial','@id':url+'#'+anchor(x['id']),'name':x['name'],'identifier':x['id'],'url':x['url'],'description':x['summary'],'studyLocation':[{'@type':'AdministrativeArea','name':states[code]} for code in sorted({site.split(', ')[-1] for site in x['sites']})]}} for i,x in enumerate(d['trials'])]},
        'mentions':[{'@type':'DefinedTerm','@id':url+'#marker-'+anchor(x['name']),'name':x['name'],'description':x['text']} for x in d['markers']]+[{'@type':'ScholarlyArticle','@id':url+'#paper-'+anchor(x['name']),'name':x['name'],'url':x['url'],'description':x['result']} for x in d['papers']]+[{'@type':'Hospital','name':site.rsplit(', ',1)[0],'address':{'@type':'PostalAddress','addressRegion':site.split(', ')[-1],'addressCountry':'AU'}} for site in sorted({site for t in d['trials'] for site in t['sites']})]})
        s=re.sub(r'<script type="application/ld\+json">.*?</script>',lambda m:'<script type="application/ld+json">'+dump(schema)+'</script>',s,count=1)
        page.write_text(s)
    file.write_text(json.dumps(index,ensure_ascii=False,indent=2))
if __name__=='__main__':
    build()
