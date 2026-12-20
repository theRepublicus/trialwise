import test from 'node:test'
import assert from 'node:assert/strict'
import {launch, openPage, BASE} from './harness.mjs'

// Synthetic journeys: starting state, answers, a phrase to check in the
// relevant study, then widen to all states and compare both records.
const scenarios = [
 ['Brain cancer','NSW','NYYY','IDH mutation'],
 ['Breast cancer','VIC','YNU','HER2-positive'],
 ['Lung cancer','NSW','YYNU','targeted treatment'],
 ['Melanoma','VIC','NYY','Group 1A'],
 ['Prostate cancer','QLD','YYN','pattern of fats'],
 ['Bowel cancer','NSW','NYU','no known BRAF'],
 ['Cervical cancer','QLD','YY','cervical cancer group'],
 ['Kidney cancer','VIC','YU','clear cell'],
 ['Leukaemia','VIC','NY','FLT3'],
 ['Liver cancer','NSW','UY','single new liver'],
 ['Lymphoma','VIC','YY','non-Hodgkin'],
 ['Multiple myeloma','VIC','YU','BCMA'],
 ['Ovarian cancer','NSW','YYUY','FRα'],
 ['Pancreatic cancer','VIC','YY','PDAC'],
 ['Skin cancer','QLD','YU','radiotherapy'],
 ['Stomach cancer','VIC','YY','HER2-positive']
]
test('16 patient journeys open all 32 briefs without sending answers',async()=>{
 const b=await launch()
 try {
  const p=await openPage(b,{entry:'find-trials/',hash:'',signedIn:false,viewport:{width:320,height:700}})
  await p.waitForSelector('#jump')
  const rows=await p.evaluate(async()=> (await (await fetch('../study-index.json')).json()).studies)
  const requests=[],seen=new Set()
  p.on('request',r=>requests.push(r.url()))
  for(const [name,state,answers,term] of scenarios){
   await p.click('[type=reset]')
   await p.selectOption('#cancer',{label:name})
   await p.selectOption('#state',state)
   await p.press('.start-topics','Enter')
   for(const a of answers)await p.locator('.answer-options button').nth('YNU'.indexOf(a)).press('Enter')
   await p.press('#jump','Enter')
   assert.ok((await p.locator('#results .brief-panel').allTextContents()).join(' ').includes(term),name)
   await p.selectOption('#state','')
   for(const row of rows.filter(r=>r.cancer===name)){
    const card=p.locator('#results article').filter({hasText:row.id})
    assert.equal(await card.locator(':scope > ul.brief-points li').count(),2)
    const summary=card.locator('.brief-panel summary')
    await summary.press('Enter')
    assert.equal(await card.locator('.brief-panel ul li:visible').count(),2)
    assert.equal(await card.locator('.brief-panel ol li:visible').count(),2)
    const next=await card.locator('.brief-panel ol').innerText()
    assert.ok(next.includes(row.id))
    if(row.studyStatus==='Not yet recruiting')assert.match(next,/has not started/)
    else if(['Check with team','Listed as recruiting'].includes(row.studyStatus))assert.match(next,/accepting people/)
    else assert.match(next,/similar studies/)
    assert.equal(await card.locator('.actions a').nth(1).getAttribute('href'),row.sourceURL)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await summary.press('Space')
    seen.add(row.id)
   }
  }
  assert.equal(seen.size,rows.length)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.equal(p.url(),BASE+'find-trials/')
  assert.deepEqual(p.errors,[])
 }finally{await b.close()}
})
