"""Render shared navigation as static HTML so links work without JavaScript."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1] / 'site'
REPORT = 'australian-clinical-trials-report/'
TRACKER = 'cancer-clinical-trials/#research-tracker'
GROUPS = {
    'Find a trial': [('Guided trial finder', 'find-trials/'), ('Search trials', '#trial-finder'), ('Cancer types', 'cancer-clinical-trials/'),
                     ('Saved trials', 'my-trials/#resume'), ('Hospital directory', 'cancer-trial-hospitals/'),
                     ('Compare studies', REPORT+'#observatory')],
    'Research & tools': [('Research tracker', TRACKER), ('Trial map', REPORT+'#map'),
                         ('Postcode search', REPORT+'#postcode'), ('Study sources', '#study-sources'),
                         ('Access report', REPORT+'#report')],
    'Patient support': [('Who can join?', 'cancer-trial-eligibility/'), ('Costs and payments', 'cancer-clinical-trial-costs/'),
                        ('Travel assistance', REPORT+'#travel'), ('Appointment checklist', REPORT+'#checklist'),
                        ('Cancer Council 13&nbsp;11&nbsp;20', '#patient-support')],
    'About Trialwise': [('How we select studies', 'how-trialwise-works/'), ('Concierge', 'concierge/'),
                        ('Privacy', 'how-trialwise-works/#privacy'),
                        ('Corrections', 'how-trialwise-works/#corrections')],
}

def render(page):
    path = page.parent.relative_to(ROOT).as_posix()
    base = './' if path == '.' else '../'
    logo = f'<a class="brand" href="{base}"><img src="{base}trialwise.svg" width="438" height="100" alt="Trialwise"></a>'
    nav = ''
    for name, href in [('Home',''), ('Research',TRACKER), ('Concierge','concierge/')]:
        active = ' aria-current="page"' if (path,name) in [('.', 'Home'), ('concierge','Concierge')] else ''
        nav += f'<a href="{base}{href}"{active}>{name}</a>'
    cta, label = ('my-trials/#resume', 'Saved trials') if path == 'find-trials' else ('find-trials/', 'Find trials')
    if path == ".": cta, label = "find-trials/#guided", "Guided search"
    header = f"""<header class="site-head" id="top"><div class="site-bar">{logo}
      <nav aria-label="Main">{nav}</nav>
      <a class="quiz-link" href="{base}{cta}">{label} <span aria-hidden="true">→</span></a>
    </div></header>"""
    columns = ''
    for title, items in GROUPS.items():
        links = ''.join(f'<a href="{base}{target}">{label}</a>' for label,target in items)
        columns += f'<div><h2>{title.replace("&","&amp;")}</h2>{links}</div>\n'
    footer = f"""<footer class="site-foot">
      <div class="site-columns"><div class="foot-brand">{logo}<p>Helping patients and carers explore cancer clinical trials in Australia.</p></div>
      {columns}</div>
      <div class="site-note"><span>Only the study team can confirm eligibility and available places.</span><a href="#top">Back to top ↑</a></div>
    </footer>"""
    s = page.read_text()
    s = s.replace('<script src="../tools-nav.js"></script>', '').replace('<script src="./tools-nav.js"></script>', '')
    s = re.sub(r'<header\b.*?</header>', header, s, count=1, flags=re.S)
    if '<footer' in s:
        s = re.sub(r'<footer\b.*?</footer>', footer, s, count=1, flags=re.S)
    else:
        s = s.replace('</body>',footer+'</body>')
    page.write_text(s)

if __name__ == '__main__':
    for page in [ROOT/'index.html', *ROOT.glob('*/index.html')]:
        if '<header' in page.read_text() and 'trialwise.svg' in page.read_text():
            render(page)
