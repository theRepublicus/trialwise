import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {launch,openPage} from './harness.mjs'
test('Local tools keep filters, questions, estimates and review drafts private',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#observatory',signedIn:false,viewport:{width:320,height:760}})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.click('#markers summary')
  await p.selectOption('#marker','HER2')
  assert.equal(await p.locator('#choices article').count(),2)
  await p.selectOption('#marker','BRAF V600E')
  assert.match(await p.innerText('#choices'),/excludes known BRAF/)
  await p.click('.ask > summary')
  assert.match(await p.inputValue('.ask textarea'),/NCT07221357/)
  await p.click('.ask details summary')
  await p.selectOption('.ask details select','1')
  assert.match(await p.innerText('.ask details [role=status]'),/unconfirmed/)
  assert.equal(await p.locator('#home-state option').count(),9)
  await p.selectOption('#home-state','1')
  assert.match(await p.innerText('#scheme'),/NSW/)
  for(const [i,v] of ['3','80','2','120'].entries())await p.locator('#budget input').nth(i).fill(v)
  assert.match(await p.innerText('#estimate'),/480.00/)
  await p.selectOption('#trial-review','NCT07221357')
  await p.selectOption('#facility','0')
  await p.selectOption('#site-review','paused')
  await p.selectOption('#authority','site')
  await p.selectOption('#evidence','phone')
  await p.fill('#review-day',await p.getAttribute('#review-day','max'))
  async function download(selector){
    const [file]=await Promise.all([p.waitForEvent('download'),p.click(selector)])
    return readFile(await file.path(),'utf8')
  }
  const draft=JSON.parse(await download('#review button[type=submit]'))
  assert.equal(draft.trial_id,'NCT07221357')
  assert.equal(draft.reviewRequired,true)
  const reminder=await download('#remind')
  assert.match(reminder,/INTERVAL=2/)
  assert.ok(!reminder.includes(draft.trial_id))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Optional AI routing returns only published text and rejects unsupported output',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#observatory',signedIn:false})
  await p.evaluate(()=>Object.defineProperty(window,'LanguageModel',{value:{
   availability:async()=>'available',
   create:async()=>({prompt:async q=>q.endsWith('Where?')?'2':'untrusted response',destroy(){}})
  }}))
  await p.locator('.ask > summary').first().click()
  const helper=p.locator('.ask details').first()
  await helper.locator('summary').click()
  await helper.locator('input').fill('Where?')
  await helper.locator('button').click()
  assert.match(await helper.innerText('p[role=status]'),/ · [A-Z]{2,3}/)
  await helper.locator('input').fill('Other')
  await helper.locator('button').click()
  assert.match(await helper.innerText('p[role=status]'),/cannot answer/)
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
