"""Render source-linked teletrial examples from a separate, dated evidence file."""
import json
from datetime import date
from html import escape
from pathlib import Path
import re

START = '<!-- teletrials:start -->'
END = '<!-- teletrials:end -->'
NAV = '<p><a href="#teletrial-network">Regional patients: explore teletrial hospital networks →</a></p>'
SCRIPT = '<script src="teletrial-networks.js"></script>'
CASE_START = '<!-- socrates-teletrial:start -->'
CASE_END = '<!-- socrates-teletrial:end -->'
CASE_CARD_START = "/* teletrial-evidence:start */"
CASE_CARD_END = "/* teletrial-evidence:end */"
CASE_LINK = '<p><a href="#socrates-teletrial">Historical teletrial example: follow-up closer to home</a></p>'
STATES = {'ACT':'Australian Capital Territory','NSW':'New South Wales','NT':'Northern Territory','QLD':'Queensland','SA':'South Australia','TAS':'Tasmania','VIC':'Victoria','WA':'Western Australia'}


def render_finder_case(case):
    h = escape
    published = date.fromisoformat(case['sourcePublishedOn']).strftime('%d %B %Y')
    return f"""{CASE_START}
        <section class="hub" id="socrates-teletrial" aria-labelledby="socrates-teletrial-heading">
          <h2 id="socrates-teletrial-heading">SOCRATES HCC: can follow-up happen closer to home?</h2>
          <p><strong>Historical teletrial example · {h(published)}</strong> · <a href="#{h(case['studyId'].lower())}">{h(case['studyId'])}</a></p>
          <p>In a published case study, {h(case['sourcePublisher'])} reported that <strong>{h(case['satellite']['name'])} ({h(case['satellite']['state'])})</strong> had opened as a satellite of <strong>{h(case['primary']['name'])} ({h(case['primary']['state'])})</strong> for this study. The report describes how follow-up could take place at a satellite, and notes that a supervision plan was developed.</p>
          <p>This is dated evidence, not confirmation of a current satellite opening, treatment at Royal Darwin or any particular visit arrangement. These hospitals are not added to the finder’s registry-based site list.</p>
          <h3>Questions to take to your oncologist or the trial coordinator</h3>
          <ul>
            <li>Is Royal Darwin still approved for this study, and is the study accepting new participants at any suitable site?</li>
            <li>Which visits, if any, could take place at my local hospital or by video?</li>
            <li>Which appointments and procedures would require travelling to the primary hospital?</li>
          </ul>
          <p><a href="{h(case['sourceURL'])}">Read the dated ACTA teletrial account</a> · <a href="{h(case['coordinatorSource'])}">TROG study information and public contact</a> · <a href="{h(case['studySource'])}">ANZCTR record</a> · <a href="../cancer-trial-hospitals/#teletrial-network">More teletrial examples</a></p>
        </section>
        {CASE_END}"""


def build_finder_case(site, case):
    page = site / 'liver-cancer-clinical-trials' / 'index.html'
    html = page.read_text()
    section = render_finder_case(case)
    # Append a separate source-note link inside the existing card, not its site list.
    start = html.index(f'id="{case["studyId"].lower()}"')
    end = html.index('<div class="refline">', start)
    if CASE_LINK not in html[start:end]:
        html = html[:end] + CASE_LINK + html[end:]
    if CASE_START in html:
        html = re.sub(re.escape(CASE_START) + r'.*?' + re.escape(CASE_END), lambda _: section, html, flags=re.S)
    else:
        marker = '<div class="hub" id="biomarkers">'
        if html.count(marker) != 1:
            raise ValueError('SOCRATES guide insertion point not found')
        html = html.replace(marker, section + '\n        ' + marker, 1)
    page.write_text(html)


def render_panel(data):
    h = escape
    studies = data['studies']
    count = sum(len(c['satellites']) for s in studies for c in s['clusters'])
    checked = date.fromisoformat(data['reviewedOn']).strftime('%d %b %Y')
    chunks = [f'''{START}
    <div id="teletrial-network" class="teletrial-network" aria-labelledby="teletrial-heading">
      <h2 id="teletrial-heading">Australian teletrial hospital networks</h2>
      <p>Some trials can use a local hospital working with a primary trial hospital. The study team must confirm which visits can happen locally or by video and which require travel.</p>
      <p><strong>{len(studies)} documented studies · {count} primary-to-satellite relationships</strong> from <a href="{h(data['networkSource'])}" rel="noreferrer">GI Cancer Trials</a>. Sources read <time datetime="{h(data['reviewedOn'])}">{checked}</time>.</p>
      <p class="teletrial-note">Includes historical and follow-up studies; this is not a list of currently recruiting satellite sites. Local availability and visit arrangements are unconfirmed. The six GI Cancer Trials examples are separate from our trial finder and the dated access report.</p>
      <div id="teletrial-filter" hidden><label for="teletrial-state">Filter by satellite location</label><select id="teletrial-state" autocomplete="off"><option value="">All states and territories</option>{''.join(f'<option value="{code}">{name}</option>' for code,name in STATES.items())}</select><p id="teletrial-count" role="status"></p></div>''']
    for study in sorted(studies, key=lambda s: (s['sourceStatus'] != 'Open', s['name'])):
        states = sorted({site['state'] for c in study['clusters'] for site in c['satellites']})
        slug = study['name'].lower()
        chunks.append(f'''      <details class="teletrial-study" id="teletrial-{h(slug)}" data-satellite-states="{' '.join(states)}" {'open' if study['sourceStatus'] == 'Open' else ''}>
        <summary>{h(study['name'])} <span>· Study page: {h(study['sourceStatus'])}</span></summary>
        <p><a href="{h(study['studySource'])}" rel="noreferrer">Original study group page →</a> · not confirmation of a local opening.</p>''')
        for cluster in study['clusters']:
            primary = cluster['primary']
            satellite = ''.join(f'<li>{h(site["name"])} ({h(site["state"])})</li>' for site in cluster['satellites'])
            chunks.append(f'''        <div class="teletrial-cluster" data-satellite-states="{' '.join(sorted({site['state'] for site in cluster['satellites']}))}"><div><strong>Primary hospital</strong><p>{h(primary['name'])} ({h(primary['state'])})</p></div><div><strong>Documented satellite hospitals</strong><ul>{satellite}</ul></div></div>''')
        chunks.append('      </details>')
    chunks.append(f'''      <p id="teletrial-empty" hidden>No documented examples for this state in this sample. That does not mean there are no teletrials. Ask the study team about a local hospital.</p>
      {render_finder_link(data)}
      <p><strong>Ask your oncologist:</strong> Can my local hospital participate as a satellite for this study, and which visits would still need travel?</p>
      <p><a href="{h(data['modelSource'])}" rel="noreferrer">Australian Teletrial Program: model and supervision</a> · <a href="{h(data['patientSource'])}" rel="noreferrer">Patient information</a> · <a href="teletrial-networks.json" download>Download evidence (JSON)</a> · <a href="../australian-clinical-trials-report/#travel">Travel support</a></p>
    </div>
    {END}''')
    return '\n'.join(chunks)


