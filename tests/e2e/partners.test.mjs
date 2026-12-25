import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {launch,openPage,BASE,SITE_DIR} from './harness.mjs'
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
    assert.match(await p.locator('#records li').filter({hasText:ros.id}).innerText(),/Participate in the ROSALIE clinical trial/)
    assert.match(await p.locator('#records li').filter({hasText:brenna.id}).innerText(),/Recruitment hospital/)
    const comparison=p.getByRole('link',{name:/Compare hospital lists for both studies/})
    await p.keyboard.press('Tab')
    await p.keyboard.press('Tab')
    assert.ok(await comparison.evaluate(a=>a===document.activeElement && a.offsetHeight>=44))
    assert.equal(await comparison.getAttribute('href'),'https://trialwise.com.au/breast-cancer-clinical-trials/#more-hospitals')
    assert.equal(await comparison.getAttribute('target'),'_blank')
    assert.equal(await comparison.getAttribute('rel'),'noopener noreferrer')
    const questions=p.locator('.questions')
    for(const open of [false,true]){
     if(open)await questions.locator('summary').press('Enter')
     assert.equal(await questions.locator('li:visible').count(),open?3:0)
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     await p.emulateMedia({media:'print'})
     assert.equal(await questions.locator('li:visible').count(),3)
     assert.equal(await questions.evaluate(el=>el.open),open)
     assert.ok(await first.isVisible())
     assert.ok(await comparison.isVisible())
     assert.match(await comparison.evaluate(a=>getComputedStyle(a,'::after').content),/#more-hospitals/)
     await p.emulateMedia({media:'screen'})
     assert.equal(await questions.locator('li:visible').count(),open?3:0)
    }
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
   // Cover the guide, each source and the comparison across the four previews.
   const i=(root==='partners'?0:2)+(slug==='sobrave'?0:1)
   assert.equal(await links.count(),4)
   await links.first().focus()
   for(let j=0;j<i;j++)await p.keyboard.press('Tab')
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
   for(let j=i;j<4;j++)await p.keyboard.press('Tab')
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

test('Appointment sheets give a guide route with or without saved studies',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/sobrave/',hash:'',signedIn:false,viewport:{width:320,height:780}})
  const guide='https://trialwise.com.au/breast-cancer-clinical-trials/#'
  const paper=p.locator('#paper')
  for(const slug of ['sobrave','mbcaction']){
   await p.goto(BASE+'partners/'+slug+'/')
   await p.waitForSelector('#list article')
   const requests=[]
   const record=r=>requests.push(r.url())
   p.on('request',record)
   await p.evaluate(()=>window.print=()=>dispatchEvent(new Event('beforeprint')))
   await p.press('.questions summary','Enter')
   await p.press('#print','Enter')
   await p.emulateMedia({media:'print'})
   const link=paper.locator('a')
   assert.equal(await link.getAttribute('href'),guide+'studies')
   assert.equal(await link.getAttribute('rel'),'noopener noreferrer')
   assert.ok((await link.evaluate(a=>getComputedStyle(a,'::after').content)).includes(guide+'studies'))
   assert.deepEqual(await paper.locator('.contact-line').allTextContents(),['Study ID','Hospital','Who to call','Next step'])
   assert.match(await paper.innerText(),/study group/)
   assert.doesNotMatch(await paper.innerText(),/NCT\d|BREnnA|ROSALIE/)
   assert.equal(await paper.locator('input,textarea,form').count(),0)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await p.evaluate(()=>dispatchEvent(new Event('afterprint')))
   await p.emulateMedia({media:'screen'})
   assert.equal(await paper.innerHTML(),'')
   await p.selectOption('#focus','advanced')
   await p.press('.actions button+button','Enter')
   await p.press('#saved','Enter')
   await p.press('#print-saved','Enter')
   await p.emulateMedia({media:'print'})
   assert.equal(await paper.locator('article').count(),1)
   assert.equal(await paper.locator('.contact-line').count(),1)
   assert.equal(await paper.locator('article a').last().getAttribute('href'),guide+'nct07413939')
   assert.doesNotMatch(await paper.innerText(),/ROSALIE/)
   await p.evaluate(()=>dispatchEvent(new Event('afterprint')))
   await p.emulateMedia({media:'screen'})
   assert.equal(await paper.innerHTML(),'')
   p.off('request',record)
   assert.deepEqual(requests,[])
   assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  }
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Single study print explains the dated hospital lists without disclosing other saves or filters',async()=>{
 const csv=await readFile(SITE_DIR+'/breast-cancer-clinical-trials/hospital-list-comparison.csv','utf8')
 const rows=csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(','))
 const comparison='https://trialwise.com.au/breast-cancer-clinical-trials/#hospitals-'
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/sobrave/',hash:'',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#list article')
  await p.evaluate(()=>window.print=()=>dispatchEvent(new Event('beforeprint')))
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  for(const [focus,id,source] of [['early','NCT05866458','Breast Cancer Trials'],['advanced','NCT07413939','ANZCTR']]){
   await p.selectOption('#focus',focus)
   await p.press('.actions button+button','Enter')
   await p.selectOption('#state','ACT')
   await p.press('#saved','Enter')
   await p.press('#print-saved','Enter')
   await p.emulateMedia({media:'print'})
   const paper=p.locator('#paper')
   const text=await paper.innerText()
   const data=rows.filter(r=>r[1]===id)
   assert.ok(data.length && data.every(r=>r[0]==='2026-12-21'))
   const counts=data.map(r=>r[2]+' '+r[4]).join(', ')
   const total=i=>data.reduce((sum,r)=>sum+Number(r[i]),0)
   assert.ok(text.includes('On 21 Dec 2026, '+source+' listed '+total(4)+' Australian sites ('+counts+'). Trialwise showed '+total(3)))
   assert.equal(await paper.locator('a').first().getAttribute('href'),data[0][6])
   const anchor=focus==='early'?'rosalie':'brenna'
   const link=paper.locator('a[href$="#hospitals-'+anchor+'"]')
   assert.equal(await link.getAttribute('href'),comparison+anchor)
   assert.ok((await link.evaluate(a=>getComputedStyle(a,'::after').content)).includes(comparison+anchor))
   assert.match(text,/study ID.*closest to me.*referral/)
   assert.doesNotMatch(text,/\bACT\b/)
   assert.deepEqual(text.match(/NCT\d+/g),[id])
   await p.evaluate(()=>dispatchEvent(new Event('afterprint')))
   await p.emulateMedia({media:'screen'})
   assert.equal(await paper.innerHTML(),'')
   await p.press('.actions button+button','Enter')
   await p.press('#saved','Enter')
   await p.selectOption('#state','')
  }
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Two saved studies each keep a dated state comparison on one printable page',async()=>{
 const csv=await readFile(SITE_DIR+'/breast-cancer-clinical-trials/hospital-list-comparison.csv','utf8')
 const rows=csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(','))
 const guide='https://trialwise.com.au/breast-cancer-clinical-trials/#'
 const browser=await launch()
 try{
  for(const entry of ['partners/sobrave/','partners/mbcaction/','embed/sobrave/','embed/mbcaction/']){
   const p=await openPage(browser,{entry,hash:'',signedIn:false,viewport:{width:320,height:780}})
   await p.waitForSelector('#list article')
   await p.selectOption('#focus','')
   const requests=[]
   p.on('request',r=>requests.push(r.url()))
   await p.evaluate(()=>window.print=()=>dispatchEvent(new Event('beforeprint')))
   for(const card of await p.locator('#list article').all())await card.locator('.actions button+button').press('Enter')
   // Filters do not leak into the appointment sheet or hide saved studies.
   await p.selectOption('#state','ACT')
   await p.press('#saved','Enter')
   const paper=p.locator('#paper')
   for(const width of [320,390,768,1280]){
    await p.setViewportSize({width,height:780})
    await p.press('#print-saved','Enter')
    await p.emulateMedia({media:'print'})
    assert.equal(await paper.locator('article').count(),2)
    for(const [id,source] of [['NCT05866458','Breast Cancer Trials'],['NCT07413939','ANZCTR']]){
     const item=paper.locator('article').filter({hasText:id})
     const data=rows.filter(r=>r[1]===id)
     const counts=data.map(r=>r[2]+' '+r[4]).join(', ')
     const total=i=>data.reduce((sum,r)=>sum+Number(r[i]),0)
     assert.ok((await item.innerText()).includes('On 21 Dec 2026, '+source+' listed '+total(4)+' Australian sites ('+counts+'). Trialwise showed '+total(3)))
     assert.equal(await item.locator('a').first().getAttribute('href'),data[0][6])
     assert.equal(await item.locator('a').last().getAttribute('href'),guide+id.toLowerCase())
     const anchor=id==='NCT05866458'?'hospitals-rosalie':'hospitals-brenna'
     const compare=item.locator('a[href$="#'+anchor+'"]')
     assert.equal(await compare.getAttribute('href'),guide+anchor)
     assert.ok((await compare.evaluate(a=>getComputedStyle(a,'::after').content)).includes(guide+anchor))
     assert.match(await item.innerText(),/Hospital openings and eligibility unconfirmed/)
    }
    assert.match(await paper.innerText(),/For each study ID.*referral/)
    assert.doesNotMatch(await paper.innerText(),/\bACT\b/)
    assert.equal(await paper.locator('.contact-line').count(),2)
    assert.equal(await paper.locator('input,textarea,form').count(),0)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await p.evaluate(()=>dispatchEvent(new Event('afterprint')))
    await p.emulateMedia({media:'screen'})
    assert.equal(await paper.innerHTML(),'')
    assert.equal(await p.inputValue('#state'),'ACT')
   }
   await p.emulateMedia({media:null})
   for(const format of ['A4','Letter']){
    await p.locator('#print-saved').focus()
    const pdf=await p.pdf({format})
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1)
    assert.equal(await paper.innerHTML(),'')
    assert.ok(await p.locator('#print-saved').evaluate(button=>button===document.activeElement))
   }
   assert.deepEqual(requests,[])
   assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
   assert.deepEqual(p.reg.external,[])
   assert.deepEqual(p.errors,[])
   await p.context().close()
  }
 }finally{await browser.close()}
})


