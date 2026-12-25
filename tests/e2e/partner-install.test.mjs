import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage,BASE,SITE_DIR} from './harness.mjs'

const host='https://review.invalid/'
const root='https://trialwise.com.au/'
const guide='breast-cancer-clinical-trials/#studies'
test('Copied snippets keep the guide accessible on a separate host, including when frames are blocked',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/',hash:'#review',signedIn:false,viewport:{width:320,height:760}})
  const snippets={}
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.copied=s}}}))
  for(const slug of ['sobrave','mbcaction']){
   await p.press('.'+slug+' .copy','Enter')
   const value=await p.evaluate(()=>window.copied)
   assert.equal(value,await p.inputValue('.'+slug+' textarea'))
   assert.ok(value.includes('src="'+root+'embed/'+slug+'/"'))
   assert.ok(value.includes('href="'+root+guide+'"'))
   snippets[slug]=value.replaceAll(root,BASE)
  }
  await p.press('#review label:first-of-type input','Space')
  assert.equal(await p.locator('#review :checked').count(),1)
  await p.press('#print-review','Enter')
  assert.equal(await p.evaluate(()=>window.__printed),1)
  await p.emulateMedia({media:'print'})
  assert.ok(await p.isVisible('#review'))
  assert.ok(await p.locator('article').first().isHidden())
  await p.emulateMedia({media:'screen'})
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await p.reload()
  assert.equal(await p.locator('#review :checked').count(),0)
  const records=await p.evaluate(async()=> (await (await fetch('../study-index.json')).json()).studies)
  for(const s of records.filter(s=>['NCT05866458','NCT07413939'].includes(s.id))){
   assert.equal(await p.locator('#review nav a').filter({hasText:s.id}).getAttribute('href'),s.sourceURL)
  }
  await p.context().route(host+'**',route=>{
   const [slug,mode]=new URL(route.request().url()).pathname.slice(1).split('/')
   return route.fulfill({contentType:'text/html',headers:mode==='blocked'?{'Content-Security-Policy':"frame-src 'none'"}:{},
    body:'<!doctype html><html lang="en"><body style="margin:0">'+snippets[slug]+'<button id="after">After finder</button></body></html>'})
  })
  for(const slug of Object.keys(snippets)){
   await p.goto(host+slug+'/open')
   const frame=p.frameLocator('iframe')
   await frame.locator('article h3').first().waitFor()
   assert.ok(await p.getAttribute('iframe','title'))
   assert.equal(await p.getAttribute('iframe','referrerpolicy'),'no-referrer')
   assert.equal(await frame.locator('body').evaluate(()=>document.referrer),'')
   assert.equal(await frame.locator('#focus').inputValue(),slug==='sobrave'?'':'advanced')
   assert.ok(await frame.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await p.focus('a')
   await p.keyboard.press('Tab')
   assert.ok(await frame.locator('header a').first().evaluate(a=>a===document.activeElement))
   await p.keyboard.press('Shift+Tab')
   assert.equal(await p.evaluate(()=>document.activeElement.tagName),'A')
   await frame.locator('footer a').last().focus()
   await p.keyboard.press('Tab')
   assert.equal(await p.evaluate(()=>document.activeElement.id),'after')
   const calls=[]
   const record=req=>calls.push(req.url())
   p.on('request',record)
   await frame.locator('#focus').selectOption('')
   for(const s of records.filter(s=>['NCT05866458','NCT07413939'].includes(s.id))){
    const card=frame.locator('article').filter({hasText:s.name})
    await card.locator('.actions button').first().press('Enter')
    const links=card.locator('a')
    assert.equal(await links.first().getAttribute('href'),s.sourceURL)
    assert.equal(await links.last().getAttribute('href'),s.citationURL)
    assert.match(await links.first().innerText(),new RegExp(s.id))
   }
   await frame.locator('#state').selectOption('VIC')
   await frame.locator('.actions button+button').first().press('Enter')
   assert.equal(await frame.locator('#saved').innerText(),'Saved (1)')
   assert.deepEqual(await frame.locator('body').evaluate(()=>window.__storageWrites),[])
   assert.deepEqual(calls,[])
   p.off('request',record)
   await p.reload()
   await frame.locator('article h3').first().waitFor()
   assert.equal(await frame.locator('#saved').innerText(),'Saved (0)')
   await p.goto(host+slug+'/blocked')
   await p.emulateMedia({media:'print'})
   assert.ok(await p.isHidden('iframe'))
   assert.ok(await p.isVisible('a.trialwise-guide'))
   assert.ok(await p.locator('a.trialwise-guide').evaluate(a=>getComputedStyle(a,'::after').content.includes(a.href)))
   await p.emulateMedia({media:'screen'})
   assert.ok(await p.isVisible('a'))
   await p.press('a','Enter')
   await p.waitForURL(BASE+guide)
   // The URL can update before the destination DOM is ready. Wait for the actual guide.
   await p.locator('#studies').waitFor({state:'visible'})
   assert.ok(await p.isVisible('#studies'))
  }
  assert.deepEqual(p.errors,[])
  assert.deepEqual(p.reg.external,[])
 }finally{await browser.close()}
})

