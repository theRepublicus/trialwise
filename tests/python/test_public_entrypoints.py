import unittest
from pathlib import Path


SITE = Path(__file__).resolve().parents[2] / "site"


class PublicEntrypoints(unittest.TestCase):
    def test_brain_selector_targets_public_guide(self):
        source = (SITE / "index.html").read_text()
        self.assertIn(
            '<option value="./brain-cancer-clinical-trials/">Brain cancer</option>',
            source,
        )
        self.assertNotIn(
            '<option value="./my-trials/#brain-cancer">Brain cancer</option>',
            source,
        )

    def test_shared_demo_password_is_not_promoted(self):
        for relative_path in ["index.html", "how-trialwise-works/index.html"]:
            source = (SITE / relative_path).read_text()
            self.assertNotIn("password “test”", source)
            self.assertNotIn("test demo", source.lower())


if __name__ == "__main__":
    unittest.main()
