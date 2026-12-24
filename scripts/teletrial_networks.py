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
STATES = {'ACT':'Australian Capital Territory','NSW':'New South Wales','NT':'Northern Territory','QLD':'Queensland','SA':'South Australia','TAS':'Tasmania','VIC':'Victoria','WA':'Western Australia'}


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
      <p class="teletrial-note">Includes historical and follow-up studies; this is not a list of currently recruiting satellite sites. Local availability and visit arrangements are unconfirmed. The examples are separate from our trial finder and the dated access report.</p>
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
      <p><strong>Ask your oncologist:</strong> Can my local hospital participate as a satellite for this study, and which visits would still need travel?</p>
      <p><a href="{h(data['modelSource'])}" rel="noreferrer">Australian Teletrial Program: model and supervision</a> · <a href="{h(data['patientSource'])}" rel="noreferrer">Patient information</a> · <a href="teletrial-networks.json" download>Download evidence (JSON)</a> · <a href="../australian-clinical-trials-report/#travel">Travel support</a></p>
    </div>
    {END}''')
    return '\n'.join(chunks)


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
    page.write_text(html)


if __name__ == '__main__':
    build_networks(Path(__file__).resolve().parents[1] / 'site')
