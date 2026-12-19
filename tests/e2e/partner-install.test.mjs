import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage,BASE} from './harness.mjs'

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
   assert.ok(await p.isVisible('a'))
   await p.press('a','Enter')
   await p.waitForURL(BASE+guide)
   assert.ok(await p.isVisible('#studies'))
  }
  assert.deepEqual(p.errors,[])
  assert.deepEqual(p.reg.external,[])
 }finally{await browser.close()}
})
