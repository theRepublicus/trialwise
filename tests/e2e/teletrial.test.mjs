import test from 'node:test';
import assert from 'node:assert/strict';
import {launch,openPage,BASE} from './harness.mjs';

test('Documented teletrial networks filter independently by satellite state and preserve source evidence',async()=>{
  const b=await launch();
  try {
    const p=await openPage(b,{entry:'cancer-trial-hospitals/',hash:'#teletrial-network',signedIn:false,viewport:{width:320,height:800}});
    const panel=p.locator('#teletrial-network');
    assert.match(await panel.innerText(),/6 documented studies · 18 primary-to-satellite relationships/);
    assert.match(await panel.innerText(),/Local availability and visit arrangements are unconfirmed/);
    assert.equal(await panel.locator('.teletrial-study').count(),6);
    const requests=[];
    p.on('request',r=>requests.push(r.url()));
    await p.locator('#teletrial-state').focus();
    await p.selectOption('#teletrial-state','NT');
    assert.equal(await panel.locator('.teletrial-study:visible').count(),1);
    assert.ok(await panel.locator('#teletrial-ascend').isVisible());
    assert.match(await panel.locator('#teletrial-ascend').innerText(),/Royal Darwin Hospital/);
    await p.selectOption('#teletrial-state','QLD');
    assert.equal(await panel.locator('.teletrial-study:visible').count(),2);
    assert.equal(await panel.locator('.teletrial-cluster:visible').count(),2);
    assert.match(await panel.locator('#teletrial-stopnet').innerText(),/Toowoomba Hospital/);
    await p.selectOption('#teletrial-state','WA');
    assert.ok(await p.locator('#teletrial-empty').isVisible());
    assert.match(await p.locator('#teletrial-count').innerText(),/0 documented study examples/);
    await p.selectOption('#teletrial-state','');
    assert.equal(await panel.locator('.teletrial-study:visible').count(),6);
    await p.fill('#find','Austin Health');
    assert.equal(await p.locator('article:visible').count(),2);
    assert.equal(await panel.locator('.teletrial-study:visible').count(),6);
    for(const width of [320,390,768,1280]){
      await p.setViewportSize({width,height:800});
      assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    assert.equal(p.url(),BASE+'cancer-trial-hospitals/#teletrial-network');
    assert.deepEqual(requests,[]);
    assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[]);
    assert.deepEqual(p.errors,[]);
    await p.route('**/teletrial-networks.js', route=>route.abort());
    await p.reload();
    assert.equal(await panel.locator('.teletrial-study').count(),6);
    assert.ok(await p.locator('#teletrial-filter').isHidden());
    await panel.locator('#teletrial-ascolt summary').press('Enter');
    assert.match(await panel.locator('#teletrial-ascolt').innerText(),/Dubbo Hospital/);
  } finally {await b.close()}
});

for (const entry of ['', 'find-trials/']) {
  test('Teletrial access is not assumed; shortlist prompts about local, video and primary visits on /'+entry,async()=>{
    const b=await launch();
    try {
      const p=await openPage(b,{entry,hash:'',signedIn:false,viewport:{width:320,height:800}});
      await p.selectOption(entry?'#cancer':'#pick',{label:'Brain cancer'});
      await p.selectOption(entry?'#state':'#region','NT');
      if (!entry) await p.click('#quick-find button');
      const emptyLink=p.getByRole('link',{name:'Explore teletrial hospital networks →'});
      await emptyLink.waitFor({state:"visible"});
      assert.ok(await emptyLink.isVisible());
      assert.equal(new URL(await emptyLink.getAttribute('href'),p.url()).href,BASE+'cancer-trial-hospitals/#teletrial-network');
      await p.selectOption(entry?'#state':'#region','NSW');
      if (!entry) await p.click('#quick-find button');
      const card=p.locator(entry?'#results article':'#browse-list article').first();
      assert.equal(await card.locator('.teletrial-badge').innerText(),'Teletrial access not verified');
      await card.locator('.view-study').press('Enter');
      const visit=card.locator('.teletrial-visit-plan');
      await visit.locator('summary').press('Enter');
      assert.match(await visit.innerText(),/Local hospital.*Video.*Primary hospital/s);
      assert.match(await visit.innerText(),/Can my local hospital participate as a satellite site/);
      assert.equal(await visit.locator('a').getAttribute('href'), BASE+'cancer-trial-hospitals/#teletrial-network');
      await card.locator('.tw-pick').press('Enter');
      await p.locator('.tw-tray button').press('Enter');
      assert.match(await p.locator('.tw-review').innerText(),/Can my local hospital participate as a satellite/);
      assert.ok(await p.locator('.tw-review').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.deepEqual(p.errors,[]);
      assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[]);
    } finally {await b.close()}
  });
}

