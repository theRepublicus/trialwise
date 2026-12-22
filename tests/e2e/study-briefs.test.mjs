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
    assert.equal(await card.locator('.study-description > ul.brief-points li').count(),2)
    const summary=card.locator('.view-study')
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

test('Guided search uses one question at a time and keeps study codes out of patient headings',async()=>{
 const b=await launch()
 try {
  const p=await openPage(b,{entry:'find-trials/',hash:'#guided',signedIn:false,viewport:{width:320,height:700}})
  const rows=await p.evaluate(async()=> (await (await fetch('../study-index.json')).json()).studies)
  const titles=new Set()
  for(const [name,,answers] of scenarios){
   await p.waitForSelector('#guide-next')
   const requests=[]
   const record=r=>requests.push(r.url())
   p.on('request',record)
   assert.ok(await p.isHidden('#results'))
   assert.ok(await p.isHidden('#state'))
   await p.getByRole('combobox',{name:'Which cancer are you looking for?'}).selectOption({label:name})
   await p.press('#guide-next','Enter')
   assert.ok(await p.isHidden('#cancer'))
   assert.ok(await p.isVisible('#state'))
   await p.press('#guide-next','Enter')
   for(let i=0;i<answers.length;i++){
    assert.ok(await p.isVisible('#deeper h3:focus'))
    assert.ok(await p.isHidden('#results'))
    assert.deepEqual(await p.locator('.answer-options button').allTextContents(),['Yes','No','I’m not sure'])
    await p.locator('.answer-options button').last().press('Enter')
   }
   assert.ok(await p.isVisible('#count:focus'))
   assert.equal(await p.locator('#results article').count(),2)
   for(const row of rows.filter(r=>r.cancer===name)){
    const card=p.locator('#results article').filter({hasText:row.id})
    const title=await card.locator('h3').innerText()
    assert.ok(!titles.has(title) && !title.includes(row.name.split(' · ')[0]))
    titles.add(title)
    assert.doesNotMatch(title,/\b[A-Z0-9-]{3,}\b|[0-9]| · /)
    const bullets=await card.locator('.study-description > .brief-points li').allInnerTexts()
    assert.equal(bullets.length,2)
    for(const line of [title,...bullets]){
     assert.ok(line.split(/\s+/).length<=18,line)
     assert.doesNotMatch(line,/\b(eligible|qualify|guaranteed|vacancies|enrol now|you can join)\b/i)
     assert.ok(!line.includes(row.id))
    }
    await card.locator('.view-study').press('Enter')
    assert.ok(await card.locator('.study-reference strong').isHidden())
    await card.locator('.study-reference summary').press('Enter')
    assert.equal(await card.locator('.study-reference strong').innerText(),row.name)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   }
   assert.deepEqual(requests,[])
   assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
   assert.equal(p.url(),BASE+'find-trials/#guided')
   p.off('request',record)
   await p.reload()
  }
  assert.equal(titles.size,rows.length)
  await p.waitForSelector('#guide-next')
  await p.press('#guide-next','Enter')
  assert.ok(await p.isHidden('#guide-skip'))
  await p.press('#guide-back','Enter')
  await p.selectOption('#cancer',{label:'Brain cancer'})
  await p.press('#guide-next','Enter')
  await p.press('#guide-back','Enter')
  assert.equal(await p.inputValue('#cancer'),'Brain cancer')
  await p.press('#guide-next','Enter')
  await p.press('#guide-next','Enter')
  await p.locator('.answer-options button').last().press('Enter')
  const question=await p.innerText('#deeper h3')
  await p.press('#guide-skip','Enter')
  assert.ok(await p.isVisible('#count:focus'))
  assert.ok(await p.isHidden('.answer-options'))
  await p.press('.start-topics','Enter')
  assert.equal(await p.innerText('#deeper h3'),question)
  assert.deepEqual(p.errors,[])
 } finally {await b.close()}
})
