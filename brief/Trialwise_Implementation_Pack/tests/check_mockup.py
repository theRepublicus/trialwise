from playwright.sync_api import sync_playwright
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'mockups'; out=p/'screenshots';out.mkdir(exist_ok=True)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1280,'height':900},device_scale_factor=1);errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r: requests.append(r.url) if r.url.startswith('http') else None)
 page.set_content((p/'index.html').read_text());
 def nav(r):
  page.evaluate('(r)=>location.hash=r',r);page.wait_for_timeout(100)
 nav('home');page.screenshot(path=str(out/'01_home.png'),full_page=True)
 page.get_by_role('link',name='Find my trials').first.click();page.get_by_role('button',name='Next',exact=True).click();page.get_by_role('button',name='Next',exact=True).click();page.get_by_role('button',name='Next',exact=True).click();page.get_by_role('button',name='Show my trials').click();page.get_by_role('button',name='+ Add to my shortlist',exact=True).first.click();assert page.get_by_text('Added to shortlist. Keep exploring.').count();page.screenshot(path=str(out/'02_results.png'),full_page=True)
 nav('shortlist');assert page.get_by_role('button',name='Remove',exact=True).count();page.get_by_role('button',name='Remove',exact=True).click();assert page.get_by_text('No studies saved yet').count()
 nav('results');page.get_by_role('button',name='+ Add to my shortlist',exact=True).first.click();page.get_by_role('link',name='View shortlist (1)').click();page.screenshot(path=str(out/'03_shortlist.png'),full_page=True);page.get_by_role('button',name='Remove',exact=True).click();assert page.get_by_text('No studies saved yet').count()
 for i,r in [(4,'dashboard'),(5,'profile'),(6,'preferences'),(7,'updates'),(8,'support'),(9,'research')]:
  nav(r);page.screenshot(path=str(out/f'{i:02}_{r}.png'),full_page=True)
 nav('preferences');assert page.locator('input[type=checkbox]:checked').count()==0;page.get_by_label('Receive sponsored research invitations by email').check();page.get_by_role('button',name='Save demo preferences').click();page.get_by_role('link',name='My Trialwise').click();page.get_by_role('link',name='View my updates').click();assert page.get_by_text('Not authorised for sponsored dispatch.',exact=False).count()
 nav('support');page.get_by_role('button',name='Person 02 · Lung cancer').click();assert page.get_by_text('Studying a new medicine for lung cancer',exact=True).count()==1;page.get_by_role('button',name='+ Add a person').click();assert page.get_by_text('No tracked studies yet.').count()
 nav('research');page.get_by_role('button',name='Request simulated review').click();assert page.get_by_text('Complete all three verification checks',exact=False).count();[page.locator(f'input[data-field="camp:{k}"]').check() for k in ['ethics','site','copy']];page.get_by_role('button',name='Request simulated review').click();assert page.get_by_text('Review requested (demo)',exact=True).count()
 page.set_viewport_size({'width':390,'height':844});
 for r in ['home','start','results','shortlist','dashboard','profile','preferences','updates','support','research','account']:
  nav(r);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),r
 nav('home');page.screenshot(path=str(out/'10_mobile_home.png'),full_page=True);assert not errors,errors;assert not requests,requests
 print('PASS: home and onboarding, saving/removing, opt-in defaults and sponsor gate, isolated support cases, campaign gates, 11 routes mobile overflow, no JS exceptions or external HTTP requests.');b.close()
