import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage,BASE} from './harness.mjs'
test('Partner previews and embeds use only public studies and temporary saves',async()=>{
 const browser=await launch()
 try{
 const p=await openPage(browser,{entry:'partners/',hash:'',signedIn:false,viewport:{width:320,height:800}})
 for(const slug of ['sobrave','mbcaction']){
  await p.goto(BASE+'partners/')
  await p.locator('.'+slug+' summary').click()
  const frame=p.frameLocator('.'+slug+' iframe')
  await frame.locator('article').first().waitFor()
  await frame.locator('.actions button').first().press('Enter')
  assert.equal(await frame.locator('.brief-panel:visible h4').count(),2)
  assert.ok(await frame.locator('#records').isHidden())
  assert.equal(await frame.locator('article').count(),slug==='sobrave'?2:1)
  await p.goto(BASE+'partners/'+slug+'/')
  await p.locator('article').first().waitFor()
  assert.ok(await p.evaluate(()=>document.querySelector('header img').naturalWidth>0))
  await p.selectOption('#focus','advanced')
  await p.selectOption('#state','NSW')
  assert.equal(await p.innerText('#count'),'0 studies')
  await p.selectOption('#state','VIC')
  await p.click('.actions button')
  assert.match(await p.innerText('article'),/NCT07413939/)
  await p.click('.actions button+button')
  await p.click('#saved')
  assert.equal(await p.innerText('#count'),'1 saved study')
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.evaluate(()=>dispatchEvent(new Event('beforeprint')))
  assert.match(await p.locator('#paper').textContent(),/BREnnA/)
  await p.reload()
  await p.locator('article').first().waitFor()
  assert.equal(await p.innerText('#saved'),'Saved (0)')
 }
 assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Study records remain usable when preview scripts or the study index fail',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/',hash:'',signedIn:false,viewport:{width:320,height:760}})
  const rows=await p.evaluate(async()=> (await (await fetch('../study-index.json')).json()).studies)
  const ros=rows.find(row=>row.id==='NCT05866458'&&row.slug==='breast-cancer')
  const brenna=rows.find(row=>row.id==='NCT07413939'&&row.slug==='breast-cancer')
  assert.ok(ros&&brenna)
  for(const block of ['**/partners/finder.js','**/study-index.json']){
   await p.context().route(block,r=>r.abort())
   for(const root of ['partners','embed'])for(const slug of ['sobrave','mbcaction']){
    await p.goto(BASE+root+'/'+slug+'/')
    if(block.endsWith('.json'))await p.waitForSelector('#records-heading:text("Search unavailable")')
    assert.equal(await p.locator('form:visible,button:visible,.bar:visible').count(),0)
    assert.equal(await p.locator('#records li a:visible').count(),2)
    const records=p.locator('#records li a')
    assert.equal(await records.filter({hasText:ros.id}).getAttribute('href'),ros.sourceURL)
    assert.equal(await records.filter({hasText:brenna.id}).getAttribute('href'),
     'https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=25020&isClinicalTrial=True')
    const first=p.locator('#records li a').first()
    assert.ok((await first.innerText()).includes(slug==='sobrave'?'ROSALIE':'BREnnA'))
    const guide=p.locator('#records p a')
    assert.equal(await guide.getAttribute('href'),'../../breast-cancer-clinical-trials/#studies')
    await guide.focus()
    await p.keyboard.press('Tab')
    assert.ok(await first.evaluate(a=>a===document.activeElement))
    await p.press('.questions summary','Enter')
    assert.equal(await p.locator('.questions li:visible').count(),3)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await p.emulateMedia({media:'print'})
    assert.ok(await first.isVisible())
    await p.emulateMedia({media:'screen'})
    assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
   }
   await p.context().unroute(block)
  }
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
