import json
import unittest
from pathlib import Path


SITE = Path(__file__).resolve().parents[2] / "site"
REPORT_URL = "https://trialwise.com.au/australian-clinical-trials-report/"


class PublicGuideDirectory(unittest.TestCase):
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