test('Dated SOCRATES case links from the liver study and remains separate from network counts', async()=>{
  const b=await launch();
  try {
    const p=await openPage(b,{entry:'liver-cancer-clinical-trials/',hash:'#actrn12621001444875',signedIn:false,viewport:{width:320,height:800}});
    await p.getByRole('link',{name:'Historical teletrial example: follow-up closer to home'}).press('Enter');
    assert.equal(new URL(p.url()).hash,'#socrates-teletrial');
    const section=p.locator('#socrates-teletrial');
    assert.match(await section.innerText(),/30 July 2025/);
    assert.match(await section.innerText(),/Royal Darwin Hospital.*Flinders Medical Centre/s);
    assert.match(await section.innerText(),/not confirmation of a current satellite opening/);
    assert.equal(await section.getByRole('link',{name:'Read the dated ACTA teletrial account'}).getAttribute('href'),'https://clinicaltrialsalliance.org.au/resource/teletrial-insights-socrates-trial/');
    for(const width of [320,390,768,1280]){
      await p.setViewportSize({width,height:800});
      assert.ok(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    assert.deepEqual(p.errors,[]);
    await p.getByRole('link',{name:'More teletrial examples'}).press('Enter');
    await p.locator('#teletrial-network').waitFor();
    assert.equal(await p.locator('.teletrial-study').count(),6);
    const link=p.getByRole('link',{name:'SOCRATES HCC: Royal Darwin Hospital and Flinders Medical Centre'});
    assert.ok(await link.isVisible());
    assert.equal(await link.getAttribute('href'),'https://trialwise.com.au/liver-cancer-clinical-trials/#socrates-teletrial');
    await p.selectOption('#teletrial-state','WA');
    assert.ok(await link.isVisible());
    assert.equal(await p.locator('.teletrial-study:visible').count(),0);
    assert.deepEqual(p.errors,[]);
  } finally {await b.close()}
});

test('Exact-id historical evidence is reachable from collapsed public study cards without changing listed sites',async()=>{
  const b=await launch();
  try {
    for (const entry of ['', 'find-trials/']) {
      const p=await openPage(b,{entry,hash:'',signedIn:false,viewport:{width:320,height:800}});
      await p.selectOption(entry?'#cancer':'#pick',{label:'Liver cancer'});
      await p.selectOption(entry?'#state':'#region','');
      await p.locator('#recruiting').uncheck();
      if (!entry) await p.click('#quick-find button');
      const cards=p.locator(entry?'#results article':'#browse-list article');
      const link=p.getByRole('link',{name:'Historical teletrial account for this study (July 2025)'});
      await link.waitFor({state:'visible'});
      assert.equal(await cards.count(),2);
      assert.equal(await link.count(),1);
      const card=cards.filter({has:link});
      assert.equal(await card.locator('.teletrial-badge').innerText(),'Teletrial access not verified');
      assert.match(await card.locator('.teletrial-evidence').innerText(),/Current local arrangements unconfirmed/);
      assert.ok(await card.locator('.study-body').isHidden());
      assert.doesNotMatch(await card.innerText(),/Royal Darwin Hospital|Flinders Medical Centre/);
      assert.equal(await link.getAttribute('href'),BASE+'liver-cancer-clinical-trials/#socrates-teletrial');
      for(const width of [320,390,768,1280]){
        await p.setViewportSize({width,height:800});
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        assert.ok((await link.boundingBox()).height>=24);
      }
      assert.deepEqual(p.reg.external,[]);
      assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[]);
      assert.deepEqual(p.errors,[]);
      await link.press('Enter');
      await p.waitForURL(BASE+'liver-cancer-clinical-trials/#socrates-teletrial');
      await p.locator('#socrates-teletrial').waitFor({state:'visible'});
      assert.match(await p.locator('#socrates-teletrial').innerText(),/not confirmation of a current satellite opening/);
      await p.context().close();
    }
  } finally {await b.close()}
});

test('Hospital evidence links preserve the registry source, appointment list and historical caveat',async()=>{
  const b=await launch();
  try {
    const p=await openPage(b,{entry:'cancer-trial-hospitals/',hash:'',signedIn:false,viewport:{width:320,height:800}});
    const id='ACTRN12621001444875';
    const target=BASE+'liver-cancer-clinical-trials/#socrates-teletrial';
    const canonical='https://trialwise.com.au/liver-cancer-clinical-trials/#socrates-teletrial';
    const source='https://anzctr.org.au/Trial/Registration/TrialReview.aspx?id=381818';
    await p.fill('#find',id);
    const cards=p.locator('article:visible');
    assert.equal(await cards.count(),4);
    const ids=await cards.evaluateAll(rows=>rows.map(row=>row.id));
    assert.deepEqual(ids.map(i=>i.split('-')[0]),['nsw','qld','wa','sa']);
    for(const card of await cards.all()){
      assert.equal(await card.locator('small a').getAttribute('href'),source);
      assert.match(await card.locator('.teletrial-evidence').innerText(),/Current local arrangements unconfirmed/);
      assert.equal(await card.locator('.teletrial-evidence a').getAttribute('data-canonical'),canonical);
      assert.doesNotMatch(await card.innerText(),/Royal Darwin Hospital|Flinders Medical Centre/);
    }
    await cards.first().locator('input').press('Space');
    assert.equal(await p.locator('#appointment-count').textContent(),'1');
    await p.fill('#find','Royal Darwin Hospital');
    assert.equal(await cards.count(),0);
    assert.equal(await p.locator('#appointment-count').textContent(),'1');
    await p.locator('#appointment-list summary').press('Enter');
    const item=p.locator('#appointment-rows li');
    const link=item.locator('.teletrial-evidence a');
    assert.equal(await link.getAttribute('data-canonical'),canonical);
    assert.equal(await item.locator('small a').getAttribute('href'),source);
    assert.match(await item.innerText(),/Current local arrangements unconfirmed/);
    for(const width of [320,390,768,1280]){
      await p.setViewportSize({width,height:800});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.ok((await link.boundingBox()).height>=24);
    }
    await p.locator('#print-appointment').press('Enter');
    await p.emulateMedia({media:'print'});
    assert.ok(await link.isVisible());
    assert.match(await link.evaluate(a=>getComputedStyle(a,'::after').content),/https:\/\/trialwise\.com\.au\/liver-cancer-clinical-trials\/#socrates-teletrial/);
    await p.emulateMedia({media:'screen'});
    await p.evaluate(()=>dispatchEvent(new Event('afterprint')));
    assert.deepEqual(p.reg.external,[]);
    assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[]);
    assert.deepEqual(p.errors,[]);
    await link.press('Enter');
    await p.waitForURL(target);
    await p.locator('#socrates-teletrial').waitFor({state:'visible'});

    // Fresh direct evidence route remains a native HTML link if scripts fail.
    await p.route('**/*.js',route=>route.abort());
    await p.goto(BASE+'cancer-trial-hospitals/#nsw-actrn12621001444875');
    const staticLink=p.locator('#nsw-actrn12621001444875 .teletrial-evidence a');
    await staticLink.waitFor({state:'visible'});
    await staticLink.press('Enter');
    await p.waitForURL(target);
    await p.locator('#socrates-teletrial').waitFor({state:'visible'});
    assert.match(await p.locator('#socrates-teletrial').innerText(),/30 July 2025/);
  } finally {await b.close()}
});
