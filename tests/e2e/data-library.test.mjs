import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {launch,openPage} from './harness.mjs'

test('Library works by keyboard, with no scripts, and links separate finder and report evidence',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#observatory',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  await p.press('.quick a[href="#data-library"]','Enter')
  await p.waitForURL('**/#data-library')
  const library=p.locator('#data-library')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  for(const item of await library.locator('details').all()){
   await item.locator('summary').press('Enter')
   assert.ok(await item.locator('dl').isVisible())
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(requests,[])
  // Intercepted downloads are cancelled in Chromium. Read the linked bytes through the fixture instead.
  const manifest=await library.locator('a[href="data-library.json"]').evaluate(async a=>(await fetch(a.href)).json())
  const counts=manifest.finderCounts
  assert.deepEqual(await library.locator('#finder-counts table tr:not(thead tr)').evaluateAll(rows=>
   rows.map(row=>Array.from(row.cells,c=>c.innerText))),
   [...counts.byState,counts.totals].map(r=>[r.state||'Overall',String(r.studies),String(r.entries),String(r.siteNames)]))
  const checklist=await library.locator('a[href="SHA256SUMS.txt"]').evaluate(async a=>(await fetch(a.href)).text())
  assert.equal(checklist,manifest.files.map(f=>f.sha256+' *'+f.filename+'\n').join(''))
  for(const file of manifest.files){
   const link=library.locator('a[download="'+file.filename+'"]')
   const row=library.locator('#'+file.citationURL.split('#')[1])
   assert.equal(await row.locator('.download-name').innerText(),file.filename)
   assert.equal(await row.locator('dd code').innerText(),file.sha256)
   await link.focus()
   const bytes=await link.evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer())))
   assert.equal(createHash('sha256').update(Buffer.from(bytes)).digest('hex'),file.sha256)
  }
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
  await p.context().route('**/*.js',r=>r.abort())
  await p.reload()
  assert.equal(await library.locator('a[download]:visible').count(),manifest.files.length+2)
  await library.locator('a[href="#check-downloads"]').press('Enter')
  await p.waitForURL('**/#check-downloads')
  await p.press('#check-downloads summary','Space')
  assert.equal(await p.locator('#check-downloads dd code:visible').count(),3)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(p.reg.external,[])
 }finally{await browser.close()}
})

