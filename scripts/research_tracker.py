"""Build the public research timeline offline from the same papers as the guides.

Maintain publication-months.json by publication URL. Use PubMed ESummary pubdate
(not epubdate) or Crossref published-print.date-parts where indicated below.
For publication-identifiers.json use PubMed ESummary uid, articleids (doi)
and epubdate (ISO day or empty). Match publisher URLs to PubMed by exact DOI.
For missing epubdate only, check the exact DOI on the journal page or in
Crossref published-online.date-parts. Keep prepublication dates separate.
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


# NEJM article history, "Published online". Dates are keyed by article DOI.
NEJM_ONLINE = {
    "10.1056/NEJMoa2309169": "2023-12-06",
    "10.1056/NEJMoa2310532": "2024-04-10",
    "10.1056/NEJMoa2313906": "2024-08-21",
    "10.1056/NEJMoa2405888": "2024-10-16",
}
AGILE = "10.1182/bloodadvances.2025016399"


def online_evidence(doi, pubmed, epub):
    """Return the date used for sorting and a separately labelled earlier edition."""
    online, source, url = epub, "PubMed" if epub else "", pubmed if epub else ""
    early, early_url = "", ""
    if not epub and doi in NEJM_ONLINE:
        online, source = NEJM_ONLINE[doi], "NEJM"
        url = "https://www.nejm.org/doi/full/" + doi
    if doi == AGILE:
        if not epub:
            online, source = "2025-10-15", "Crossref"
            url = "https://api.crossref.org/works/" + doi
        early = "2025-07-24"
        early_url = "https://pmc.ncbi.nlm.nih.gov/articles/PMC12550153/pdf/#page=1"
    if online:
        date.fromisoformat(online)
    return dict(online_date=online, online_date_source=source, online_date_source_url=url,
                first_edition_date=early, first_edition_source_url=early_url)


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
            rows.append(dict(journal_issue_month=month, cancer=slug.replace("-", " ").capitalize(),
                             guide_topic=paper["name"], publication_url=url, date_source_url=source,
                             guide_url=links[paper["name"]], guide_prepared=guide["checked"],
                             pmid=pmid, doi=doi, pubmed_epub_date=online, pubmed_url=pubmed,
                             **online_evidence(doi, pubmed, online)))
    if any(len({r[key].lower() for r in rows}) != len(rows)
           for key in ("publication_url", "pmid", "doi")):
        raise ValueError("Deduplicate shared publications before counting them")
    return sorted(rows, key=lambda row: row["journal_issue_month"], reverse=True)


def item(row):
    month = row["journal_issue_month"]
    label = date.fromisoformat(month + "-01").strftime("%b %Y")
    online = row["online_date"]
    online_label = "Online date unconfirmed"
    evidence = ""
    if online:
        shown = date.fromisoformat(online).strftime("%d %b %Y")
        online_label = f'Online <time datetime="{online}">{shown}</time>'
        if row["online_date_source"] != "PubMed":
            evidence = (f'<br><a href="{escape(row["online_date_source_url"])}" rel="external noreferrer">'
                        f'Online date from {escape(row["online_date_source"])}</a>')
    if row["first_edition_date"]:
        early = date.fromisoformat(row["first_edition_date"]).strftime("%d %b %Y")
        evidence += (f'<br>Publication history · <a href="{escape(row["first_edition_source_url"])}" '
                     f'rel="external noreferrer">Blood Advances First Edition, {early} (PDF)</a>')
    if row["doi"] == AGILE:
        evidence += ('<br>July and October refer to the same follow-up paper. '
                     '<a href="../leukaemia-clinical-trials/#agile-reports">Why do AGILE reports count 146 or 148 people?</a>')
    if row["doi"] == "10.1038/s41591-025-03961-8":
        evidence += ('<br><a href="../prostate-cancer-clinical-trials/#amplitude-groups">'
                     'Why did AMPLITUDE report BRCA results separately?</a>')
    if row["pmid"] == "42223072":
        evidence += ('<br><a href="../pancreatic-cancer-clinical-trials/#rasolute-302-groups">'
                     'Which RAS changes were represented in RASolute 302?</a>')
    if row["pmid"] == "40945523":
        evidence += ('<br><a href="../pancreatic-cancer-clinical-trials/#preopanc-2-surgery">'
                     'Did everyone in PREOPANC-2 have their tumour removed?</a>')
    if row["pmid"] == "39956124":
        evidence += ('<br><a href="../prostate-cancer-clinical-trials/#enza-p-reports">'
                     'ENZA-p · What do the two reports measure?</a>')
    if row["pmid"] == "38598794":
        evidence += ('<br><a href="../lung-cancer-clinical-trials/#alina-groups">'
                     'Why does ALINA report two sets of two-year results?</a>')
    if row["pmid"] == "41104938":
        evidence += ('<br><a href="../lung-cancer-clinical-trials/#flaura2-groups">'
                     'Why did FLAURA2 count 557 people for survival and 551 for safety?</a>')
    if row["pmid"] == "40454637":
        evidence += ('<br><a href="../breast-cancer-clinical-trials/#serena-6-groups">'
                     'Why did SERENA-6 test 3,256 people but compare treatments in 315?</a>')
    if row["pmid"] == "41160818":
        evidence += ('<br><a href="../breast-cancer-clinical-trials/#destiny-breast09-outcomes">'
                     'What do 40.7 and 26.9 months mean?</a>')
    if row["pmid"] == "40451950":
        evidence += ('<br><a href="../brain-cancer-clinical-trials/#car-t-scans">'
                     'What counts as a confirmed response on a scan?</a>')
    if row["pmid"] == "41175888":
        evidence += ('<br><a href="../brain-cancer-clinical-trials/#indigo-outcomes">'
                     'Why does 20.1 months appear twice?</a>')
    if row["pmid"] == "38828984":
        evidence += ('<br><a href="../melanoma-clinical-trials/#nadina-outcome">'
                     'What did “event-free” mean at 12 months?</a>')
    if row["pmid"] == "39978375":
        evidence += ('<br><a href="../melanoma-clinical-trials/#abc-reports">'
                     'ABC trial · What do the 2018 and 2025 reports measure?</a>')
    pmid = "PMID " + row["pmid"]
    if row["pubmed_url"] != row["publication_url"]:
        pmid = f'<a href="{row["pubmed_url"]}" rel="external noreferrer">{pmid}</a>'
    doi = escape(row["doi"])
    cancer = escape(row["cancer"])
    topic = escape(row["guide_topic"])
    link = escape(row["guide_url"].removeprefix(BASE))
    paper_label = "2025 follow-up on PubMed" if row["doi"] == AGILE or row["pmid"] in ("39978375", "41175888", "39956124") else "Original paper"
    return f'''<li data-cancer="{cancer}">
<small>{cancer} · Issue <time datetime="{month}">{label}</time> · {online_label}</small>
<a href="../{link}">{topic}</a>
<a href="{escape(row["publication_url"])}" rel="noreferrer" aria-label="{paper_label} for {topic}">{paper_label}</a>
<small class="paper-ids">{pmid} · <a href="https://doi.org/{doi}" rel="external noreferrer">DOI {doi}</a>{evidence}</small></li>'''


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
    dated = sum(bool(r["online_date"]) for r in rows)
    pubmed_count = sum(bool(r["pubmed_epub_date"]) for r in rows)
    blocks = [f'''<!-- timeline:start -->
<section id="research-tracker" aria-labelledby="tracker-title">
<h2 id="tracker-title">Cancer Research Tracker</h2>
<p>Choose a topic for a plain-language summary from one of {len(cancers)} cancer guides.</p>
<p>Papers can appear online before the journal issue. We found online publication dates for {dated} of {len(rows)} selected papers. Publication does not confirm local trial openings.</p>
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
<p class="notes">This list covers only the papers featured in our guides. Issue dates come from PubMed or Crossref print records. The online sort uses {pubmed_count} dates from PubMed and {dated - pubmed_count} from journal pages or Crossref when PubMed has no electronic date. An earlier edition may exist. We show that date separately where identified. Papers without a confirmed online date appear last in this sort. Use the PMID or DOI to find the same paper with your care team. Trialwise prepared the guide summaries on {prepared}. Independent clinical review is pending.</p>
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
