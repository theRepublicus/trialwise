import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage,BASE} from './harness.mjs'

const entry='australian-clinical-trials-report/'
test('Travel plan keeps home, costs and print selection local and independent of hospital filters',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#travel',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.selectOption('#jurisdiction','VIC')
  assert.equal(await p.inputValue('#home-state'),'')
  const codes=['ACT','NSW','NT','QLD','SA','TAS','VIC','WA']
  for(const [i,code] of codes.entries()){
   await p.selectOption('#home-state',{label:code})
   const help=p.locator('#travel-help li:visible')
   assert.equal(await help.count(),1)
   assert.equal(await help.getAttribute('data-home'),code)
   for(const link of await help.locator('a').all()) assert.equal(await link.getAttribute('rel'),'noreferrer')
   if(code==='QLD'){
    assert.match(await p.innerText('#scheme'),/excludes clinical trial participation.*ask the study team/)
    assert.match(await help.innerText(),/section 2.2[\s\S]*separate specialist visit[\s\S]*new Form C[\s\S]*Form D/)
    await help.locator(':scope > a').focus()
    await p.keyboard.press('Tab')
    assert.ok(await help.locator('a[href$="/contact-details"]').evaluate(el=>el===document.activeElement))
   }else assert.doesNotMatch(await p.innerText('#scheme'),/excludes clinical trial participation/)
   const number={SA:'131450',WA:'131450',NT:'0889998506'}[code]
   const calls=p.locator('#travel-help a[href^="tel:"]:visible')
   assert.equal(await calls.count(),number?1:0)
   if(number){
    assert.equal(await calls.getAttribute('href'),'tel:'+number)
    await help.locator(':scope > a').focus()
    await p.keyboard.press('Tab')
    if(code==='WA'){
     const forms=help.locator('.wa-forms a')
     assert.ok(await forms.evaluate(el=>el===document.activeElement))
     assert.equal(await forms.getAttribute('href'),await p.getAttribute('#scheme a','href'))
     await p.keyboard.press('Tab')
    }
    assert.ok(await calls.evaluate(el=>el===document.activeElement && el.offsetHeight>=44))
    await p.keyboard.press('Tab')
    assert.ok(await help.locator('.language-help a[href^="https:"]').evaluate(el=>el===document.activeElement))
   }
   assert.ok(('.'+new URL(await help.locator(':scope > a').getAttribute('href')).hostname).endsWith('.'+code.toLowerCase()+'.gov.au'))
   const source=p.locator('.travel a').nth(i)
   assert.equal(await p.getAttribute('#scheme a','href'),await source.getAttribute('href'))
   assert.equal(await p.innerText('#scheme span'),await source.locator('span').textContent())
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await p.press('#print-trip','Enter')
  await p.emulateMedia({media:'print'})
  const wa=p.locator('#travel-help li:visible')
  assert.equal(await wa.getAttribute('data-home'),'WA')
  assert.match(await wa.innerText(),/Form B[\s\S]*Form C and[\s\S]*If approved, get Form C2 signed/)
  assert.ok(await wa.locator('a[href="tel:131450"]').isVisible())
  await p.evaluate(()=>dispatchEvent(new Event('afterprint')))
  await p.emulateMedia({media:'screen'})
  await p.press('#home-state','Home')
  assert.equal(await p.locator('#scheme a').count(),0)
  await p.press('#travel-help summary','Enter')
  assert.equal(await p.locator('#travel-help li:visible').count(),8)
  await p.press('#home-state','ArrowDown')
  assert.match(await p.innerText('#scheme'),/ACT/)
  for(const [i,v] of ['3','80','2','120'].entries()) await p.locator('#budget input').nth(i).fill(v)
  assert.match(await p.innerText('#estimate'),/480\.00/)
  await p.press('#travel-help summary','Space')
  await p.evaluate(()=>dispatchEvent(new Event('beforeprint')))
  await p.press('#print-trip','Enter')
  assert.equal(await p.evaluate(()=>window.__printed),2)
  await p.emulateMedia({media:'print'})
  for(const id of ['#scheme a','#estimate','#travel-questions'])assert.ok(await p.isVisible(id),id)
  for(const id of ['#budget','#travel-directory','#checklist','#map','#observatory'])assert.ok(await p.isHidden(id),id)
  assert.equal(await p.locator('#travel-help li:visible').getAttribute('data-home'),'ACT')
  await p.evaluate(()=>dispatchEvent(new Event('afterprint')))
  assert.equal(await p.locator('#travel-help li:visible').count(),0)
  assert.ok(await p.isHidden('#scheme'))
  assert.ok(await p.isHidden('#estimate'))
  await p.emulateMedia({media:'screen'})
  await p.click('#budget button')
  await p.waitForSelector('#estimate',{state:'hidden'})
  assert.match(await p.innerText('#scheme'),/ACT/)
  assert.equal(p.url(),BASE+entry+'#travel')
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
  await p.context().route('**/tools.js',r=>r.abort())
  await p.reload()
  assert.equal(await p.locator('.travel a:visible').count(),8)
  await p.press('#travel-help summary','Enter')
  assert.equal(await p.locator('#travel-help li:visible').count(),8)
  assert.equal(await p.locator('#travel-help a[href^="tel:"]:visible').count(),3)
  assert.ok(await p.isHidden('#print-trip'))
 }finally{await browser.close()}
})

test('NSW trial travel citation opens the claim checks and prints only the selected scheme',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#nsw-trial-travel',signedIn:false,viewport:{width:320,height:740}})
  const nsw=p.locator('#nsw-trial-travel')
  await nsw.waitFor()
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  assert.equal(await p.innerText('#home-state option:checked'),'NSW')
  assert.match(await p.innerText('#scheme'),/Who sponsors.*ANZCTR/)
  const links=nsw.locator('a')
  await links.first().focus()
  for(const i of [1,2,3]){
   await p.keyboard.press('Tab')
   assert.ok(await links.nth(i).evaluate(a=>a===document.activeElement && a.offsetHeight>=44))
  }
  await p.press('#print-trip','Enter')
  await p.emulateMedia({media:'print'})
  assert.equal(await p.locator('#travel-help li:visible').count(),1)
  assert.match(await nsw.innerText(),/ANZCTR[\s\S]*1800 478 227[\s\S]*question 12/)
  await p.evaluate(()=>dispatchEvent(new Event('afterprint')))
  await p.emulateMedia({media:'screen'})
  await p.selectOption('#home-state',{label:'QLD'})
  assert.ok(await nsw.isHidden())
  assert.match(await p.innerText('#scheme'),/excludes clinical trial participation/)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
