import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage,BASE} from './harness.mjs'
const entry='australian-clinical-trials-report/'
test('Study comparison uses the public index, keeps filters private and leaves report counts unchanged',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#observatory',signedIn:false,viewport:{width:320,height:800}})
  await p.waitForSelector('#chooser')
  const rows=await p.evaluate(async()=>(await (await fetch('../study-index.json')).json()).studies)
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  for(const cancer of new Set(rows.map(r=>r.cancer))){
   await p.selectOption('#condition',cancer)
   assert.deepEqual((await p.locator('#choices article a').evaluateAll(as=>as.map(a=>a.getAttribute('href')))).sort(),rows.filter(r=>r.cancer===cancer).map(r=>r.sourceURL).sort())
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),cancer)
  }
  await p.selectOption('#condition','Prostate cancer')
  await p.locator('#choices button').first().press('Enter')
  await p.selectOption('#condition','Brain cancer')
  await p.selectOption('#jurisdiction','NT')
  await p.check('#open-only')
  assert.match(await p.innerText('#choices'),/No matches/)
  await p.click('#clear-choices')
  await p.selectOption('#condition','Brain cancer')
  await p.locator('#choices button').first().press('Enter')
  await p.keyboard.press('Enter')
  await p.waitForSelector('#comparison[open]')
  assert.equal(await p.locator('#pair a').count(),2)
  assert.match(await p.innerText('#pair'),/Prostate cancer/)
  assert.match(await p.innerText('#pair'),/Brain cancer/)
  assert.ok(await p.locator('#comparison').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
  await p.click('#print-pair')
  assert.equal(await p.evaluate(()=>window.__printed),1)
  await p.keyboard.press('Escape')
  await p.locator('#chosen button').first().click()
  assert.ok(await p.isDisabled('#compare'))
  assert.equal(p.url(),BASE+entry+'#observatory')
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.match(await p.innerText('#count'),/26 studies/)
  await p.reload()
  await p.waitForSelector('#chooser')
  assert.equal(await p.locator('#chosen button').count(),0)
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
