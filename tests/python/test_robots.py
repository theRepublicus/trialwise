import unittest
from pathlib import Path


SITE = Path(__file__).resolve().parents[2] / "site"


class Robots(unittest.TestCase):
    def test_public_crawlers_and_sitemap(self):
        source = (SITE / "robots.txt").read_text()
        self.assertIn("User-agent: *\nAllow: /", source)
        self.assertIn("User-agent: OAI-SearchBot\nAllow: /", source)
        self.assertIn("Sitemap: https://trialwise.com.au/sitemap.xml", source)
        self.assertNotIn("therepublicus.github.io", source)
        self.assertNotIn("Disallow:", source)


if __name__ == "__main__":
    unittest.main()
