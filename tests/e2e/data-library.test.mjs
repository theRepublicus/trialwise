import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {launch,openPage,BASE} from './harness.mjs'
const parseComparisonRow=line=>Array.from(line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g),m=>m[1].replaceAll('""','"'))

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

test('Supplementary teletrial evidence is separately downloadable with dated case provenance',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#data-library',signedIn:false,viewport:{width:320,height:740}})
  await p.context().route('**/*.js',r=>r.abort())
  await p.reload()
  await p.press('#data-library nav a[href="#data-library-teletrial-networks-json"]','Enter')
  await p.waitForURL('**/#data-library-teletrial-networks-json')
  const row=p.locator('#data-library-teletrial-networks-json')
  assert.match(await row.innerText(),/6 GI Cancer Trials study examples/)
  assert.match(await row.innerText(),/18 published primary-to-satellite relationships; plus 1 separate historical finder case/)
  assert.match(await row.innerText(),/not a site verification date/)
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await row.locator('summary').press('Space')
  assert.match(await row.locator('dl').innerText(),/30 Jul 2025; source read 25 Dec 2026/)
  assert.equal(await row.getByRole('link',{name:'SOCRATES HCC case'}).getAttribute('href'),'https://trialwise.com.au/liver-cancer-clinical-trials/#socrates-teletrial')
  assert.equal(await row.locator('a[download]').getAttribute('href'),'../cancer-trial-hospitals/teletrial-networks.json')
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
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
  await p.press('#data-library nav a[href="#compare-states"]','Enter')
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

test('Alternative second locations preserve the first state, type and separate travel plan',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#compare-states',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#state-tool')
  const url=p.url(),requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.selectOption('#home-state',{label:'WA'})
  await p.selectOption('#state-second','QLD')
  await p.selectOption('#state-cancer','Pancreatic cancer')
  const options=p.locator('.state-options button')
  assert.deepEqual(await options.locator('strong').allTextContents(),['SA · 1 study','VIC · 1 study'])
  assert.deepEqual(await options.locator('span').allTextContents(),['0 also in NSW · 1 extra','0 also in NSW · 1 extra'])
  assert.ok(await p.isHidden('#state-export'))
  await p.press('#state-cancer','Tab')
  assert.ok(await options.first().evaluate(b=>b===document.activeElement && b.offsetHeight>=44))
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.keyboard.press('Enter')
  assert.ok(await p.isVisible('#state-total:focus'))
  assert.equal(await p.inputValue('#state-first'),'NSW')
  assert.equal(await p.inputValue('#state-second'),'SA')
  assert.equal(await p.inputValue('#state-cancer'),'Pancreatic cancer')
  assert.equal(await p.innerText('#home-state option:checked'),'WA')
  assert.equal(await p.innerText('#state-groups summary'),'SA only (1)')
  const [file]=await Promise.all([p.waitForEvent('download'),p.press('#state-export','Enter')])
  const lines=(await readFile(await file.path(),'utf8')).trim().split('\r\n')
  assert.equal(lines.length,2)
  assert.match(lines[0],/"NSW_listed","SA_listed"/)
  assert.match(lines[1],/^"NCT07555587","Pancreatic cancer","0","1",/)
  assert.deepEqual(parseComparisonRow(lines[1]).slice(7,10),['Unconfirmed','','https://trialwise.com.au/cancer-trial-hospitals/#sa-nct07555587'])
  await p.press('.state-undo','Space')
  assert.equal(await p.inputValue('#state-second'),'QLD')
  assert.ok(await p.isHidden('#state-export'))
  assert.ok(await p.isVisible('#state-total:focus'))
  await p.selectOption('#state-first','VIC')
  assert.deepEqual(await options.locator('strong').allTextContents(),['SA · 1 study'])
  await options.first().press('Enter')
  assert.equal(await p.inputValue('#state-first'),'VIC')
  assert.match(await p.innerText('#state-total'),/2 distinct studies across VIC and SA/)
  await p.selectOption('#state-cancer','')
  assert.equal(await p.locator('.state-undo').count(),0)
  await p.selectOption('#state-first','NSW')
  await p.selectOption('#state-second','NT')
  const vic=options.filter({hasText:'VIC'})
  assert.equal(await vic.getAttribute('aria-label'),'VIC · 22 studies · 12 also in NSW · 10 extra · Replace NT and keep NSW')
  assert.equal(await options.filter({hasText:'ACT'}).locator('span').textContent(),'2 also in NSW · 0 extra')
  await p.selectOption('#state-cancer','Breast cancer')
  assert.equal(await vic.locator('span').textContent(),'1 also in NSW · 1 extra')
  await vic.press('Enter')
  assert.deepEqual(await p.locator('#state-groups summary').allTextContents(),['Both locations (1)','VIC only (1)'])
  await p.press('.state-undo','Space')
  assert.equal(await vic.locator('span').textContent(),'1 also in NSW · 1 extra')
  assert.equal(p.url(),url)
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(requests,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('An empty first location can be replaced without moving the second or changing the travel plan',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#compare-states',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#state-tool')
  const url=p.url(),requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.selectOption('#home-state',{label:'WA'})
  await p.selectOption('#state-first','NT')
  await p.selectOption('#state-second','NSW')
  await p.selectOption('#state-cancer','Breast cancer')
  const csv=async()=>{
   const [file]=await Promise.all([p.waitForEvent('download'),p.press('#state-export','Enter')])
   return readFile(await file.path(),'utf8')
  }
  const before=await csv()
  assert.match(before,/"NT_listed","NSW_listed"/)
  assert.doesNotMatch(before,/NCT07413939/)
  const options=p.locator('.state-options button')
  assert.deepEqual(await options.locator('strong').allTextContents(),['QLD · 1 study','VIC · 2 studies','WA · 1 study'])
  assert.equal(await options.nth(1).getAttribute('aria-label'),'VIC · 2 studies · 1 also in NSW · 1 extra · Replace NT and keep NSW')
  await p.press('#state-cancer','Tab')
  await p.keyboard.press('Tab')
  assert.ok(await options.nth(1).evaluate(b=>b===document.activeElement && b.offsetHeight>=44))
  await p.keyboard.press('Enter')
  assert.ok(await p.isVisible('#state-total:focus'))
  assert.equal(await p.inputValue('#state-first'),'VIC')
  assert.equal(await p.inputValue('#state-second'),'NSW')
  assert.equal(await p.inputValue('#state-cancer'),'Breast cancer')
  assert.equal(await p.innerText('.state-undo'),'Undo · Back to NT and NSW')
  assert.deepEqual(await p.locator('#state-groups summary').allTextContents(),['Both locations (1)','VIC only (1)'])
  const after=await csv()
  assert.match(after,/"VIC_listed","NSW_listed"/)
  assert.match(after,/"NCT07413939","Breast cancer","1","0"/)
  assert.match(after,/"NCT05866458","Breast cancer","1","1"/)
  await p.press('.state-undo','Space')
  assert.equal(await csv(),before)
  assert.equal(await p.innerText('#home-state option:checked'),'WA')
  assert.equal(await options.count(),3)
  await options.first().press('Enter')
  await p.selectOption('#state-second','QLD')
  assert.equal(await p.locator('.state-undo,.state-options').count(),0)
  assert.ok(await p.isHidden('#state-export'))
  assert.equal(p.url(),url)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('A single finder state shows named hospitals and study sources without hiding them in a comparison',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#compare-states',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#state-tool')
  const url=p.url(), requests=[]
  const studies=(await p.evaluate(async()=> (await (await fetch('../study-index.json')).json()).studies))
    .filter(r=>r.cancer==='Leukaemia').sort((a,b)=>a.id.localeCompare(b.id))
  assert.equal(studies.length,2)
  p.on('request',r=>requests.push(r.url()))
  await p.selectOption('#home-state',{label:'WA'})
  await p.selectOption('#state-cancer','Leukaemia')
  const rows=p.locator('#state-groups dd:visible')
  assert.equal(await rows.count(),2)
  assert.match(await p.innerText('#state-total'),/2 studies with selected hospitals in VIC. No finder listings in NSW\./)
  assert.match(await p.innerText('#state-groups'),/may list more locations/)
  assert.equal(await p.locator('#state-groups details,.state-options').count(),0)
  for(const [i,r] of studies.entries()){
   const row=rows.nth(i), text=await row.innerText()
   for(const site of r.sites)assert.ok(text.includes(site.name))
   assert.ok(text.includes(r.studyStatus))
   assert.equal(await row.locator('a').count(),2)
   assert.equal(await row.locator('a').first().evaluate(a=>a.hash),new URL(r.sites[0].directoryURL).hash)
   assert.equal(await row.locator('a').last().getAttribute('href'),r.sourceURL)
   assert.equal(await row.locator('a').last().getAttribute('rel'),'noreferrer')
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  const [file]=await Promise.all([p.waitForEvent('download'),p.press('#state-export','Enter')])
  const csv=await readFile(await file.path(),'utf8')
  assert.equal(csv.match(/"Leukaemia","0","1",/g).length,2)
  assert.equal(csv.match(/"Unconfirmed"/g).length,2)
  await p.selectOption('#state-second','QLD')
  assert.match(await p.innerText('#state-total'),/No finder listings in NSW or QLD/)
  assert.ok(await p.isHidden('#state-export'))
  await p.press('.state-options button','Enter')
  assert.ok(await p.isVisible('#state-total:focus'))
  assert.equal(await rows.count(),2)
  await p.press('.state-undo','Space')
  assert.equal(await p.inputValue('#state-second'),'QLD')
  await p.selectOption('#state-first','VIC')
  assert.match(await p.innerText('#state-total'),/No finder listings in QLD/)
  assert.equal(await p.innerText('#home-state option:checked'),'WA')
  assert.match(await p.innerText('#count'),/26 studies/)
  await p.press('#state-cancer','Tab')
  await p.keyboard.press('Tab')
  const link=rows.first().locator('a').first()
  assert.ok(await link.evaluate(a=>a===document.activeElement && a.offsetHeight>=44))
  assert.equal(p.url(),url)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await link.press('Enter')
  const target=new URL(studies[0].sites[0].directoryURL).hash
  await p.waitForURL('**/cancer-trial-hospitals/'+target)
  assert.ok(await p.isVisible(target))
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Saved comparison links open the exact study in each listed state',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#compare-states',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#state-tool')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  const download=async()=>{
   const [file]=await Promise.all([p.waitForEvent('download'),p.press('#state-export','Enter')])
   return (await readFile(await file.path(),'utf8')).trim().split('\r\n')
  }
  const directory='https://trialwise.com.au/cancer-trial-hospitals/#'
  const [header,...rows]=await download()
  assert.deepEqual(parseComparisonRow(header).slice(8,10),['NSW_hospitals_url','VIC_hospitals_url'])
  const prostate=rows.find(row=>row.startsWith('"ANZUP 2205",'))
  const nsw=directory+'nsw-anzup-2205'
  assert.ok(prostate.includes('"'+nsw+'"'))
  await p.selectOption('#state-cancer','Breast cancer')
  await p.selectOption('#state-first','VIC')
  await p.selectOption('#state-second','NSW')
  const [reversed,shared,single]=await download()
  assert.deepEqual(parseComparisonRow(reversed).slice(8,10),['VIC_hospitals_url','NSW_hospitals_url'])
  assert.deepEqual(parseComparisonRow(shared).slice(8,10),[directory+'vic-nct05866458',directory+'nsw-nct05866458'])
  assert.deepEqual(parseComparisonRow(single).slice(8,10),[directory+'vic-nct07413939',''])
  assert.deepEqual(parseComparisonRow(single).slice(13),[
   'Selected finder listing in VIC; confirm local openings with the study team.',
   'No selected finder listing in NSW; the study source may list other hospitals.',
   'https://trialwise.com.au/australian-clinical-trials-report/#compare-states'
  ])
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  // Reopen the saved URL under the test server's Pages base after leaving the comparison.
  const saved=new URL(prostate.split('"').find(value=>value.startsWith(directory)))
  await p.goto(new URL('..'+saved.pathname+saved.hash,p.url()).href)
  const card=p.locator(saved.hash)
  assert.ok(await card.isVisible())
  assert.match(await card.innerText(),/Westmead Hospital.*ANZUP 2205/s)
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Comparison CSV preserves study fields and explains blank hospital links in each state',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#compare-states',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#state-tool')
  const records=await p.evaluate(async()=> (await (await fetch('../study-index.json')).json()).studies.map(r=>({
   id:r.id,title:window.studyBrief.title(r),name:r.name,url:r.citationURL,source:r.sourceURL,
   states:[...new Set(r.sites.map(s=>s.state))],sites:r.sites,status:r.studyStatus,checked:r.listingChecked
  })))
  const found=new Set(), requests=[]
  const comparison=await p.evaluate(async()=> (await (await fetch('data-library.json')).json()).finderCounts.comparison)
  assert.match(comparison.exportFields['<state>_hospitals_note'],/no listing in this finder selection, not no hospitals/)
  assert.match(comparison.exportFields.comparison_url,/separate from the dated map sample/)
  p.on('request',r=>requests.push(r.url()))
  // Read the actual blob and filename handed to the download link. Browsers may
  // suppress repeated automatic file downloads; the preceding tests still check
  // real keyboard-triggered downloads for individual and reversed state pairs.
  const csv=async()=>{
   await p.evaluate(()=>{
    const create=URL.createObjectURL, click=HTMLAnchorElement.prototype.click
    let output=null
    URL.createObjectURL=function(blob){
     const href=create.call(URL,blob)
     if(blob.type==='text/csv;charset=utf-8')output={blob,href}
     return href
    }
    HTMLAnchorElement.prototype.click=function(){
     if(output?.href===this.href && this.download.startsWith('trialwise-finder-')){
      output.filename=this.download
      return
     }
     return click.call(this)
    }
    window.__readComparison=async()=>output?.filename
     ? {text:await output.blob.text(),filename:output.filename}
     : null
    window.__restoreComparison=()=>{
     URL.createObjectURL=create
     HTMLAnchorElement.prototype.click=click
     delete window.__readComparison
     delete window.__restoreComparison
    }
   })
   try{
    await p.press('#state-export','Enter')
    const result=await p.evaluate(()=>window.__readComparison())
    assert.ok(result,'Keyboard activation must create and click a CSV download link')
    assert.equal(result.filename,'trialwise-finder-'+await p.inputValue('#state-first')+'-'+await p.inputValue('#state-second')+'.csv')
    return result.text
   }finally{await p.evaluate(()=>window.__restoreComparison())}
  }
  // Keep the existing 13 CSV columns in place. Exercise all 28 jurisdiction pairs.
  const states=['ACT','NSW','NT','QLD','SA','TAS','VIC','WA']
  let blank=0, listed=0
  for(const [first,second] of states.flatMap((state,i)=>states.slice(i+1).map(other=>[state,other]))){
   await p.selectOption('#state-first',first)
   await p.selectOption('#state-second',second)
   const expected=records.filter(r=>r.states.includes(first)||r.states.includes(second))
   if(!expected.length){
    assert.ok(await p.isHidden('#state-export'))
    continue
   }
   const [header,...lines]=(await csv()).trimEnd().split('\r\n').map(parseComparisonRow)
   assert.deepEqual(header,['study_id','cancer',first+'_listed',second+'_listed','study_status',
    'listing_checked','source','local_places',first+'_hospitals_url',second+'_hospitals_url',
    'study_title','study_name','study_summary_url',first+'_hospitals_note',second+'_hospitals_note','comparison_url'])
   assert.equal(lines.length,expected.length)
   for(const fields of lines){
    const [id]=fields
    const r=expected.find(r=>r.id===id)
    assert.ok(r,id)
    assert.equal(fields.length,header.length)
    assert.deepEqual(fields.slice(10,13),[r.title,r.name,r.url])
    assert.deepEqual(fields.slice(4,8),[r.status,r.checked,r.source,'Unconfirmed'])
    for (const [i,state] of [first,second].entries()){
     const site=r.sites.find(s=>s.state===state)
     assert.equal(fields[2+i],site?'1':'0')
     assert.equal(fields[8+i],site?.directoryURL||'')
     assert.equal(fields[13+i],site
      ? 'Selected finder listing in '+state+'; confirm local openings with the study team.'
      : 'No selected finder listing in '+state+'; the study source may list other hospitals.')
     if(site)listed++;else blank++
    }
    assert.equal(fields[15],comparison.citationURL)
    found.add(id)
   }
  }
  assert.equal(found.size,records.length)
  assert.ok(blank>0 && listed>0)
  await p.selectOption('#state-first','NSW')
  await p.selectOption('#state-second','VIC')
  await p.selectOption('#state-cancer','Breast cancer')
  const exported=await csv()
  const line=exported.split('\r\n').find(row=>row.includes('Comparing medicines for advanced breast cancer'))
  assert.ok(line.includes('"NCT07413939"')&&line.includes('"BREnnA"'))
  assert.equal(await p.locator('#state-groups dt a').filter({hasText:'Comparing medicines for advanced breast cancer'}).getAttribute('href'),'../breast-cancer-clinical-trials/#nct07413939')
  for(const width of [320,390,768,1280]){
   await p.setViewportSize({width,height:740})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
  // If the optional reading aids fail to load, export the name used on screen.
  await p.context().route('**/study-briefs.js',r=>r.abort())
  await p.reload()
  await p.waitForSelector('#state-tool')
  await p.selectOption('#state-cancer','Breast cancer')
  assert.match(await csv(),/"BREnnA","BREnnA","https:\/\/trialwise.com.au\/breast-cancer-clinical-trials\/#nct07413939"/)
 }finally{await browser.close()}
})

test('Victorian finder-only records link to selected hospitals and study sources at four widths',async()=>{
 const browser=await launch()
 try{
  for(const width of [320,390,768,1280]){
   const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#vic-finder-only',signedIn:false,viewport:{width,height:800}})
   await p.waitForSelector('#chooser')
   const panel=p.locator('#vic-finder-only')
   const data=await p.evaluate(async()=> (await (await fetch('data-library.json')).json()).sampleOverlap)
   assert.ok(await panel.isVisible())
   const requests=[]
   p.on('request',r=>requests.push(r.url()))
   const rows=panel.locator('li')
   assert.equal(await rows.count(),data.victoriaFinderOnly.length)
   for(const [i,study] of data.victoriaFinderOnly.entries()){
    const row=rows.nth(i)
    assert.ok((await row.innerText()).includes(study.studyStatus))
    assert.ok((await row.innerText()).includes(study.hospitals.join(', ')))
    assert.deepEqual(await row.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),[
      '../'+study.directoryURL.replace('https://trialwise.com.au/',''),
      '../'+study.summaryURL.replace('https://trialwise.com.au/',''),
      study.source
    ])
    await row.locator('a').first().focus()
    assert.ok(await row.locator('a').first().evaluate(a=>a===document.activeElement))
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   assert.deepEqual(requests,[])
   assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
   for(const [i,study] of data.victoriaFinderOnly.entries()){
    await rows.nth(i).getByRole('link',{name:'Victorian hospital listing'}).press('Enter')
    await p.waitForURL('**/'+study.directoryURL.replace('https://trialwise.com.au/',''))
    assert.ok(await p.locator('#'+study.directoryURL.split('#')[1]).isVisible())
    await p.goBack()
    assert.ok(await panel.isVisible())
   }
   await p.context().route('**/*.js',r=>r.abort())
   await p.reload()
   if(!await panel.isVisible()) await p.locator('#map-and-finder summary').press('Enter')
   await p.locator('#map-and-finder a[href="#vic-finder-only"]').press('Enter')
   assert.equal(await panel.locator('li:visible').count(),data.victoriaFinderOnly.length)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   assert.deepEqual(p.reg.external,[])
   assert.deepEqual(p.errors,[])
   await p.context().close()
  }
 }finally{await browser.close()}
})

test('NSW map-only records retain distinct source routes and accessible finder links',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#nsw-map-only',signedIn:false,viewport:{width:320,height:800}})
  await p.waitForSelector('#chooser')
  const panel=p.locator('#nsw-map-only')
  const data=await p.evaluate(async()=> (await (await fetch('data-library.json')).json()).sampleOverlap)
  assert.ok(await panel.isVisible())
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  const rows=panel.locator('li')
  assert.equal(await rows.count(),data.newSouthWalesMapOnly.length)
  for(const [i,study] of data.newSouthWalesMapOnly.entries()){
   const row=rows.nth(i)
   const links=study.finderListings.map(r=>'../'+r.directoryURL.replace('https://trialwise.com.au/',''))
   const extra=study.finderSources.filter(u=>u!==study.mapSource)
   assert.ok((await row.innerText()).includes(study.localities.join(', ')))
   assert.deepEqual(await row.locator('a').evaluateAll(items=>items.map(a=>a.getAttribute('href'))),[
    ...links,study.mapSource,...extra
   ])
   for(const link of await row.locator('a').all()){
    await link.focus()
    assert.ok(await link.evaluate(a=>a===document.activeElement))
   }
  }
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  for(const width of [320,390,768,1280]){
   await p.setViewportSize({width,height:800})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await p.setViewportSize({width:320,height:800})
  for(const [i,study] of data.newSouthWalesMapOnly.entries()){
   for(const listing of study.finderListings){
    const link=rows.nth(i).getByRole('link',{name:listing.state+' hospital listing for '+study.studyId})
    await link.press('Enter')
    await p.waitForURL('**/'+listing.directoryURL.replace('https://trialwise.com.au/',''))
    assert.ok(await p.locator('#'+listing.directoryURL.split('#')[1]).isVisible())
    await p.goBack()
    assert.ok(await panel.isVisible())
   }
  }
  await p.context().route('**/*.js',r=>r.abort())
  await p.reload()
  if(!await panel.isVisible())await p.locator('#map-and-finder summary').press('Enter')
  await p.locator('#map-and-finder a[href="#nsw-map-only"]').press('Enter')
  assert.equal(await panel.locator('li:visible').count(),data.newSouthWalesMapOnly.length)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(p.reg.external,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('NSW finder-only records keep original study routes accessible at four widths',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#nsw-finder-only',signedIn:false,viewport:{width:320,height:800}})
  await p.waitForSelector('#chooser')
  const panel=p.locator('#nsw-finder-only')
  const data=await p.evaluate(async()=> (await (await fetch('data-library.json')).json()).sampleOverlap)
  assert.ok(await panel.isVisible())
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  const rows=panel.locator('li')
  assert.equal(await rows.count(),3)
  for(const [i,study] of data.newSouthWalesFinderOnly.entries()){
   const row=rows.nth(i)
   assert.ok((await row.innerText()).includes(study.studyStatus))
   assert.ok((await row.innerText()).includes(study.hospitals.join(', ')))
   assert.ok((await row.innerText()).includes('No matching ID in the full map sample'))
   assert.deepEqual(await row.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),[
    '../'+study.directoryURL.replace('https://trialwise.com.au/',''),
    '../'+study.summaryURL.replace('https://trialwise.com.au/',''),
    study.source
   ])
   for(const link of await row.locator('a').all()){
    await link.focus()
    assert.ok(await link.evaluate(a=>a===document.activeElement))
    assert.ok((await link.boundingBox()).height>=44)
   }
  }
  for(const width of [320,390,768,1280]){
   await p.setViewportSize({width,height:800})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await p.setViewportSize({width:320,height:800})
  for(const [i,study] of data.newSouthWalesFinderOnly.entries()){
   for(const [label,url] of [['NSW hospital listing',study.directoryURL],['Study summary',study.summaryURL]]){
    await rows.nth(i).getByRole('link',{name:label,exact:true}).press('Enter')
    await p.waitForURL('**/'+url.replace('https://trialwise.com.au/',''))
    assert.ok(await p.locator('#'+url.split('#')[1]).isVisible())
    await p.goBack()
    assert.ok(await panel.isVisible())
   }
  }
  await p.context().route('**/*.js',r=>r.abort())
  await p.reload()
  if(!await panel.isVisible())await p.locator('#map-and-finder summary').press('Enter')
  await p.locator('#map-and-finder a[href="#nsw-finder-only"]').press('Enter')
  assert.equal(await panel.locator('li:visible').count(),3)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(p.reg.external,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Queensland finder-only comparison keeps all four dated source routes accessible on mobile and without scripts',async()=>{
 const browser=await launch()
 try{
  const entry='australian-clinical-trials-report/'
  const p=await openPage(browser,{entry,hash:'#qld-finder-only',signedIn:false,viewport:{width:320,height:800}})
  await p.waitForSelector('#chooser')
  const panel=p.locator('#qld-finder-only')
  const data=await p.evaluate(async()=> (await (await fetch('data-library.json')).json()).sampleOverlap)
  await panel.waitFor({state:'visible'})
  const rows=panel.locator('li')
  assert.equal(await rows.count(),4)
  assert.equal(data.queenslandFinderOnly.length,4)
  assert.match(await panel.innerText(),/All 4 have no matching ID anywhere in the map/)
  assert.match(await panel.innerText(),/not a new check of recruitment or eligibility/)
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  for(const [i,study] of data.queenslandFinderOnly.entries()){
   const row=rows.nth(i)
   const content=await row.innerText()
   assert.ok(content.includes(study.studyId))
   assert.ok(content.includes(study.studyStatus))
   assert.ok(content.includes(study.hospitals.join(', ')))
   assert.ok(content.includes('No matching ID in the full map sample'))
   assert.deepEqual(await row.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),[
    '../'+study.directoryURL.replace('https://trialwise.com.au/',''),
    '../'+study.summaryURL.replace('https://trialwise.com.au/',''),
    study.source
   ])
   for(const link of await row.locator('a').all()){
    await link.focus()
    assert.ok(await link.evaluate(a=>a===document.activeElement))
    assert.ok((await link.boundingBox()).height>=44)
   }
  }
  for(const width of [320,390,768,1280]){
   await p.setViewportSize({width,height:800})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  assert.ok(await panel.getByRole('link',{name:"ANZUP's general contact page"}).isVisible())
  assert.ok(await panel.getByRole('link',{name:'Breast Cancer Trials website'}).isVisible())
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  await p.setViewportSize({width:320,height:800})
  for(const [i,study] of data.queenslandFinderOnly.entries()){
   for(const [label,url] of [['Queensland hospital listing',study.directoryURL],['Study summary',study.summaryURL]]){
    await rows.nth(i).getByRole('link',{name:label,exact:true}).press('Enter')
    await p.waitForURL('**/'+url.replace('https://trialwise.com.au/',''))
    await p.locator('#'+url.split('#')[1]).waitFor({state:'visible'})
    await p.goBack()
    await panel.waitFor({state:'visible'})
   }
  }
  // Fresh, script-free navigation from a different document, not a same-hash reload.
  await p.context().route('**/*.js',r=>r.abort())
  await p.goto(BASE+'cancer-clinical-trials/')
  await p.goto(BASE+entry+'#qld-finder-only')
  if(!await panel.isVisible())await p.locator('#map-and-finder summary').press('Enter')
  await p.locator('#map-and-finder a[href="#qld-finder-only"]').press('Enter')
  assert.equal(await panel.locator('li:visible').count(),4)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  assert.deepEqual(p.reg.external,[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
