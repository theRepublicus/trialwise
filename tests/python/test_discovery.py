import json
import os
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urldefrag

SITE = Path(os.getenv("TW_SITE_DIR", Path(__file__).resolve().parents[2] / "site"))
ROOT = "https://therepublicus.github.io/trialwise/"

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
if __name__ == "__main__":
    unittest.main()
