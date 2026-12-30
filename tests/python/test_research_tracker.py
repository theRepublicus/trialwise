import csv
import json
from pathlib import Path
import shutil
import tempfile
import unittest
from urllib.parse import urldefrag

from scripts.research_tracker import BASE, HUB, build_tracker

SITE = Path(__file__).resolve().parents[2] / "site"


class ResearchTracker(unittest.TestCase):
    def test_rebuild_and_source_links(self):
        index = json.loads((SITE / "public-guides.json").read_text())
        data = json.loads((SITE / "cancer-research.json").read_text())["pages"]
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / HUB).mkdir()
            shutil.copy(SITE / HUB / "index.html", out / HUB)
            build_tracker(out, index, data)
            for name in ("index.html", "research.csv"):
                self.assertEqual((out / HUB / name).read_bytes(), (SITE / HUB / name).read_bytes())
            self.assertEqual(index, json.loads((SITE / "public-guides.json").read_text()))
        with (SITE / HUB / "research.csv").open() as stream:
            rows = list(csv.DictReader(stream))
        papers = {p["url"]: (p, guide) for guide in data.values() for p in guide["papers"]}
        self.assertCountEqual([row["publication_url"] for row in rows], list(papers))
        months = [r["journal_issue_month"] for r in rows]
        self.assertEqual(months, sorted(months, reverse=True))
        for row in rows:
            paper, guide = papers[row["publication_url"]]
            self.assertEqual(row["guide_topic"], paper["name"])
            self.assertEqual(row["guide_prepared"], guide["checked"])
            self.assertEqual(int(row["journal_issue_month"][:4]), int(paper["year"]))
            url, anchor = urldefrag(row["guide_url"])
            guide_html = (SITE / url.removeprefix(BASE) / "index.html").read_text()
            section = guide_html.split(f'id="{anchor}"', 1)[1].split('class="record ', 1)[0]
            self.assertIn(f'href="{paper["url"]}"', section)

    def test_electronic_dates_and_identifiers(self):
        with (SITE / HUB / "research.csv").open() as stream:
            rows = list(csv.DictReader(stream))
        html = (SITE / HUB / "index.html").read_text()
        self.assertEqual(len({r["doi"].lower() for r in rows}), len(rows))
        self.assertEqual(len({r["pmid"] for r in rows}), len(rows))
        for r in rows:
            self.assertEqual(r["pubmed_url"], f'https://pubmed.ncbi.nlm.nih.gov/{r["pmid"]}/')
            item = html.split('href="' + r['publication_url'] + '" rel="noreferrer"')[1].split('</li>')[0]
            self.assertIn('PMID ' + r['pmid'], item)
            self.assertIn('href="https://doi.org/' + r['doi'] + '"', item)
            self.assertIn('href="' + r['pubmed_url'] + '"', html)
        by_id = {r["pmid"]: r for r in rows}
        self.assertEqual(by_id["39652675"]["journal_issue_month"], "2025-05")
        self.assertEqual(by_id["39652675"]["pubmed_epub_date"], "2024-12-09")
        self.assertEqual(by_id["40706052"]["pubmed_epub_date"], "")
        missing = sum(not r["pubmed_epub_date"] for r in rows)
        self.assertEqual(missing, 6)
        extra = {"38055253": "2023-12-06", "38598794": "2024-04-10",
                 "39167807": "2024-08-21", "39413375": "2024-10-16",
                 "40706052": "2025-10-15"}
        for r in rows:
            self.assertEqual(r["online_date"], r["pubmed_epub_date"] or extra.get(r["pmid"], ""))
            if r["pubmed_epub_date"]:
                self.assertEqual(r["online_date_source"], "PubMed")
                self.assertEqual(r["online_date_source_url"], r["pubmed_url"])
            elif r["pmid"] in extra:
                agile = r["pmid"] == "40706052"
                self.assertEqual(r["online_date_source"], "Crossref" if agile else "NEJM")
                self.assertTrue(r["online_date_source_url"].endswith(r["doi"]))
                self.assertIn('href="' + r["online_date_source_url"] + '"', html)
            else:
                self.assertEqual(r["pmid"], "39550172")
                self.assertFalse(r["online_date_source"] or r["online_date_source_url"])
        self.assertEqual(html.count("Online date unconfirmed"), 1)
        self.assertEqual([r["first_edition_date"] for r in rows if r["first_edition_date"]], ["2025-07-24"])
        self.assertIn("PMC12550153", by_id["40706052"]["first_edition_source_url"])
        self.assertIn("First Edition, 24 Jul 2025", html)

    def test_agile_reports_share_one_trial_but_have_distinct_citations(self):
        from scripts.build_priority import paper, paper_schema
        from test_discovery import Document
        guide = 'leukaemia-clinical-trials/'
        html = (SITE / guide / 'index.html').read_text()
        hub = (SITE / HUB / 'index.html').read_text()
        papers = json.loads((SITE / 'cancer-research.json').read_text())['pages']['leukaemia']['papers']
        primary = 'https://pubmed.ncbi.nlm.nih.gov/35443108/'
        followup = 'https://pubmed.ncbi.nlm.nih.gov/40706052/'
        full_text = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12550153/'
        article = next(r for r in papers if r['url'] == followup)
        self.assertIn(paper(article), html)
        self.assertIn(paper_schema(BASE + guide, article), Document(html).schemas[0]['mentions'])
        schema = paper_schema(BASE + guide, article)
        self.assertEqual(schema['sameAs'], full_text)
        self.assertEqual(schema['citation'], primary)
        self.assertEqual(schema['url'], followup)
        for source in (primary, full_text, followup):
            self.assertIn(source, Document(paper(article)).links)
        self.assertIn('../' + guide + '#agile-reports', Document(hub).links)
        self.assertEqual(html.count('id="agile-reports"'), 1)
        self.assertIn('NCT03173248', paper(article))
        self.assertNotIn(primary, (SITE / HUB / 'research.csv').read_text())

    def test_enza_p_reports_share_one_trial_and_distinguish_outcomes(self):
        from scripts.build_priority import paper, paper_schema
        from test_discovery import Document
        guide = 'prostate-cancer-clinical-trials/'
        html = (SITE / guide / 'index.html').read_text()
        hub = (SITE / HUB / 'index.html').read_text()
        papers = json.loads((SITE / 'cancer-research.json').read_text())['pages']['prostate-cancer']['papers']
        primary = 'https://pubmed.ncbi.nlm.nih.gov/38621400/'
        followup = 'https://pubmed.ncbi.nlm.nih.gov/39956124/'
        first_pdf = 'https://anzup.org.au/wp-content/uploads/2024/04/ENZAp-Lancet-Onc.pdf'
        second_pdf = 'https://anzup.org.au/wp-content/uploads/2025/03/Emmett-ENZA-p-Lancet-Oncol-2025.pdf'
        article = next(r for r in papers if r['url'] == followup)
        self.assertIn('were assigned to', article['experiment'])
        self.assertIn(paper(article), html)
        schema = paper_schema(BASE + guide, article)
        self.assertIn(schema, Document(html).schemas[0]['mentions'])
        self.assertEqual(schema['sameAs'], second_pdf)
        self.assertEqual(schema['citation'], primary)
        self.assertEqual(schema['url'], followup)
        for source in (first_pdf, second_pdf, followup):
            self.assertIn(source, Document(paper(article)).links)
        self.assertIn('../' + guide + '#enza-p-reports', Document(hub).links)
        self.assertEqual(html.count('id="enza-p-reports"'), 1)
        self.assertIn('NCT04419402', paper(article))
        self.assertNotIn(primary, (SITE / HUB / 'research.csv').read_text())

    def test_preopanc_2_distinguishes_surgery_from_tumour_removal(self):
        from scripts.build_priority import paper, paper_schema, PREOPANC_2, PREOPANC_2_PAPER
        from test_discovery import Document
        guide = 'pancreatic-cancer-clinical-trials/'
        html = (SITE / guide / 'index.html').read_text()
        hub = (SITE / HUB / 'index.html').read_text()
        papers = json.loads((SITE / 'cancer-research.json').read_text())['pages']['pancreatic-cancer']['papers']
        article = next(r for r in papers if r['url'] == PREOPANC_2)
        rendered = paper(article)
        self.assertIn(rendered, html)
        schema = paper_schema(BASE + guide, article)
        self.assertIn(schema, Document(html).schemas[0]['mentions'])
        self.assertEqual(schema['sameAs'], PREOPANC_2_PAPER)
        self.assertIn(PREOPANC_2_PAPER, Document(rendered).links)
        self.assertIn(PREOPANC_2, Document(rendered).links)
        self.assertIn('../' + guide + '#preopanc-2-surgery', Document(hub).links)
        self.assertEqual(html.count('id="preopanc-2-surgery"'), 1)
        self.assertIn('remaining 369, not just those who had surgery', rendered)
        self.assertIn('185 in the analysis; 156 had an operation and 142 had their tumour removed', rendered)
        self.assertIn('184 in the analysis; 166 had an operation and 138 had their tumour removed', rendered)
        self.assertIn('did not establish that the two approaches have identical outcomes', rendered)
        self.assertIn('not a listing of Australian trial places', rendered)

    def test_rasolute_302_distinguishes_g12_from_full_group(self):
        from scripts.build_priority import marker, paper, paper_schema, RASOLUTE_302, RASOLUTE_302_PAPER
        from test_discovery import Document
        guide = 'pancreatic-cancer-clinical-trials/'
        html = (SITE / guide / 'index.html').read_text()
        hub = (SITE / HUB / 'index.html').read_text()
        data = json.loads((SITE / 'cancer-research.json').read_text())['pages']['pancreatic-cancer']
        article = next(r for r in data['papers'] if r['url'] == RASOLUTE_302)
        rendered = paper(article)
        self.assertIn(rendered, html)
        schema = paper_schema(BASE + guide, article)
        self.assertIn(schema, Document(html).schemas[0]['mentions'])
        self.assertEqual(schema['sameAs'], RASOLUTE_302_PAPER)
        self.assertIn(RASOLUTE_302_PAPER, Document(rendered).links)
        self.assertIn(RASOLUTE_302, Document(rendered).links)
        self.assertIn('../' + guide + '#rasolute-302-groups', Document(hub).links)
        ras = next(m for m in data['markers'] if m['name'] == 'RAS mutations')
        marker_html = marker(ras, 'pancreatic-cancer')
        self.assertIn(marker_html, html)
        self.assertIn('#rasolute-302-groups', Document(marker_html).links)
        self.assertEqual(html.count('id="rasolute-302-groups"'), 1)
        self.assertIn('459 of 500, calculated from the reported percentage', rendered)
        self.assertIn('same 459 people plus 41 others', rendered)
        self.assertIn('not a separate estimate for those 41 people', rendered)
        self.assertIn('does not predict how long someone will live', rendered)
        self.assertIn('Neither comparison establishes first-treatment results or an available Australian trial place', rendered)