test('Printed hospital links take a scripts-off visitor to the correct dated source comparison',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/sobrave/',hash:'',signedIn:false,viewport:{width:320,height:780}})
  await p.waitForSelector('#list article')
  await p.evaluate(()=>window.print=()=>dispatchEvent(new Event('beforeprint')))
  for(const card of await p.locator('#list article').all())await card.locator('.actions button+button').press('Enter')
  await p.press('#saved','Enter')
  await p.press('#print-saved','Enter')
  await p.emulateMedia({media:'print'})
  const urls=await p.locator('#paper article a[href*="#hospitals-"]').evaluateAll(links=>links.map(a=>a.href))
  assert.equal(urls.length,2)
  const guide=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:780},reducedMotion:'reduce'})
  const root='https://trialwise.com.au/'
  await guide.route('**/*',route=>{
   const url=new URL(route.request().url())
   if(url.origin!==new URL(root).origin)return route.abort()
   const file=url.pathname.slice(1)+(url.pathname.endsWith('/')?'index.html':'')
   if(!file.endsWith('index.html')&&!file.endsWith('.css'))return route.abort()
   return route.fulfill({path:SITE_DIR+'/'+file,contentType:file.endsWith('.css')?'text/css':'text/html'})
  })
  for(const [index,id,name,source,marker] of [
   [0,'NCT05866458','ROSALIE','https://www.breastcancertrials.org.au/trials/rosalie/','Participate in the ROSALIE clinical trial'],
   [1,'NCT07413939','BREnnA','https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=25020&isClinicalTrial=True','Recruitment hospital']
  ]){
   const url=urls.find(u=>u.endsWith('#hospitals-'+name.toLowerCase()))
   assert.ok(url)
   await guide.goto(url)
   const section=guide.locator('section:target')
   assert.ok(await section.isVisible())
   assert.match(await section.getByRole('heading').innerText(),new RegExp(name))
   assert.ok((await section.innerText()).includes(id))
   assert.ok((await section.innerText()).includes(marker))
   assert.match(await section.innerText(),/21 December 2026.*Current hospital openings unconfirmed/s)
   assert.match(await section.innerText(),/Source listings by state: NSW/)
   assert.equal(await section.locator('a').getAttribute('href'),source)
   assert.equal(await section.locator('a').count(),1)
   assert.ok(await section.evaluate(s=>s.scrollWidth<=s.clientWidth+1))
   assert.doesNotMatch(await section.innerText(),new RegExp(index===0?'NCT07413939':'NCT05866458'))
   for(const width of [390,768,1280]){
    await guide.setViewportSize({width,height:780})
    assert.ok(await section.evaluate(s=>s.scrollWidth<=s.clientWidth+1))
   }
   await guide.setViewportSize({width:320,height:780})
  }
  // The established unspecific route still offers both paths.
  await guide.goto(root+'breast-cancer-clinical-trials/#more-hospitals')
  for(const name of ['rosalie','brenna']){
   await guide.locator('#more-hospitals a[href="#hospitals-'+name+'"]').press('Enter')
   assert.equal(new URL(guide.url()).hash,'#hospitals-'+name)
   assert.equal(await guide.locator('section:target').count(),1)
  }
  await guide.close()
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