def render_finder_link(data):
    case, = data['finderEvidence']
    published = date.fromisoformat(case['sourcePublishedOn']).strftime('%B %Y')
    return (f'<div class="teletrial-note"><h3>Separate example from our finder (not part of the filter or counts)</h3>'
            f'<p><a href="{escape(case["citationURL"])}">{escape(case["studyName"])}: {escape(case["satellite"]["name"])} and '
            f'{escape(case["primary"]["name"])}</a> · Historical account from {escape(published)}; current satellite availability is unconfirmed.</p></div>')


def finder_evidence_links(data):
    """Only exact study IDs with dated evidence, never hospital-name matches."""
    return {
        case['studyId']: {
            'url': case['citationURL'],
            'label': ('Historical teletrial account for this study (' +
                      date.fromisoformat(case['sourcePublishedOn']).strftime('%B %Y') + ')')
        }
        for case in data['finderEvidence']
    }


def render_card_evidence(data):
    return (CASE_CARD_START + '\n const teletrialEvidence = ' +
            json.dumps(finder_evidence_links(data), ensure_ascii=False) +
            '\n ' + CASE_CARD_END)


def render_directory_evidence(link):
    path = link["url"].removeprefix("https://trialwise.com.au/")
    return (f'<div class="teletrial-evidence"><a href="../{escape(path)}" data-canonical="{escape(link["url"])}">'
            f'{escape(link["label"])}</a> · Current local arrangements unconfirmed.</div>')


def build_card_links(site, html, data):
    links = finder_evidence_links(data)
    # Match only a complete study ID in a state listing. Keep the hospital
    # names, source link, listing date and status as-is.
    for study_id, link in links.items():
        pattern = r'(<article\s[^>]*id="[a-z]+-' + re.escape(study_id.lower()) + r'"[^>]*>.*?</article>)'
        def attach(match):
            row = match[0]
            evidence = render_directory_evidence(link)
            # Rebuild idempotently when the directory is regenerated.
            row = re.sub(r'<div class="teletrial-evidence">.*?</div>', '', row, flags=re.S)
            return row.replace('<label class="appointment-choice"', evidence + '<label class="appointment-choice"', 1)
        html, n = re.subn(pattern, attach, html, flags=re.S)
        if not n:
            raise ValueError('No directory listings for documented finder study ' + study_id)
    script = site / 'study-briefs.js'
    js = script.read_text()
    block = render_card_evidence(data)
    if CASE_CARD_START not in js:
        raise ValueError('Shared card evidence insertion point not found')
    js, n = re.subn(re.escape(CASE_CARD_START) + r'.*?' + re.escape(CASE_CARD_END),
                    lambda _: block, js, flags=re.S)
    if n != 1:
        raise ValueError('Expected one card evidence insertion point')
    script.write_text(js)
    return html


def build_networks(site):
    folder = site / 'cancer-trial-hospitals'
    page = folder / 'index.html'
    data = json.loads((folder / 'teletrial-networks.json').read_text())
    html = page.read_text()
    panel = render_panel(data)
    if START in html:
        html = re.sub(re.escape(START) + r'.*?' + re.escape(END), lambda _: panel, html, flags=re.S)
    else:
        html = html.replace('<small>Trialwise · General information pending clinical review.', panel + '\n    <small>Trialwise · General information pending clinical review.', 1)
    if NAV not in html:
        html = html.replace('<div hidden id="filter">', NAV + '\n    <div hidden id="filter">', 1)
    if SCRIPT not in html:
        html = html.replace('<script src="directory.js"></script>', '<script src="directory.js"></script>' + SCRIPT, 1)
    if panel not in html or NAV not in html or SCRIPT not in html:
        raise ValueError('Teletrial insertion point not found')
    html = build_card_links(site, html, data)
    page.write_text(html)
    case, = data['finderEvidence']
    build_finder_case(site, case)


if __name__ == '__main__':
    build_networks(Path(__file__).resolve().parents[1] / 'site')
