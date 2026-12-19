import json
import re
import unittest
from pathlib import Path


SITE = Path(__file__).resolve().parents[2] / "site"
REPORT_URL = "https://trialwise.com.au/australian-clinical-trials-report/"


class PublicGuideDirectory(unittest.TestCase):
    def test_visit_planning_links_and_citations(self):
        directory = json.loads((SITE / "public-guides.json").read_text())
        report = (SITE / "australian-clinical-trials-report/index.html").read_text()
        agents = (SITE / "llms.txt").read_text()
        for slug in ("interstate-cancer-trials", "cancer-clinical-trial-costs"):
            with self.subTest(slug=slug):
                source = (SITE / slug / "index.html").read_text()
                links = source.split('id="plan-visit"', 1)[1].split("</div>", 1)[0]
                for section in ("travel", "checklist"):
                    self.assertIn(f'href="../australian-clinical-trials-report/#{section}"', links)
                    self.assertIn(f'id="{section}"', report)
                    self.assertIn(REPORT_URL + "#" + section, agents)
                url = f"https://trialwise.com.au/{slug}/"
                self.assertIn(url, agents)
                page = next(page for page in directory["pages"] if page["url"] == url)
                schema = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', source)[1])
                self.assertEqual(schema["url"], url)
                self.assertEqual(set(schema["citation"]), set(page["sources"]))
                for citation in schema["citation"]:
                    self.assertIn(f'href="{citation}"', source.split('class="twrefs"', 1)[1])
                for section in ("privacy", "corrections"):
                    self.assertIn(f'how-trialwise-works/#{section}', source.split("<footer", 1)[1])

    def test_report_title_and_sections_match_the_public_page(self):
        directory = json.loads((SITE / "public-guides.json").read_text())
        report = next(page for page in directory["pages"] if page["url"] == REPORT_URL)
        self.assertEqual(
            report["title"],
            "Australian cancer clinical trials access report and hospital map",
        )
        self.assertNotIn(REPORT_URL + "#report", report["sections"])
        self.assertIn(REPORT_URL + "#map", report["sections"])
        self.assertIn(REPORT_URL + "#methods", report["sections"])


if __name__ == "__main__":
    unittest.main()
