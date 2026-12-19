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
