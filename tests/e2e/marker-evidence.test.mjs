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
  assert.equal(await p.locator('#marker-evidence article').count(),7)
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

test('MSI-high and dMMR each lead to one ROSETTA record with the registry wording',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#observatory',signedIn:false,viewport:{width:320,height:740},reducedMotion:'reduce'})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.press('#markers summary','Enter')
  const card=p.locator('#marker-nct07221357')
  for(const term of ['MSI-high','dMMR']){
   await p.selectOption('#marker',term)
   assert.equal(await p.locator('#choices article').count(),1)
   const link=p.locator('#choices a[href="#marker-nct07221357"]')
   assert.ok((await link.innerText()).includes(term))
   await link.press('Enter')
   await card.waitFor()
   assert.match(await card.innerText(),/no known dMMR or MSI-high \(MSI-H\)/)
   assert.equal(await p.locator('#marker-evidence article').count(),7)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await p.press('#marker-evidence summary','Enter')
  }
  await p.press('#clear-choices','Enter')
  assert.equal(await p.locator('#choices a[href="#marker-nct07221357"]').count(),0)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await p.context().route('**/study-index.json',route=>route.abort())
  await p.goto(p.url().split('#')[0]+'#msi-mmr')
  await p.reload()
  await p.waitForSelector('#fallback')
  assert.ok(await p.isVisible('#msi-mmr'))
  assert.match(await p.innerText('#msi-mmr'),/microsatellite instability-high/)
  assert.equal(await p.locator('#msi-mmr a').getAttribute('href'),await card.locator('a[rel=noreferrer]').getAttribute('href'))
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('KRAS G12D links to the VS-7375 testing question from the finder and bowel guide',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#observatory',signedIn:false,viewport:{width:320,height:740},reducedMotion:'reduce'})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.press('#markers summary','Enter')
  await p.selectOption('#marker','KRAS G12D')
  assert.equal(await p.locator('#choices article').count(),1)
  assert.match(await p.innerText('#choices'),/NCT07659795/)
  const link=p.locator('#choices a[href="#marker-nct07659795"]')
  const card=p.locator('#marker-nct07659795')
  await link.press('Enter')
  await card.waitFor()
  assert.match(await card.innerText(),/local test.*G12D.*tumour tissue.*central lab/)
  assert.equal(await card.locator('a[rel=noreferrer]').getAttribute('href'),await p.locator('#choices a[rel=noreferrer]').getAttribute('href'))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.press('#marker-evidence summary','Enter')
  await link.press('Enter')
  await card.waitFor()
  await p.selectOption('#marker','MSI-high')
  assert.equal(await link.count(),0)
  assert.match(await p.innerText('#choices'),/NCT07221357/)
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  await p.context().route('**/study-index.json',route=>route.abort())
  await p.goto(p.url().split(entry)[0]+'bowel-cancer-clinical-trials/#marker-kras-g12d')
  await p.press('#marker-kras-g12d a[href$="#marker-nct07659795"]','Enter')
  await p.waitForSelector('#fallback')
  assert.ok(await card.isVisible())
  assert.equal(await card.locator('a').last().getAttribute('href'),'https://trialwise.com.au/bowel-cancer-clinical-trials/#nct07659795')
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('IDH example connects the initial report and later scans without changing results',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#observatory',signedIn:false,viewport:{width:320,height:740},reducedMotion:'reduce'})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  const hash='#marker-actrn12623000096651'
  const card=p.locator(hash)
  await p.press('#markers summary','Enter')
  await p.selectOption('#marker','IDH-mutant')
  const link=p.locator('#choices a[href="'+hash+'"]')
  assert.equal(await p.locator('#choices article').count(),1)
  assert.match(await p.innerText('#choices'),/ACTRN12623000096651/)
  await link.press('Enter')
  await card.waitFor()
  assert.match(await card.innerText(),/grade 2 or 3 when first diagnosed.*MRI scans/)
  assert.equal(await card.locator('a[rel=noreferrer]').getAttribute('href'),await p.locator('#choices a[rel=noreferrer]').getAttribute('href'))
  for(const width of [320,390,1280]){
   await p.setViewportSize({width,height:740})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await p.press('#marker-evidence summary','Enter')
  await link.press('Enter')
  await card.waitFor()
  await p.selectOption('#marker','HER2')
  assert.equal(await link.count(),0)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await p.context().route('**/study-index.json',route=>route.abort())
  await p.goto(p.url().split(entry)[0]+'brain-cancer-clinical-trials/#marker-idh1-and-idh2')
  await p.press('#marker-idh1-and-idh2 a[href$="'+hash+'"]','Enter')
  await p.waitForSelector('#fallback')
  assert.ok(await card.isVisible())
  assert.equal(await card.locator('a').last().getAttribute('href'),'https://trialwise.com.au/brain-cancer-clinical-trials/#actrn12623000096651')
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('HER2 and BRAF V600E return to the same filtered study without mixing cancers',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#observatory',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.press('#markers summary','Enter')
  for(const [term,id,count,question] of [
   ['HER2','NCT06731478',2,'Could the study lab use tissue from my earlier biopsy or surgery? Who would arrange to send it?'],
   ['HER2','NCT07413939',2,'Which report would you need to check HER2 status?'],
   ['BRAF V600E','NCT07221357',1,'Which local test report would you need to check this rule?']
  ]){
   await p.selectOption('#marker',term)
   const hash='#marker-'+id.toLowerCase()
   const links=p.locator('#choices a[href^="#marker-"]')
   assert.equal(await links.count(),count)
   const result=p.locator('#choices article').filter({has:p.locator('button[data-study="'+id+'"]')})
   const link=result.locator('a[href^="#marker-"]')
   const card=p.locator(hash)
   assert.equal(await p.locator('#choices article').count(),count)
   assert.equal(await link.count(),1)
   assert.equal(await link.getAttribute('href'),hash)
   const select=p.locator('#choices button[data-study="'+id+'"]')
   await select.press('Enter')
   await link.press('Enter')
   await card.waitFor()
   assert.ok((await card.innerText()).includes(question))
   assert.equal(await card.locator('.back-to-result').count(),1)
   assert.equal(await p.locator('.back-to-result').count(),term==='BRAF V600E'?2:count)
   if(term==='HER2'){
    const cancer=id==='NCT06731478'?'stomach cancer':'breast cancer'
    assert.equal(await card.locator('.back-to-result').innerText(),'Back to HER2 result · '+cancer)
    assert.ok((await card.locator('a').first().getAttribute('href')).includes(cancer.replace(' ','-')+'-clinical-trials/#marker-her2'))
   }
   await card.getByRole('button',{name:'Back to '+term+' result'}).press('Enter')
   assert.ok(await link.evaluate(a=>a===document.activeElement))
   assert.equal(await p.inputValue('#marker'),term)
   assert.equal(await select.getAttribute('aria-pressed'),'true')
   if(id==='NCT06731478')await select.press('Enter')
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await p.press('#marker-evidence summary','Enter')
  }
  await p.press('#clear-choices','Enter')
  assert.equal(await p.locator('.back-to-result').count(),0)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Both lung guide terms lead to one exclusion even without the finder data',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'lung-cancer-clinical-trials/',hash:'#marker-egfr',signedIn:false,viewport:{width:320,height:740}})
  await p.context().route('**/study-index.json',route=>route.abort())
  const hash='#marker-nct07135882'
  for(const term of ['EGFR','ALK']){
   const guide='#marker-'+term.toLowerCase()
   const link=p.locator(guide+' a[href$="'+hash+'"]')
   assert.ok((await link.innerText()).includes(term))
   await link.press('Enter')
   await p.waitForSelector('#fallback')
   const example=p.locator(hash)
   assert.ok(await example.isVisible())
   assert.match(await example.innerText(),/EGFR\/ALK\/ROS1.*available medicine/)
   assert.match(await example.innerText(),/exact gene change, the medicine planned for me, or both\?/)
   assert.equal(await example.locator('a[rel=noreferrer]').getAttribute('href'),'https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=25153&isClinicalTrial=True')
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await p.goBack()
   await link.waitFor()
  }
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Lung filter links to the exclusion example even with no results and keeps the comparison',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#observatory',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  const link=p.locator('#lung-context a'),example=p.locator('#marker-nct07135882')
  const back=example.locator('.back-to-result')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  assert.ok(await link.isHidden())
  await p.selectOption('#condition','Lung cancer')
  assert.ok(await link.isVisible())
  assert.match(await p.innerText('#lung-context'),/EGFR or ALK.*PRIME-Lung.*exclusion criteria/)
  assert.equal(await link.getAttribute('href'),'#marker-nct07135882')
  assert.equal(await p.locator('#choices article').count(),2)
  await p.press('[data-study="NCT07135882"]','Enter')
  await p.press('#markers summary','Enter')
  for(const term of ['HER2','']){
   await p.selectOption('#marker',term)
   const count=term?0:2
   await link.press('Enter')
   assert.ok(await example.isVisible())
   assert.equal(await back.count(),1)
   await back.press('Space')
   assert.ok(await link.evaluate(a=>document.activeElement===a))
   assert.equal(await p.inputValue('#condition'),'Lung cancer')
   assert.equal(await p.inputValue('#marker'),term)
   assert.equal(await p.locator('#choices article').count(),count)
   assert.match(await p.innerText('#matches'),new RegExp('^'+count+' of '))
   assert.match(await p.innerText('#chosen'),/PRIME-Lung/)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await p.selectOption('#condition','Breast cancer')
  assert.ok(await link.isHidden())
  assert.equal(await back.count(),0)
  await p.selectOption('#condition','Lung cancer')
  await p.press('#clear-choices','Enter')
  assert.ok(await link.isHidden())
  assert.equal(await back.count(),0)
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Melanoma BRAF guide and empty filter lead to the prior treatment example without adding matches',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'melanoma-clinical-trials/',hash:'#marker-braf',signedIn:false,viewport:{width:320,height:740}})
  const hash='#marker-nct07070232'
  await p.press('#marker-braf a[href$="'+hash+'"]','Enter')
  await p.waitForSelector('#chooser')
  const example=p.locator(hash)
  assert.ok(await example.isVisible())
  assert.match(await example.innerText(),/Cohort 1A.*Which medicines and dates/s)
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  const link=p.locator('#melanoma-context a')
  assert.ok(await link.isHidden())
  await p.selectOption('#condition','Melanoma')
  await p.press('#choices [data-study="NCT07070232"]','Enter')
  await p.press('#markers summary','Enter')
  await p.selectOption('#marker','BRAF V600E')
  assert.equal(await p.locator('#choices article').count(),0)
  assert.match(await p.innerText('#melanoma-context'),/bowel cancer.*BNT326-01/)
  assert.equal(await link.getAttribute('href'),hash)
  await link.press('Enter')
  await example.locator('.back-to-result').press('Space')
  assert.ok(await link.evaluate(a=>document.activeElement===a))
  assert.equal(await p.inputValue('#condition'),'Melanoma')
  assert.equal(await p.inputValue('#marker'),'BRAF V600E')
  assert.match(await p.innerText('#chosen'),/BNT326-01/)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.selectOption('#condition','Bowel cancer')
  assert.ok(await link.isHidden())
  assert.equal(await example.locator('.back-to-result').innerText(),'Back to BRAF V600E result')
  assert.match(await p.innerText('#choices'),/ROSETTA CRC-203/)
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Both BRAF examples return to the current search after a cancer change',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#observatory',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.selectOption('#condition','Melanoma')
  await p.press('#choices [data-study="NCT07070232"]','Enter')
  await p.press('#markers summary','Enter')
  await p.selectOption('#marker','BRAF V600E')
  const melanoma='#marker-nct07070232',bowel='#marker-nct07221357'
  for(const [cancer,first,second,origin,label,count] of [
   ['Melanoma',melanoma,bowel,'#melanoma-context a','Back to melanoma filters',0],
   ['Bowel cancer',bowel,melanoma,'#choices a[href="'+bowel+'"]','Back to BRAF V600E result',1],
   ['Melanoma',melanoma,bowel,'#melanoma-context a','Back to melanoma filters',0]
  ]){
   await p.selectOption('#condition',cancer)
   await p.press(origin,'Enter')
   await p.press(first+' a[href="'+second+'"]','Enter')
   assert.equal(await p.evaluate(()=>document.activeElement.id),second.slice(1))
   const back=p.locator(second+' .back-to-result')
   assert.equal(await back.innerText(),label)
   await back.press('Space')
   assert.ok(await p.locator(origin).evaluate(a=>a===document.activeElement))
   assert.equal(await p.inputValue('#condition'),cancer)
   assert.equal(await p.inputValue('#marker'),'BRAF V600E')
   assert.equal(await p.locator('#choices article').count(),count)
   assert.match(await p.innerText('#chosen'),/BNT326-01/)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await p.selectOption('#condition','Breast cancer')
  assert.equal(await p.locator('.back-to-result').count(),0)
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Print both BRAF records from either example without changing the shortlist or filters',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry,hash:'#marker-nct07070232',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.selectOption('#condition','Melanoma')
  await p.press('#choices [data-study="NCT07070232"]','Enter')
  await p.press('#markers summary','Enter')
  await p.selectOption('#marker','BRAF V600E')
  const cards=p.locator('.marker-cards article:visible')
  for(const id of ['nct07070232','nct07221357']){
   const button=p.locator('#marker-'+id).getByRole('button',{name:'Print both BRAF examples'})
   assert.ok((await button.boundingBox()).height>=44)
   await button.press('Enter')
   await p.emulateMedia({media:'print'})
   assert.equal(await cards.count(),2)
   assert.ok(await p.isHidden('#map'))
   assert.ok(await p.isHidden('#chosen'))
   assert.match(await p.innerText('.braf-heading'),/20 December 2026.*eligibility and local openings/s)
   for(const [i,study,source,context] of [
    [0,'NCT07221357','24365',/ROSETTA.*no known BRAF V600E.*local test report/s],
    [1,'NCT07070232','24418',/BNT326-01.*Cohort 1A.*prior treatment.*medicines and dates/s]
   ]){
    const card=cards.nth(i)
    const text=await card.innerText()
    assert.match(text,context)
    assert.ok(text.includes(study))
    assert.doesNotMatch(text,/MSI-high|Compare BRAF/)
    const url='https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id='+source+'&isClinicalTrial=True'
    const link=card.locator('a[rel=noreferrer]')
    assert.equal(await link.getAttribute('href'),url)
    assert.ok((await link.evaluate(a=>getComputedStyle(a,'::after').content)).includes(url))
   }
   await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')))
   await p.emulateMedia({media:'screen'})
   await p.waitForSelector('#marker-'+id+' [data-braf-example]+button:focus',{timeout:3000})
   assert.equal(await cards.count(),7)
   assert.equal(await p.inputValue('#marker'),'BRAF V600E')
   assert.equal(await p.inputValue('#condition'),'Melanoma')
   assert.match(await p.innerText('#chosen'),/BNT326-01/)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  assert.equal(await p.evaluate(()=>window.__printed),2)
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('HER2 examples link to the right study enquiry route from both cancer guides',async()=>{
 const browser=await launch()
 try{
  const pairs=[
   ['breast','NCT07413939','WO46069','https://forpatients.roche.com/en/studies/cancer/bc/ro7771950-versus-tucatinib-in-combination-with-trastuzu-54968.html'],
   ['stomach','NCT06731478','stored tissue','https://www.genesiscare.com/au/clinical-trials/listings/destiny-gastric-05']
  ]
  for(const [cancer,id,word,source] of pairs){
   const p=await openPage(browser,{entry:cancer+'-cancer-clinical-trials/',hash:'#marker-her2',signedIn:false,viewport:{width:320,height:740}})
   await p.context().route('**/study-index.json',route=>route.abort())
   const hash='#marker-'+id.toLowerCase()
   await p.press('#marker-her2 a[href$="'+hash+'"]','Enter')
   await p.waitForSelector('#fallback')
   const card=p.locator(hash)
   await card.waitFor()
   const link=card.locator('a[href="'+source+'"]')
   assert.equal(await link.count(),1)
   assert.ok((await card.innerText()).includes(word))
   assert.match(await card.innerText(),/Confirm local study availability.*does not confirm an opening/)
   assert.match(await card.innerText(),/securely/)
   assert.equal(await card.locator('a[href^="mailto:"]').count(),0)
   assert.equal(await p.locator('#marker-evidence article').count(),7)
   await link.focus()
   assert.ok(await link.evaluate(a=>a===document.activeElement))
   for(const width of [320,390,768,1280]){
    await p.setViewportSize({width,height:740})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   }
   assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
   assert.deepEqual(p.reg.external,[])
   assert.deepEqual(p.errors,[])
   await p.context().close()
  }
 }finally{await browser.close()}
})