test('Narrow frames keep sources reachable and print only explicitly saved studies from the finder',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/',hash:'',signedIn:false,viewport:{width:320,height:740}})
  const snippets={}
  for(const slug of ['sobrave','mbcaction']){
   snippets[slug]=(await p.inputValue('.'+slug+' textarea')).replaceAll(root,BASE)
  }
  await p.context().route(host+'**',route=>{
   const slug=new URL(route.request().url()).pathname.split('/')[1]
   return route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0">'+snippets[slug]+'</body>'})
  })
  for(const slug of Object.keys(snippets)){
   await p.goto(host+slug+'/saved')
   const frame=p.frameLocator('iframe')
   const saved=frame.locator('#saved'),print=frame.locator('#print-saved'),paper=frame.locator('#paper')
   await saved.waitFor()
   const calls=[]
   const record=req=>calls.push(req.url())
   p.on('request',record)
   await frame.locator('#focus').selectOption('')
   const cards=frame.locator('#list article')
   const registry='https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=25020&isClinicalTrial=True'
   const brenna=cards.filter({hasText:'BREnnA'})
   await brenna.locator('button').first().press('Enter')
   assert.equal(await brenna.getByRole('link',{name:/ANZCTR record/}).getAttribute('href'),registry)
   const ros=cards.filter({hasText:'ROSALIE'})
   const titles=await cards.locator('h3').allTextContents()
   await ros.locator('.actions button+button').press('Enter')
   await brenna.locator('.actions button+button').press('Enter')
   assert.ok(await print.isHidden())
   await frame.locator('#state').selectOption('VIC')
   await saved.press('Enter')
   await p.keyboard.press('Tab')
   assert.ok(await print.evaluate(button=>button===document.activeElement))
   // Print the actual host page with the copied stylesheet and a focused frame.
   const pdf=await p.pdf({format:'A4'})
   assert.equal(pdf.subarray(0,4).toString(),'%PDF')
   assert.equal(await p.evaluate(()=>document.activeElement.tagName),'IFRAME')
   assert.ok(await print.evaluate(button=>button===document.activeElement))
   assert.equal(await frame.locator('#state').inputValue(),'VIC')
   assert.equal(await cards.count(),2)
   assert.equal(await paper.innerHTML(),'')
   // Emulation affects every frame. Keep the parent in screen layout while
   // simulating a print request initiated inside the finder alone.
   await p.locator('style[media="print"]').evaluate(style=>style.disabled=true)
   await paper.evaluate(()=>{
    window.print=()=>window.dispatchEvent(new Event('beforeprint'))
    window.dispatchEvent(new Event('beforeprint'))
   })
   assert.equal(await paper.innerHTML(),'')
   await p.keyboard.press('Enter')
   await p.emulateMedia({media:'print'})
   assert.ok(await paper.isVisible())
   assert.equal(await paper.locator(':scope > ul li').count(),3)
   assert.deepEqual(await paper.locator('h3').allTextContents(),titles)
   assert.equal(await paper.locator('.contact-line').count(),2)
   assert.match(await paper.innerText(),/Study records may list other sites/)
   assert.match(await paper.innerText(),/Participate in the ROSALIE clinical trial/)
   assert.match(await paper.innerText(),/Recruitment hospital/)
   assert.equal(await paper.locator('article a[href$="#hospitals-rosalie"]').count(),1)
   assert.equal(await paper.locator('article a[href$="#hospitals-brenna"]').count(),1)
   assert.match(await paper.locator('article').filter({hasText:'NCT05866458'}).innerText(),/On 21 Dec 2026, Breast Cancer Trials listed 16 Australian sites/)
   assert.match(await paper.locator('article').filter({hasText:'NCT07413939'}).innerText(),/On 21 Dec 2026, ANZCTR listed 7 Australian sites/)
   assert.match(await paper.innerText(),/For each study ID.*referral/)
   assert.deepEqual(await paper.locator('article li').allTextContents(),[
    'Liverpool Hospital (NSW)','Westmead Hospital (NSW)','St Vincent’s Hospital Melbourne (VIC)',
    'Princess Alexandra Hospital (QLD)','Royal Perth Hospital (WA)','Peter MacCallum Cancer Centre (VIC)'
   ])
   assert.ok(await paper.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await paper.evaluate(()=>dispatchEvent(new Event('afterprint')))
   await p.emulateMedia({media:'screen'})
   assert.equal(await paper.innerHTML(),'')
   await ros.locator('.actions button+button').press('Enter')
   await print.press('Enter')
   await p.emulateMedia({media:'print'})
   assert.equal(await paper.locator(':scope > ul li').count(),3)
   assert.deepEqual(await paper.locator('article li').allTextContents(),['Peter MacCallum Cancer Centre (VIC)'])
   assert.equal(await paper.locator('.contact-line').count(),1)
   assert.equal(await paper.locator('article').count(),1)
   assert.match(await paper.innerText(),/BREnnA · NCT07413939/)
   assert.doesNotMatch(await paper.innerText(),/ROSALIE/)
   assert.equal(await paper.locator('a').first().getAttribute('href'),registry)
   assert.ok(await paper.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await paper.evaluate(()=>dispatchEvent(new Event('afterprint')))
   await p.emulateMedia({media:'screen'})
   assert.equal(await paper.innerHTML(),'')
   await brenna.locator('.actions button+button').press('Enter')
   assert.ok(await print.isHidden())
   assert.deepEqual(await paper.evaluate(()=>window.__storageWrites),[])
   assert.deepEqual(calls,[])
   p.off('request',record)
   await p.context().route('**/study-index.json',r=>r.abort())
   await p.goto(host+slug+'/failed')
   await frame.locator('#records-heading:text("Search unavailable")').waitFor()
   const links=frame.locator('#records li a')
   assert.equal(await links.count(),2)
   await frame.locator('#records p a').focus()
   for(const link of await links.all()){
    await p.keyboard.press('Tab')
    assert.ok(await link.evaluate(a=>a===document.activeElement&&a.rel.includes('noreferrer')))
   }
   await p.context().unroute('**/study-index.json')
  }
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Standalone links work without host styles or frames and copy no page state',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'partners/',hash:'#review',signedIn:false,viewport:{width:320,height:740}})
  await p.evaluate(()=>{
   history.replaceState(null,'','?test=ignored#review')
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
    if(window.denied)throw new Error('Clipboard unavailable')
    window.copied=value
   }}})
  })
  const requests=[]
  const log=r=>requests.push(r.url())
  p.on('request',log)
  await p.press('#review a[href="#standalone"]','Enter')
  await p.keyboard.press('Tab')
  assert.ok(await p.locator('.sobrave .standalone:focus').count())
  const addresses=[]
  for(const slug of ['sobrave','mbcaction']){
   const card=p.locator('article.'+slug),link=card.locator('.standalone')
   const expected=root+'partners/'+slug+'/'
   assert.equal(await link.innerText(),expected)
   assert.equal(await link.evaluate(a=>a.href),BASE+'partners/'+slug+'/')
   await link.focus()
   await p.keyboard.press('Tab')
   assert.ok(await card.locator('.copy-link:focus').count())
   await p.evaluate(()=>{window.denied=false})
   await p.keyboard.press('Enter')
   const copied=await p.evaluate(()=>window.copied)
   assert.equal(copied,expected)
   addresses.push(copied)
   await p.evaluate(()=>{window.denied=true})
   await card.locator('.copy-link').press('Space')
   assert.equal(await p.evaluate(()=>getSelection().toString()),expected)
   assert.ok(await card.locator('.standalone:focus').count())
   assert.match(await card.locator('.copy-link + [role=status]').innerText(),/Selected/)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  p.off('request',log)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await p.context().route(host+'**',r=>r.fulfill({contentType:'text/html',
   headers:{'Content-Security-Policy':"frame-src 'none'; style-src 'none'"},
   body:'<!doctype html>'+addresses.map(url=>'<p><a href="'+url.replace(root,BASE)+'">'+url+'</a></p>').join('')}))
  for(const [i,url] of addresses.entries()){
   await p.goto(host+'plain')
   await p.emulateMedia({media:'print'})
   assert.equal(await p.locator('iframe').count(),0)
   const a=p.locator('a').nth(i)
   assert.equal(await a.innerText(),url)
   assert.ok(await a.isVisible())
   await p.emulateMedia({media:'screen'})
   await a.press('Enter')
   await p.waitForURL(url.replace(root,BASE))
   await p.waitForSelector('#list article')
   assert.equal(await p.locator('#list article').count(),i===0?2:1)
   assert.equal(await p.innerText('#saved'),'Saved (0)')
  }
  assert.deepEqual(p.errors,[])
  assert.deepEqual(p.reg.external,[])
 }finally{await browser.close()}
})

