import json
import os
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urldefrag

SITE = Path(os.getenv("TW_SITE_DIR", Path(__file__).resolve().parents[2] / "site"))
ROOT = "https://trialwise.com.au/"

class Document(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.tags, self.links, self.schemas = [], [], []
        self.schema = False
        self.feed(source)
    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        self.tags.append((tag, fields))
        if tag == "a" and fields.get("href"):
            self.links.append(fields["href"])
        if tag == "script":
            self.schema = fields.get("type") == "application/ld+json"
    def handle_data(self, text):
        if self.schema:
            self.schemas.append(json.loads(text))
    def handle_endtag(self, tag):
        if tag == "script":
            self.schema = False

class Discovery(unittest.TestCase):
    def test_dataset_metadata_links_to_visible_source_reuse_terms(self):
        report = "australian-clinical-trials-report/"
        terms = ROOT + report + "#dataset-reuse-v1"
        def datasets(value):
            if isinstance(value, dict):
                if value.get("@type") == "Dataset":
                    yield value
                for item in value.values():
                    yield from datasets(item)
            elif isinstance(value, list):
                for item in value:
                    yield from datasets(item)

        checked = []
        for page in sorted(SITE.rglob("*.html")):
            doc = Document(page.read_text(encoding="utf-8"))
            for data in datasets(doc.schemas):
                self.assertEqual(data["creator"], {"@type": "Organization",
                    "name": "Trialwise Australia", "url": ROOT}, page)
                self.assertEqual(data["license"], {"@type": "CreativeWork",
                    "name": "Dataset reuse terms (version 1)", "url": terms}, page)
                self.assertTrue(data["name"] and data["description"], page)
                for download in data["distribution"]:
                    self.assertTrue(download["contentUrl"].startswith(ROOT))
                    self.assertTrue((SITE / download["contentUrl"].removeprefix(ROOT)).is_file())
                checked.append(page.relative_to(SITE).as_posix())
        self.assertEqual(sorted(checked), [report + "index.html", "index.html"])
        source = (SITE / report / "index.html").read_text(encoding="utf-8")
        section = source.split('id="dataset-reuse-v1">', 1)[1].split("</div>", 1)[0]
        self.assertIn("Trialwise Australia compiled", section)
        self.assertIn("does not grant a blanket open-data licence", section)
        self.assertIn("https://www.anzctr.org.au/Support/Terms.aspx", Document(section).links)
        self.assertIn("https://clinicaltrials.gov/terms-conditions", Document(section).links)
        home = Document((SITE / "index.html").read_text(encoding="utf-8"))
        self.assertIn(terms, [urljoin(ROOT, link) for link in home.links])
        manifest = json.loads((SITE / report / "data-library.json").read_text())
        self.assertEqual(manifest["reuseTerms"], terms)

    def test_breast_hospital_comparison(self):
        import csv
        page = SITE/'breast-cancer-clinical-trials'
        source = (page/'index.html').read_text().split('id="more-hospitals"', 1)[1].split('</div>', 1)[0]
        links = Document(source).links
        self.assertIn('hospital-list-comparison.csv', links)
        self.assertIn('21 December 2026', source)
        self.assertIn('do not confirm open places', source)
        with (page/'hospital-list-comparison.csv').open(newline='') as file:
            rows = list(csv.DictReader(file))
        self.assertEqual(len(rows), 7)
        self.assertEqual(len({(r['study_id'], r['state']) for r in rows}), 7)
        studies = {s['id']:s for s in json.loads((SITE/'study-index.json').read_text())['studies']}
        for study, total in [('NCT05866458', 16), ('NCT07413939', 7)]:
            items = [r for r in rows if r['study_id']==study]
            sites = studies[study]['sites']
            self.assertEqual(sum(int(r['source_entries']) for r in items), total)
            self.assertEqual(sum(int(r['finder_entries']) for r in items), len(sites))
            self.assertIn(f'listed {total} sites. Trialwise showed {len(sites)}.', source)
            for r in items:
                self.assertEqual(r['comparison_date'], '2026-12-21')
                self.assertIn(r['source_url'], links)
                self.assertEqual(int(r['finder_entries']), sum(s['state']==r['state'] for s in sites))

    def test_study_specific_hospital_comparison_links(self):
        from scripts.build_priority import breast_hospitals
        html = (SITE/'breast-cancer-clinical-trials/index.html').read_text()
        panel = html[html.index('<div class="hub" id="more-hospitals"'):html.index('<div class="hub" id="biomarkers"')]
        self.assertEqual(panel, breast_hospitals())
        script = (SITE/'partners/finder.js').read_text()
        for name, study in [('rosalie','NCT05866458'),('brenna','NCT07413939')]:
            anchor = 'hospitals-'+name
            self.assertEqual(html.count(f'id="{anchor}"'), 1)
            self.assertIn(f'href="#{anchor}"', panel)
            section = panel.split(f'id="{anchor}"',1)[1].split('</section>',1)[0]
            self.assertIn(study, section)
            self.assertIn('Current hospital openings unconfirmed', section)
            self.assertIn(f"anchor:'{anchor}'", script)
        self.assertIn('id="more-hospitals"', panel)

    def test_public_graph(self):
        entries = json.loads((SITE/"public-guides.json").read_text())["pages"]
        urls = {row["url"] for row in entries}
        sitemap = [e.text for e in ET.parse(SITE/"sitemap.xml").iter() if e.tag.endswith("}loc")]
        self.assertCountEqual(sitemap, urls)
        self.assertEqual(len(entries), len(urls))
        self.assertEqual(sum(e["category"] == "cancer type" for e in entries), 16)
        self.assertEqual(len({e["title"] for e in entries}),len(entries))
        graph = {}
        for item in entries:
            url = item["url"]
            self.assertTrue(url.startswith(ROOT) and url.endswith("/"), url)
            self.assertFalse(any(x in url for x in ["my-trials","dashboard","registry.html","/quiz/","#","?",".."]),url)
            doc = Document((SITE/url[len(ROOT):]/"index.html").read_text())
            self.assertEqual(sum(tag=="h1" for tag, a in doc.tags),1,url)
            self.assertEqual([a["href"] for tag,a in doc.tags if a.get("rel")=="canonical"],[url])
            self.assertIn(url, [d.get("url") for d in doc.schemas])
            self.assertFalse(any("noindex" in a.get("content","") for tag,a in doc.tags), url)
            self.assertTrue(all(src in doc.links for src in item["sources"]))
            if item["category"]=="guide":
                self.assertTrue(item["sources"])
            for tag,a in doc.tags:
                attr = a.get("src") or a.get("href")
                if not attr or urlsplit(attr).scheme:
                    continue
                dest = urldefrag(urljoin(url,attr))[0]
                self.assertTrue(dest.startswith(ROOT),dest)
                self.assertTrue((SITE/dest[len(ROOT):]).exists(),dest)
            graph[url] = {urldefrag(urljoin(url,a))[0] for a in doc.links} & urls
        seen = {ROOT}
        for _ in range(3):
            seen |= set().union(*(graph[u] for u in seen))
        self.assertEqual(seen,urls)
        self.assertIn("noindex",(SITE/"my-trials/index.html").read_text())
    def test_concierge_identity(self):
        entry=next(row for row in json.loads((SITE/"public-guides.json").read_text())["pages"] if row["url"]==ROOT+"concierge/")
        page=(SITE/"concierge/index.html").read_text()
        doc=Document(page)
        home=Document((SITE/"index.html").read_text())
        self.assertIn("Trialwise Australia Concierge | Coming soon",page)
        self.assertIn("Trialwise Australia’s cancer trial Concierge is coming soon.",page)
        self.assertEqual(doc.schemas[0]["name"],entry["title"])
        self.assertEqual(doc.schemas[0]["description"],entry["summary"])
        self.assertEqual([a["content"] for tag,a in doc.tags if tag=="meta" and a.get("name")=="description"],[entry["summary"]])
        self.assertEqual(doc.schemas[0]["isPartOf"],home.schemas[0]["isPartOf"])
        self.assertEqual(doc.schemas[0]["isPartOf"]["@id"],ROOT+"#website")
        self.assertIn(ROOT+"concierge/",(SITE/"llms.txt").read_text())

    def test_public_update_walkthrough(self):
        methods = Document((SITE / "how-trialwise-works/index.html").read_text())
        preview = Document((SITE / "concierge/index.html").read_text())
        self.assertIn("../concierge/#check-updates", methods.links)
        self.assertIn("check-updates", [a.get("id") for _, a in preview.tags])
        self.assertIn("../studies.xml", preview.links)
        target = "melanoma-clinical-trials/#nct07070232"
        self.assertIn("../" + target, preview.links)
        feed = ET.parse(SITE / "studies.xml")
        self.assertIn(ROOT + target, [i.text for i in feed.findall("./channel/item/link")])
        guide = Document((SITE / "melanoma-clinical-trials/index.html").read_text())
        self.assertIn("nct07070232", [a.get("id") for _, a in guide.tags])

    def test_location_evidence(self):
        import csv
        records = json.loads((SITE/'trial-sites.json').read_text())['records']
        folder = SITE/'cancer-trial-hospitals'
        with (folder/'locations.csv').open(encoding='utf-8', newline='') as stream:
            rows = list(csv.DictReader(stream))
        fields = ('state', 'trialId', 'cancer', 'listingChecked', 'siteAvailability', 'source', 'link')
        self.assertCountEqual(
            [(row['listedName'], *(row[k] for k in fields)) for row in rows],
            [(name, *(r[k] for k in fields)) for r in records for name in r['sites']])
        self.assertEqual(len(rows), len({(r['trialId'],r['state'],r['listedName']) for r in rows}))
        html = (folder/'index.html').read_text()
        self.assertIn(f'{len(rows)} location entries across {len(set(r["trialId"] for r in rows))} selected studies', html)
        self.assertIn('locations.csv', Document(html).links)

    def test_campus_examples_use_distinct_source_labels(self):
        from scripts.build_priority import CAMPUS_QUESTION, campus_check
        rows = json.loads((SITE/'trial-sites.json').read_text())['records']
        html = (SITE/'cancer-trial-hospitals/index.html').read_text()
        guide = campus_check(rows)
        self.assertIn(guide, html)
        self.assertIn(CAMPUS_QUESTION, html.split('id="appointment-sheet"')[1].split('</details>')[0])
        links = Document(guide).links
        for trial, label in [('NCT07070232', 'Austin Health'), ('ACTRN12623000900617', 'Austin Hospital')]:
            row, = [r for r in rows if r['state'] == 'VIC' and r['trialId'] == trial]
            self.assertIn(label, row['sites'])
            self.assertIn(row['source'], links)
            self.assertIn('#'+urldefrag(row['link'])[1], links)
        self.assertIn('https://www.austin.org.au/maps/', links)
        self.assertIn(ROOT+'cancer-trial-hospitals/#campus-check', (SITE/'llms.txt').read_text())
        with self.assertRaises(ValueError):
            campus_check([r for r in rows if r['trialId'] != 'NCT07070232'])

    def test_st_vincents_locations_stay_tied_to_their_study_and_state(self):
        from scripts.build_priority import st_vincents_check
        rows = json.loads((SITE/'trial-sites.json').read_text())['records']
        panel = st_vincents_check(rows)
        self.assertIn(panel, (SITE/'cancer-trial-hospitals/index.html').read_text())
        links = Document(panel).links
        examples = [r for r in rows if any('St Vincent' in name for name in r['sites'])]
        self.assertEqual(len(examples), 4)
        for row in examples:
            self.assertIn(row['source'], links)
            self.assertIn('#'+urldefrag(row['link'])[1], links)
            with self.assertRaises(ValueError):
                st_vincents_check([r for r in rows if r != row])
        self.assertEqual(panel.count('lists Melbourne only.'), 2)
        self.assertIn(ROOT+'cancer-trial-hospitals/#st-vincents', (SITE/'llms.txt').read_text())

    def test_hospital_directory(self):
        from html import unescape
        directory=json.loads((SITE/'trial-sites.json').read_text())
        source=(SITE/'cancer-trial-hospitals/index.html').read_text()
        html=unescape(source.split('<body',1)[1].split('<script',1)[0])
        doc=Document(source)
        records=directory['records']
        self.assertEqual(len(records),len({x['link'] for x in records}))
        self.assertEqual([x['url'] for x in doc.schemas[0]['mainEntity']['itemListElement']],[r['link'] for r in records])
        groups=json.loads((SITE/'cancer-research.json').read_text())['pages']
        self.assertCountEqual([(t['id'],site) for g in groups.values() for t in g['trials'] for site in t['sites']],
            [(r['trialId'],site+', '+r['state']) for r in records for site in r['sites']])
        for r in records:
            page,frag=urldefrag(r['study'])
            self.assertIn('id="'+frag+'"',(SITE/page[len(ROOT):]/'index.html').read_text())
            row=html.split('id="'+urldefrag(r['link'])[1]+'"')[1].split('</article>')[0]
            for value in [r['name'],r['studyStatus'],r['trialId'],r['source'],'../'+r['study'][len(ROOT):],*r['sites']]:
                self.assertIn(value,row)
            self.assertEqual(r['siteAvailability'],'Unconfirmed')
            self.assertNotIn('clinicaltrials.gov',r['source'].lower())
            self.assertIn('class="appointment-choice" hidden',row)
        for section in ['privacy','corrections']:
            self.assertIn('../how-trialwise-works/#'+section,doc.links)

    def test_cancer_research_pages(self):
        from html import unescape
        groups = json.loads((SITE/'cancer-research.json').read_text())['pages']
        directory=json.loads((SITE/'public-guides.json').read_text())['pages']
        topics={item['url'][len(ROOT):].removesuffix('-clinical-trials/'):item for item in directory if item['category']=='cancer type'}
        self.assertEqual(set(groups),set(topics))
        self.assertEqual(len(groups),16)
        self.assertEqual(len(set(d['description'] for d in groups.values())),16)
        for slug,data in groups.items():
            path=SITE/(slug+'-clinical-trials')/'index.html'
            source=path.read_text()
            doc=Document(source)
            self.assertIn(f'data-finder="{slug}"',source)
            self.assertFalse(any('clinicaltrials.gov' in href for href in doc.links))
            content=unescape(source.split('<body>',1)[1])
            ids=[a['id'] for _,a in doc.tags if 'id' in a]
            self.assertEqual(len(ids),len(set(ids)))
            self.assertEqual(doc.schemas[0]['@type'],'MedicalWebPage')
            self.assertEqual(doc.schemas[0]['description'],data['description'])
            self.assertEqual(doc.schemas[0]['dateModified'],data['checked'])
            self.assertEqual(set(topics[slug]['sources']),set(doc.schemas[0]['citation']))
            self.assertEqual([a.get('content') for tag,a in doc.tags if tag=='meta' and a.get('name')=='description'],[data['description']])
            for section,records in topics[slug]['topics'].items():
                expected=data['markers' if section=='biomarkers' else section]
                self.assertEqual([record['name'] for record in records],[item['name'] for item in expected])
                for record in records:
                    page,fragment=urldefrag(record['link'])
                    self.assertEqual(page,topics[slug]['url'])
                    self.assertIn(fragment,ids)
            for href in doc.links:
                if href.startswith('#'):
                    self.assertIn(href[1:],ids)
            for group,fields in [('trials',['id','name','summary','status']),('markers',['name','text']),('papers',['name','experiment','result','meaning'])]:
                self.assertGreaterEqual(len(data[group]),2)
                for record in data[group]:
                    self.assertIn(record['url'],doc.links)
                    for field in fields:
                        self.assertIn(record[field],content)
            self.assertEqual([t['item']['identifier'] for t in doc.schemas[0]['mainEntity']['itemListElement']],[t['id'] for t in data['trials']])
            for t in data['trials']:
                self.assertTrue(t['sites'])
                for site in t['sites']:
                    self.assertIn(site,content)

if __name__ == "__main__":
    unittest.main()