test('Finder counts lead to state listings with or without scripts',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#data-library',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  const table=p.locator('#finder-counts table')
  await p.press('a[href="#finder-counts"]','Enter')
  await p.waitForURL('**/#finder-counts')
  assert.equal(await table.locator('tbody tr').count(),8)
  const counts=await table.locator('tbody tr').evaluateAll(rows=>rows.map(tr=>[tr.cells[0].innerText,Number(tr.cells[1].innerText)]))
  const overall=Number(await table.locator('tfoot td').first().innerText())
  assert.ok(counts.reduce((sum,[,n])=>sum+n,0)>overall)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await table.getByRole('link',{name:'NSW'}).press('Enter')
  await p.waitForURL('**/cancer-trial-hospitals/#nsw')
  for(const [state,n] of counts) assert.equal(await p.locator('#'+state.toLowerCase()+' article:visible').count(),n)
  await p.context().route('**/*.js',r=>r.abort())
  await p.goBack()
  await p.reload()
  assert.ok(await table.isVisible())
  await table.getByRole('link',{name:'NT'}).press('Enter')
  await p.waitForURL('**/cancer-trial-hospitals/#nt')
  assert.ok(await p.isVisible('#nt'))
  assert.deepEqual(p.reg.external,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Interstate study links work by keyboard and keep study status visible without scripts',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#data-library',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  await p.press('a[href="#interstate-listings"]','Enter')
  await p.waitForURL('**/#interstate-listings')
  const panel=p.locator('#interstate-listings')
  const rows=await p.evaluate(async()=> (await (await fetch('data-library.json')).json()).finderCounts.directory.listings)
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  for(const summary of await panel.locator('summary').all()) await summary.press('Space')
  const links=panel.locator('dt a:visible')
  assert.equal(await links.count(),rows.length)
  assert.deepEqual(await links.evaluateAll(items=>items.map(a=>{
   const dd=a.parentElement.nextElementSibling
   return [a.textContent,a.getAttribute('href'),dd.innerText]
  })),rows.map(r=>[r.name,r.citationURL.replace('https://trialwise.com.au/','../'),r.states.join(', ')+' · '+r.studyStatus+'\n'+r.id]))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await p.context().route('**/*.js',r=>r.abort())
  await p.reload()
  const brain=panel.locator('details').filter({hasText:'Brain cancer'})
  if(!await brain.locator('dl').isVisible()) await brain.locator('summary').press('Enter')
  await brain.getByRole('link',{name:/LUMOS2/}).press('Enter')
  await p.waitForURL('**/brain-cancer-clinical-trials/#actrn12623000096651')
  assert.ok(await p.locator('#actrn12623000096651 a[rel=noreferrer]').isVisible())
  assert.deepEqual(p.reg.external,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Two-state finder separates shared IDs, keeps choices local and links to hospitals',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#data-library',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#state-tool')
  await p.press('a[href="#compare-states"]','Enter')
  await p.waitForURL('**/#compare-states')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  assert.match(await p.innerText('#state-total'),/30 distinct studies across NSW and VIC · 12 in both/)
  const panel=p.locator('#state-groups')
  assert.deepEqual(await panel.locator('summary').allTextContents(),['Both locations (12)','NSW only (8)','VIC only (10)'])
  await panel.locator('summary').first().press('Space')
  const study=panel.locator('dd:visible').first()
  assert.equal(await study.locator('a').count(),2)
  await p.selectOption('#state-first','VIC')
  assert.ok(await p.isHidden('#state-export'))
  assert.equal(await panel.innerText(),'')
  await p.selectOption('#state-first','NT')
  assert.match(await p.innerText('#state-total'),/22 distinct studies across NT and VIC · 0 in both/)
  await panel.locator('summary').press('Enter')
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.equal(await p.locator('#state-groups dt').count(),22)
  assert.equal(await p.locator('#state-groups dd a').count(),22)
  assert.equal(await p.inputValue('#jurisdiction'),'')
  assert.match(await p.innerText('#count'),/26 studies/)
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  const link=study.locator('a')
  const target=await link.getAttribute('href')
  assert.match(target,/cancer-trial-hospitals\/#vic-/)
  await link.press('Enter')
  await p.waitForURL('**/cancer-trial-hospitals/#vic-*')
  assert.ok(await p.isVisible('#'+target.split('#')[1]))
  await p.context().route('**/*.js',r=>r.abort())
  await p.goBack()
  await p.reload()
  assert.ok(await p.isVisible('#state-example'))
  assert.ok(await p.isHidden('#state-tool'))
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Cancer filter keeps the state pair and exports only matching finder studies',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#compare-states',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#state-tool')
  const url=p.url(), requests=[]
  p.on('request',r=>requests.push(r.url()))
  const cancer=p.locator('#state-cancer')
  await p.press('#state-second','Tab')
  assert.ok(await cancer.evaluate(el=>el===document.activeElement))
  await cancer.selectOption('Breast cancer')
  assert.equal(await p.inputValue('#state-first'),'NSW')
  assert.equal(await p.inputValue('#state-second'),'VIC')
  assert.deepEqual(await p.locator('#state-groups summary').allTextContents(),['Both locations (1)','VIC only (1)'])
  assert.equal(await p.locator('#state-groups dd a').count(),3)
  const [file]=await Promise.all([p.waitForEvent('download'),p.press('#state-export','Enter')])
  const csv=await readFile(await file.path(),'utf8')
  const lines=csv.trim().split('\r\n')
  assert.equal(lines.length,3)
  assert.match(lines[0],/"NSW_listed","VIC_listed"/)
  assert.match(lines[1],/^"NCT05866458","Breast cancer","1","1",/)
  assert.match(lines[2],/^"NCT07413939","Breast cancer","0","1",/)
  await cancer.selectOption('Pancreatic cancer')
  assert.match(await p.innerText('#state-total'),/1 study listed in VIC only/)
  await p.selectOption('#state-second','QLD')
  assert.equal(await cancer.inputValue(),'Pancreatic cancer')
  assert.ok(await p.isHidden('#state-export'))
  assert.match(await p.innerText('#state-groups'),/Other locations/)
  assert.deepEqual(await p.locator('#state-groups dd a').allTextContents(),['VIC hospitals','SA hospitals'])
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await cancer.selectOption('')
  assert.ok(await p.isVisible('#state-export'))
  assert.match(await p.innerText('#state-total'),/across NSW and QLD/)
  assert.equal(await p.inputValue('#condition'),'')
  assert.match(await p.innerText('#count'),/26 studies/)
  assert.equal(p.url(),url)
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
