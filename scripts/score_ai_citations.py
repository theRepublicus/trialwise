"""Generate a dated, per-surface scorecard from observed public AI answers."""
import csv
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
OBSERVATIONS = ROOT / "docs" / "ai-citation-observations.csv"
SCORECARD = ROOT / "docs" / "ai-citation-scorecard.md"


def canonical(url):
    parsed = urlsplit(url.strip())
    if parsed.scheme != "https" or parsed.hostname != "trialwise.com.au":
        return None
    return parsed.path.rstrip("/") + "/"


def compute(rows):
    groups = defaultdict(list)
    seen = set()
    for row in rows:
        key = (row["date"], row["surface"], row["prompt"])
        if key in seen:
            raise ValueError(f"Duplicate observation: {key}")
        seen.add(key)
        if row["result"] not in {"answer", "no_answer", "blocked"}:
            raise ValueError(f"Invalid result: {key}")
        if row["result"] == "answer":
            citations = [canonical(url) for url in row["trialwise_cited_urls"].split(";") if url.strip()]
            if None in citations:
                raise ValueError(f"Non-Trialwise URL in Trialwise citations: {key}")
            expected = canonical(row["expected_url"])
            if expected is None:
                raise ValueError(f"Invalid expected URL: {key}")
            if row["correct_page_cited"] != ("yes" if expected in citations else "no"):
                raise ValueError(f"Incorrect page-match field: {key}")
            if row["attribution_accuracy"] not in {"accurate", "incorrect", "unknown", "not_applicable"}:
                raise ValueError(f"Invalid attribution score: {key}")
        else:
            if any(row[k] for k in ("trialwise_cited_urls", "correct_page_cited", "attribution_accuracy")):
                raise ValueError(f"Unobserved answer has citation fields: {key}")
        groups[(row["date"], row["surface"], row["brand"])].append(row)
    return groups


def fraction(n, d):
    return f"{n}/{d} ({n/d:.0%})" if d else "Unknown"


def render(rows):
    out = [
        "# AI citation scorecard", "",
        "Generated from [observations](ai-citation-observations.csv). See the [measurement protocol](AI-CITATION-TRACKING.md). Each row is a dated sample; blocked sessions are excluded from rates.", "",
        "| Date | Surface | Intent | Answers / observable | Any Trialwise citation | Correct page cited | Attribution accuracy | Blocked |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for (date, surface, brand), group in sorted(compute(rows).items()):
        answers = [r for r in group if r["result"] == "answer"]
        observable = sum(r["result"] != "blocked" for r in group)
        assessed = [r for r in answers if r["attribution_accuracy"] in {"accurate", "incorrect"}]
        out.append("| " + " | ".join((date, surface, brand,
            fraction(len(answers), observable),
            fraction(sum(bool(r["trialwise_cited_urls"].strip()) for r in answers), len(answers)),
            fraction(sum(r["correct_page_cited"] == "yes" for r in answers), len(answers)),
            fraction(sum(r["attribution_accuracy"] == "accurate" for r in assessed), len(assessed)),
            str(len(group)-observable))) + " |")
    out.extend(["", "Citation rates describe these observed prompts only. An absent citation is not a ranking, and a blocked answer is not a citation miss.", ""])
    return "\n".join(out)


if __name__ == "__main__":
    with OBSERVATIONS.open(newline="", encoding="utf-8") as source:
        SCORECARD.write_text(render(list(csv.DictReader(source))), encoding="utf-8")
