import csv
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from score_ai_citations import compute, render

class CitationScorecard(unittest.TestCase):
    def row(self, prompt="Question", result="answer", urls="", correct="no", accuracy="not_applicable"):
        return dict(date="2026-12-19",surface="Google AI Overview",brand="Non-brand",
                    prompt=prompt, result=result,
                    expected_url="https://trialwise.com.au/example/",trialwise_cited_urls=urls,
                    correct_page_cited=correct,attribution_accuracy=accuracy)

    def test_denominators_and_fragment(self):
        rows = [self.row(urls="https://trialwise.com.au/example/#trial",correct="yes",accuracy="accurate"),
                self.row(prompt="No citation"),
                self.row(prompt="No AI",result="no_answer",correct="",accuracy=""),
                self.row(prompt="Blocked",result="blocked",correct="",accuracy="")]
        self.assertIn("2/3 (67%) | 1/2 (50%) | 1/2 (50%) | 1/1 (100%) | 1", render(rows))

    def test_reject_bad_matches_and_duplicates(self):
        for rows in ([self.row(urls="https://trialwise.com/",correct="yes")],
                     [self.row(correct="yes")],
                     [self.row(),self.row()],
                     [self.row(result="blocked")]):
            with self.assertRaises(ValueError):
                compute(rows)

    def test_committed_scorecard(self):
        with (ROOT / "docs" / "ai-citation-observations.csv").open(newline="",encoding="utf-8") as f:
            expected=render(list(csv.DictReader(f)))
        self.assertEqual((ROOT / "docs" / "ai-citation-scorecard.md").read_text(),expected)