test('Paper checklist gives a usable guide address without scripts or frames',async()=>{
 const browser=await launch()
 try{
  const p=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:740}})
  const files=new Map([
   ['partners/','partners/index.html'],
   ['partners/finder.css','partners/finder.css'],
   [guide.split('#')[0],'breast-cancer-clinical-trials/index.html']
  ])
  await p.route('**/*',route=>{
   const url=new URL(route.request().url())
   const file=url.origin===new URL(root).origin && files.get(url.pathname.slice(1))
   return file ? route.fulfill({path:SITE_DIR+'/'+file}) : route.abort()
  })
  await p.goto(root+'partners/#review')
  const address=p.locator('#review .address')
  assert.ok(await address.isHidden())
  await p.emulateMedia({media:'print'})
  assert.ok(await address.isVisible())
  const printed=await address.innerText()
  assert.equal(printed,root+guide)
  assert.equal(await p.locator('#review nav a:visible').count(),1)
  assert.equal(await p.locator('iframe:visible,textarea:visible,button:visible').count(),0)
  const instructions=await p.innerText('#review nav')
  const pdf=await p.pdf({format:'A4'})
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1)
  await p.emulateMedia({media:'screen'})
  await p.goto(printed)
  const heading=await p.innerText('#studies h2')
  assert.ok(instructions.includes(heading))
  for(const id of ['NCT05866458','NCT07413939']){
   assert.ok((await p.innerText('#studies')).includes(id))
  }
 }finally{await browser.close()}
})
