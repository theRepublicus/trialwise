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
