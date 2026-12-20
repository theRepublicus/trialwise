import test from 'node:test';
import assert from 'node:assert/strict';
import {launch,openPage,BASE} from './harness.mjs';

for (const entry of ['', 'find-trials/']) {
  test('Temporary study comparison and one-step search recovery on /' + entry, async () => {
    const browser = await launch();
    try {
      const p = await openPage(browser, {entry, hash:'', signedIn:false, reducedMotion:'reduce', viewport:{width:320,height:810}});
      const type = entry ? '#cancer' : '#pick';
      const state = entry ? '#state' : '#region';
      await p.selectOption(type, {label:'Brain cancer'});
      await p.selectOption(state, 'NT');
      if (!entry) await p.click('#quick-find button');
      await p.check('#recruiting');
      const wider = p.getByRole('button',{name:/^(Check all states|Search all of Australia) \(2\)$/});
      await wider.press('Enter');
      assert.equal(await p.inputValue(state),'');
      assert.ok(await p.isChecked('#recruiting'));
      await p.selectOption(state,'NSW');
      const picks = p.locator('.tw-pick');
      assert.equal(await picks.count(),2);
      // Changing viewport and scrolling can load the homepage illustration.
      // Finish that static request before measuring every shortlist interaction.
      if (!entry) await p.locator('img[src="./consult.webp"]').evaluate(async image => {
        image.loading = 'eager';
        await image.decode();
      });
      const requests = [];
      p.on('request', r=>requests.push(r.url()));
      assert.equal(await p.locator('.tw-pick:visible').count(),0);
      await p.locator('.view-study').first().press('Enter');
      await picks.first().press('Enter');
      await p.locator('.view-study').last().press('Enter');
      await picks.last().press('Space');
      await p.locator('.tw-tray button').press('Enter');
      const modal = p.locator('.tw-review');
      await modal.waitFor();
      assert.match(await modal.innerText(), /Liverpool Hospital/);
      assert.match(await modal.innerText(), /Royal North Shore Hospital/);
      assert.doesNotMatch(await modal.innerText(), /Austin Hospital/);
      assert.equal(await modal.locator('a[rel=noreferrer]').count(),2);
      for (const width of [320,390,1440]) {
        await p.setViewportSize({width,height:810});
        assert.ok(await modal.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
        assert.ok(await modal.locator('h2').evaluate(h=>h.offsetHeight<90));
      }
      await modal.getByText('Print list').click();
      assert.equal(await p.evaluate(()=>window.__printed),1);
      await p.keyboard.press('Escape');
      await p.waitForFunction(()=>document.activeElement.matches('.tw-pick'));
      assert.equal(await p.inputValue(state),'NSW');
      await p.selectOption(type,{label:'Lung cancer'});
      assert.ok(await picks.first().isDisabled());
      await p.locator('.tw-tray button').click();
      await modal.getByText('Remove',{exact:true}).first().click();
      assert.equal(await modal.locator('a').count(),1);
      await modal.getByText('Remove',{exact:true}).click();
      assert.ok(await p.locator('.tw-tray').isHidden());
      assert.equal(p.url(),BASE+entry);
      assert.deepEqual(requests,[]);
      assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[]);
      assert.deepEqual(p.errors,[]);
      await p.locator('.view-study').first().click();
      await picks.first().click();
      await p.reload();
      await p.waitForSelector(entry?'#jump':'#quick-find');
      assert.ok(await p.locator('.tw-tray').isHidden());
    } finally {await browser.close()}
  });
}

test('Hospital search distinguishes names from titles and preserves direct links',async()=>{
  const browser = await launch();
  try {
    const p=await openPage(browser,{entry:'cancer-trial-hospitals/',hash:'',signedIn:false,viewport:{width:320,height:800}});
    assert.equal(await p.locator('#nsw article:visible').count(),3);
    await p.locator('#nsw .more-locations').press('Enter');
    assert.ok(await p.locator('#nsw article').nth(3).isVisible());
    await p.fill('#find','Austin Health');
    assert.equal(await p.locator('article:visible').count(),2);
    assert.equal(await p.innerText('#vic-actrn12623000762651 .match-field'),'Matched study title');
    assert.equal(await p.innerText('#vic-nct07070232 .match-field'),'Listed location · Austin Health');
    await p.fill('#find','Austin Alfred');
    assert.equal(await p.locator('article:visible').count(),0);
    await p.goto(BASE+'cancer-trial-hospitals/#vic-nct07070232');
    assert.ok(await p.locator('article:target').isVisible());
  } finally {await browser.close()}
});

test('Report panels respect keyboard navigation, direct links and printing', async()=>{
  const browser=await launch();
  try {
    const path='australian-clinical-trials-report/';
    const p=await openPage(browser,{entry:path,hash:'#postcode',signedIn:false,viewport:{width:320,height:800}});
    await p.locator('#pc').waitFor();
    assert.equal(await p.locator('.report-panel[open]').count(),1);
    await p.goto(BASE+path+'#pipeline');
    await p.locator('#focus').waitFor();
    await p.locator('#pipeline .report-panel > summary').press('Enter');
    assert.ok(await p.locator('#focus').isHidden());
    await p.evaluate(()=>dispatchEvent(new Event('beforeprint')));
    assert.equal(await p.locator('.report-panel[open]').count(),4);
    await p.evaluate(()=>dispatchEvent(new Event('afterprint')));
    assert.equal(await p.locator('.report-panel[open]').count(),1);
    assert.deepEqual(p.errors,[]);
  } finally {await browser.close()}
});
