"""Build the public research timeline offline from the same papers as the guides.

Maintain publication-months.json by publication URL. Use PubMed ESummary pubdate
(not epubdate) or Crossref published-print.date-parts where indicated below.
Do not substitute a guide preparation date or a trial registry event.
"""
import csv
from datetime import date
from html import escape
from itertools import groupby
import json
from pathlib import Path

BASE = "https://trialwise.com.au/"
HUB = "cancer-clinical-trials/"
PRINT_DOIS = {
    "https://www.nature.com/articles/s41591-025-03961-8": "10.1038/s41591-025-03961-8",
    "https://www.nejm.org/doi/full/10.1056/NEJMoa2409029": "10.1056/NEJMoa2409029",
}


def records(data, pages):
    months = json.loads(Path(__file__).with_name("publication-months.json").read_text())
    rows = []
    for slug, guide in sorted(data.items()):
        page = pages[BASE + slug + "-clinical-trials/"]
        links = {p["name"]: p["link"] for p in page["topics"]["papers"]}
        for paper in guide["papers"]:
            url = paper["url"]
            month = months[url]
            if date.fromisoformat(month + "-01").year != int(paper["year"]):
                raise ValueError("Check issue year for " + url)
            source = url if url.startswith("https://pubmed.ncbi.nlm.nih.gov/") else (
                "https://api.crossref.org/works/" + PRINT_DOIS[url])
            rows.append(dict(journal_issue_month=month, cancer=slug.replace("-", " ").capitalize(),
                             guide_topic=paper["name"], publication_url=url, date_source_url=source,
                             guide_url=links[paper["name"]], guide_prepared=guide["checked"]))
    if len({r["publication_url"] for r in rows}) != len(rows):
        raise ValueError("Deduplicate shared publications before counting them")
    return sorted(rows, key=lambda row: row["journal_issue_month"], reverse=True)


def item(row):
    month = row["journal_issue_month"]
    label = date.fromisoformat(month + "-01").strftime("%b %Y")
    cancer = escape(row["cancer"])
    topic = escape(row["guide_topic"])
    link = escape(row["guide_url"].removeprefix(BASE))
    return f'''<li data-cancer="{cancer}">
<small><time datetime="{month}">{label}</time> · {cancer}</small>
<a href="../{link}">{topic}</a>
<a href="{escape(row["publication_url"])}" rel="noreferrer" aria-label="Original paper for {topic}">Original paper</a></li>'''


def build_tracker(root, index, data):
    pages = {p["url"]: p for p in index["pages"]}
    rows = records(data, pages)
    cancers = sorted({row["cancer"] for row in rows})
    dates = sorted({row["guide_prepared"] for row in rows})
    prepared = " – ".join(date.fromisoformat(d).strftime("%d %b %Y") for d in dict.fromkeys((dates[0], dates[-1])))
    directory = root / HUB
    page = directory / "index.html"
    before, rest = page.read_text().split("<!-- timeline:start -->")
    _, after = rest.split("<!-- timeline:end -->")
    options = "".join(f"<option>{escape(name)}</option>" for name in cancers)
    blocks = [f'''<!-- timeline:start -->
<section id="research-tracker" aria-labelledby="tracker-title">
<h2 id="tracker-title">Cancer Research Tracker</h2>
<p>Explore {len(rows)} selected papers from {len(cancers)} cancer guides. Choose a topic for a plain-language summary or open the original paper.</p>
<p>Dates show the journal issue month. A paper may have appeared online earlier. Publication does not tell you whether a trial is open or a hospital has places.</p>
<div hidden id="paper-controls"><label for="paper-filter">Filter by cancer type</label>
<select id="paper-filter" autocomplete="off"><option value="">All cancer types</option>{options}</select>
<span role="status"></span></div>''']
    for i, (year, group) in enumerate(groupby(rows, key=lambda r: r["journal_issue_month"][:4])):
        articles = list(group)
        count = len(articles)
        blocks.append(f'<details{" open" if i == 0 else ""}><summary>{year} · <span>{count} {"paper" if count == 1 else "papers"}</span></summary><ul>')
        blocks.extend(item(row) for row in articles)
        blocks.append("</ul></details>")
    blocks.append(f'''<p><a href="research.csv" download>Download all {len(rows)} papers and source links (CSV)</a></p>
<p class="notes">This list covers only the papers featured in our guides. Issue dates come from PubMed or Crossref print records. The CSV links to each date source. Trialwise prepared the guide summaries on {prepared}. Independent clinical review is pending.</p>
</section>
<!-- timeline:end -->''')
    page.write_text(before + "\n".join(blocks) + after)
    with (directory / "research.csv").open("w", newline="", encoding="utf-8") as output:
        writer = csv.DictWriter(output, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    hub = pages[BASE + HUB]
    hub["sections"] = list(dict.fromkeys(hub.get("sections", []) + [BASE + HUB + "#research-tracker"]))
    hub["researchTimeline"] = BASE + HUB + "research.csv"
    hub["sources"] = [row["publication_url"] for row in rows]


if __name__ == "__main__":
    import os
    root = Path(os.getenv("TW_SITE_DIR", Path(__file__).resolve().parents[1] / "site"))
    file = root / "public-guides.json"
    index = json.loads(file.read_text())
    build_tracker(root, index, json.loads((root / "cancer-research.json").read_text())["pages"])
    file.write_text(json.dumps(index, ensure_ascii=False, indent=2))
