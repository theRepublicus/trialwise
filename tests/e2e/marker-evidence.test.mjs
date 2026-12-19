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
  assert.equal(await p.locator('#marker-evidence article').count(),4)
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

test('BRAF examples retain registry context independently of the summary filter',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#marker-nct07221357',signedIn:false,viewport:{width:320,height:740},reducedMotion:'reduce'})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  const bowel=p.locator('#marker-nct07221357'),melanoma=p.locator('#marker-nct07070232')
  assert.ok(await bowel.isVisible())
  assert.match(await bowel.innerText(),/no known BRAF V600E/)
  assert.match(await melanoma.innerText(),/Cohort 1A.*prior treatment/)
  await p.press('#markers summary','Enter')
  await p.selectOption('#marker','BRAF V600E')
  assert.equal(await p.locator('#choices article').count(),1)
  assert.match(await p.innerText('#choices'),/ROSETTA CRC-203/)
  assert.ok(await melanoma.isVisible())
  for(const width of [320,390,1280]){
   await p.setViewportSize({width,height:740})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  await p.context().route('**/study-index.json',route=>route.abort())
  await p.goto(p.url().split('#')[0]+'#marker-nct07070232')
  await p.reload()
  await p.waitForSelector('#fallback')
  assert.ok(await melanoma.isVisible())
  assert.equal(await melanoma.locator('a[rel=noreferrer]').getAttribute('href'),'https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=24418&isClinicalTrial=True')
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
