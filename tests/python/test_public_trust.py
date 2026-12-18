import json
import unittest
from pathlib import Path


SITE = Path(__file__).resolve().parents[2] / "site"
HOW_URL = "https://trialwise.com.au/how-trialwise-works/"
ISSUE_URL = "https://github.com/theRepublicus/trialwise/issues/new?title=Public%20listing%20correction"


class PublicTrustLinks(unittest.TestCase):
    def test_privacy_and_corrections_are_public_and_agent_readable(self):
        how = (SITE / "how-trialwise-works/index.html").read_text()
        self.assertIn('id="privacy"', how)
        self.assertIn('id="corrections"', how)
        self.assertIn(ISSUE_URL, how)
        self.assertIn("Do not include your name, contact details, medical records or other health information.", how)

        directory = json.loads((SITE / "public-guides.json").read_text())
        guide = next(page for page in directory["pages"] if page["url"] == HOW_URL)
        self.assertEqual(
            guide["sections"],
            [HOW_URL + "#privacy", HOW_URL + "#corrections"],
        )

    def test_high_trust_entry_points_link_to_corrections(self):
        for relative_path in [
            "index.html",
            "recurrent-glioblastoma-trials/index.html",
            "australian-clinical-trials-report/index.html",
        ]:
            source = (SITE / relative_path).read_text()
            self.assertIn("how-trialwise-works/#corrections", source)


if __name__ == "__main__":
    unittest.main()
