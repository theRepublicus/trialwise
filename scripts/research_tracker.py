"""Build the public research timeline offline from the same papers as the guides.

Maintain publication-months.json by publication URL. Use PubMed ESummary pubdate
(not epubdate) or Crossref published-print.date-parts where indicated below.
For publication-identifiers.json use PubMed ESummary uid, articleids (doi)
and epubdate (ISO day or empty). Match publisher URLs to PubMed by exact DOI.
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
    identifiers = json.loads(Path(__file__).with_name("publication-identifiers.json").read_text())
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
            ref = identifiers[url]
            pmid, doi = ref["pmid"], ref["doi"]
            pubmed = f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
            if not pmid.isdigit() or not doi.startswith("10.") or (
                    url != pubmed and PRINT_DOIS.get(url, "").lower() != doi.lower()):
                raise ValueError("Check publication identifiers for " + url)
            online = ref["epubdate"]
            if online:
                date.fromisoformat(online)
            rows.append(dict(journal_issue_month=month, cancer=slug.replace("-", " ").capitalize(),
                             guide_topic=paper["name"], publication_url=url, date_source_url=source,
                             guide_url=links[paper["name"]], guide_prepared=guide["checked"],
                             pmid=pmid, doi=doi, pubmed_epub_date=online, pubmed_url=pubmed))
    if any(len({r[key].lower() for r in rows}) != len(rows)
           for key in ("publication_url", "pmid", "doi")):
        raise ValueError("Deduplicate shared publications before counting them")
    return sorted(rows, key=lambda row: row["journal_issue_month"], reverse=True)


def item(row):
    month = row["journal_issue_month"]
    label = date.fromisoformat(month + "-01").strftime("%b %Y")
    online = row["pubmed_epub_date"]
    online_label = (f'<time datetime="{online}">{date.fromisoformat(online).strftime("%d %b %Y")}</time>'
                    if online else 'date missing in PubMed')
    pmid = "PMID " + row["pmid"]
    if row["pubmed_url"] != row["publication_url"]:
        pmid = f'<a href="{row["pubmed_url"]}" rel="external noreferrer">{pmid}</a>'
    doi = escape(row["doi"])
    cancer = escape(row["cancer"])
    topic = escape(row["guide_topic"])
    link = escape(row["guide_url"].removeprefix(BASE))
    return f'''<li data-cancer="{cancer}">
<small>{cancer} · Issue <time datetime="{month}">{label}</time> · Online {online_label}</small>
<a href="../{link}">{topic}</a>
<a href="{escape(row["publication_url"])}" rel="noreferrer" aria-label="Original paper for {topic}">Original paper</a>
<small class="paper-ids">{pmid} · <a href="https://doi.org/{doi}" rel="external noreferrer">DOI {doi}</a></small></li>'''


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
    dated = sum(bool(r["pubmed_epub_date"]) for r in rows)
    blocks = [f'''<!-- timeline:start -->
<section id="research-tracker" aria-labelledby="tracker-title">
<h2 id="tracker-title">Cancer Research Tracker</h2>
<p>Choose a topic for a plain-language summary from one of {len(cancers)} cancer guides.</p>
<p>Papers can appear online before the journal issue. PubMed lists online dates for {dated} of {len(rows)} selected papers. Publication does not confirm local trial openings.</p>
<div hidden id="paper-controls"><label for="paper-filter">Filter by cancer type</label>
<select id="paper-filter" autocomplete="off"><option value="">All cancer types</option>{options}</select>
<label for="paper-order">Newest first by</label>
<select id="paper-order" autocomplete="off"><option value="issue">Journal issue</option><option value="online">Online publication</option></select>
<span role="status"></span></div>
<div id="paper-years">''']
    for i, (year, group) in enumerate(groupby(rows, key=lambda r: r["journal_issue_month"][:4])):
        articles = list(group)
        count = len(articles)
        blocks.append(f'<details{" open" if i == 0 else ""}><summary>{year} · <span>{count} {"paper" if count == 1 else "papers"}</span></summary><ul>')
        blocks.extend(item(row) for row in articles)
        blocks.append("</ul></details>")
    blocks.append(f'''</div>
<p><a href="research.csv" download>Download all {len(rows)} papers, dates and identifiers (CSV)</a></p>
<p class="notes">This list covers only the papers featured in our guides. Issue dates come from PubMed or Crossref print records. Online dates use PubMed’s electronic publication field and may differ from the earliest public version. Missing dates appear last when sorted by online publication. Use the PMID or DOI to find the same paper with your care team. Trialwise prepared the guide summaries on {prepared}. Independent clinical review is pending.</p>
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
