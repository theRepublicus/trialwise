import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage} from './harness.mjs'

const entry='australian-clinical-trials-report/'
test('Marker evidence stays separate from summary filters and opens from a keyboard or citation',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#observatory',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.press('#markers summary','Enter')
  await p.selectOption('#marker','HER2')
  await p.press('#markers a','Enter')
  await p.waitForSelector('#marker-evidence[open]')
  assert.equal(await p.locator('#choices article').count(),2)
  assert.equal(await p.locator('#marker-evidence article').count(),2)
  assert.match(await p.innerText('#marker-nct07413939'),/HER2 appears under Key inclusion criteria/)
  assert.match(await p.innerText('#marker-nct07135882'),/EGFR and ALK appear under Key exclusion criteria/)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  await p.press('#marker-evidence summary','Enter')
  assert.equal(await p.locator('#marker-evidence[open]').count(),0)
  await p.context().route('**/study-index.json',route=>route.abort())
  await p.goto(p.url().split('#')[0]+'#marker-nct07135882')
  await p.reload()
  await p.waitForSelector('#marker-nct07135882 a')
  assert.ok(await p.isVisible('#fallback'))
  assert.deepEqual(p.reg.external,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
