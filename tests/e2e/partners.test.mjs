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
  const route='../../breast-cancer-clinical-trials/#more-hospitals'
  const help=p.getByRole('link',{name:/Check other hospitals/})
  assert.equal(await help.getAttribute('href'),route)
  assert.equal(await help.getAttribute('rel'),'noopener noreferrer')
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.selectOption('#state','VIC')
  await p.click('.actions button')
  assert.equal(await help.getAttribute('href'),route)
  assert.match(await p.innerText('article'),/Selected hospitals · openings unconfirmed/)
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

test('Delayed search keeps the active source in view until the reader chooses filters',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/',hash:'',signedIn:false,viewport:{width:320,height:700}})
  for(const root of ['partners','embed'])for(const slug of ['sobrave','mbcaction']){
   let release
   const gate=new Promise(resolve=>{release=resolve})
   await p.route('**/study-index.json',async route=>{
    await gate
    await route.fallback()
   })
   await p.goto(BASE+root+'/'+slug+'/')
   const links=p.locator('#records a')
   const i=root==='partners'?0:1
   await links.first().focus()
   if(i)await p.keyboard.press('Tab')
   const active=links.nth(i)
   const before=await active.boundingBox()
   const href=await active.getAttribute('href')
   release()
   await p.waitForSelector('body.finder-ready')
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
   assert.ok(await active.evaluate(link=>link===document.activeElement))
   assert.equal(await active.getAttribute('href'),href)
   assert.match(await p.innerText('#records'),/Study filters are ready/)
   assert.equal(await p.innerText('#records button'),'Go to study filters')
   assert.ok(Math.abs((await active.boundingBox()).y-before.y)<2)
   for(let j=i;j<3;j++)await p.keyboard.press('Tab')
   assert.ok(await p.locator('#records button').evaluate(btn=>btn===document.activeElement))
   await p.keyboard.press('Enter')
   assert.ok(await p.isHidden('#records'))
   assert.equal(await p.evaluate(()=>document.activeElement.id),'state')
   await p.keyboard.press('Tab')
   assert.equal(await p.evaluate(()=>document.activeElement.id),'focus')
   assert.equal(await p.locator('#list article').count(),slug==='sobrave'?2:1)
   assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
   await p.unroute('**/study-index.json')
  }
  assert.deepEqual(p.errors,[])
  assert.deepEqual(p.reg.external,[])
 }finally{await browser.close()}
})

test('Removing saved studies keeps the other study open and returns to the filtered search',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/',hash:'',signedIn:false,viewport:{width:320,height:700}})
  for(const slug of ['sobrave','mbcaction']){
   await p.locator('.'+slug+' summary').click()
   const frame=p.frameLocator('.'+slug+' iframe')
   const saved=frame.locator('#saved'),cards=frame.locator('#list article')
   const focus=frame.locator('#focus'),state=frame.locator('#state')
   await focus.selectOption('')
   for(const button of await cards.locator('.actions button+button').all())await button.press('Enter')
   await focus.selectOption('advanced')
   await state.selectOption('VIC')
   await saved.press('Enter')
   assert.equal(await cards.count(),2)
   const keep=cards.filter({hasText:'ROSALIE'})
   await keep.locator('button').first().press('Enter')
   await frame.getByRole('button',{name:/Remove from saved: Comparing medicines for advanced breast cancer/}).press('Enter')
   assert.equal(await frame.locator('#count').innerText(),'1 saved study')
   assert.ok(await keep.locator('h3:focus').count())
   assert.ok(await keep.locator('.brief-panel').first().isVisible())
   await p.keyboard.press('Tab')
   await p.keyboard.press('Tab')
   await p.keyboard.press('Enter')
   assert.equal(await frame.locator('#count').innerText(),'0 saved studies')
   assert.ok(await frame.locator('#print-saved').isHidden())
   assert.equal(await frame.locator('#saved:focus').innerText(),'Back to search')
   assert.equal(await cards.locator('button').count(),0)
   await p.keyboard.press('Enter')
   assert.equal(await state.inputValue(),'VIC')
   assert.equal(await focus.inputValue(),'advanced')
   assert.equal(await cards.count(),1)
   assert.match(await cards.locator('h3:focus').innerText(),/Comparing medicines for advanced breast cancer/)
   await p.keyboard.press('Tab')
   assert.equal(await cards.locator('button:focus').innerText(),'View study')
   assert.equal(await saved.innerText(),'Saved (0)')
  }
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
