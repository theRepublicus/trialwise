import test from 'node:test'
import assert from 'node:assert/strict'
import { launch,openPage } from './harness.mjs'
test('Area explorer counts each registry ID once, keeps area choices local and links to sources',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#areas',signedIn:false,viewport:{width:320,height:800}})
  await p.waitForSelector('#area-picker')
  const {locations,studies}=await p.evaluate(()=>JSON.parse(document.getElementById('dataset').textContent))
  assert.match(await p.innerText('#area-scope'),/0 of 215 location rows.*16 of 215/)
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  const names=[...new Set(locations.map(r=>r[2]))]
  assert.equal(await p.locator('#area-one option').count(),names.length)
  for(const [i,a] of names.entries()){
    const b=names[(i+1)%names.length]
    await p.selectOption('#area-one',a)
    await p.selectOption('#area-two',b)
    const rows=locations.filter(r=>[a,b].includes(r[2]))
    const expected=[...new Set(rows.map(r=>r[0]))].map(id=>studies[id].source).sort()
    const actual=await p.locator('#area-lists a').evaluateAll(links=>links.map(link=>link.getAttribute('href')).sort())
    assert.deepEqual(actual,expected)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await p.selectOption('#area-one','Sydney')
  await p.selectOption('#area-two','Melbourne')
  await p.selectOption('#area-cancer','Brain cancer')
  await p.locator('#area-lists summary').first().press('Enter')
  assert.ok(await p.locator('#area-lists details[open] a').first().isVisible())
  assert.deepEqual((await p.locator('#area-lists a').evaluateAll(links=>links.map(a=>a.href).sort())),
    [...new Set(locations.filter(r=>['Sydney','Melbourne'].includes(r[2])&&studies[r[0]].cancer==='Brain cancer').map(r=>studies[r[0]].source))].sort())
  await p.selectOption('#area-two','Sydney')
  assert.equal(await p.locator('#area-lists a').count(),0)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Print the selected areas with each source once, then restore the report',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#areas',signedIn:false,viewport:{width:320,height:800}})
  const button=p.locator('#print-areas'),sheet=p.locator('#area-sheet')
  await button.waitFor()
  const {locations,studies}=await p.evaluate(()=>JSON.parse(document.getElementById('dataset').textContent))
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  for(const [a,b,cancer] of [['Sydney','Melbourne',''],['Sydney','Melbourne','Brain cancer'],['Darwin','Sydney','Brain cancer']]){
   await p.selectOption('#area-one',a)
   await p.selectOption('#area-two',b)
   await p.selectOption('#area-cancer',cancer)
   const sample=Object.keys(studies).filter(id=>!cancer||studies[id].cancer===cancer)
   const rows=locations.filter(r=>sample.includes(r[0])&&[a,b].includes(r[2]))
   const ids=[...new Set(rows.map(r=>r[0]))]
   const sites=(id,area)=>[...new Set(rows.filter(r=>r[0]===id&&r[2]===area).map(r=>r[5].startsWith('Unnamed site ')?r[5]+' · '+r[3]:r[5]))]
   const shared=ids.filter(id=>sites(id,a).length&&sites(id,b).length)
   await p.locator('#area-lists summary').first().press('Enter')
   await button.press('Enter')
   await p.emulateMedia({media:'print'})
   assert.ok(await sheet.isVisible())
   assert.equal(await p.locator('main>section:visible').count(),1)
   assert.ok(await p.locator('#area-picker').isHidden())
   const text=await sheet.innerText()
   assert.match(text,/19 December 2026/)
   assert.ok(text.includes(cancer||'All cancer categories'))
   assert.ok(text.includes(ids.length+' of '+sample.length+' in this selection · '+shared.length+' listed in both'))
   const records=await sheet.locator('tbody tr').evaluateAll(trs=>trs.map(tr=>{
     const link=tr.querySelector('th a')
     return [link.textContent,link.href,...Array.from(tr.querySelectorAll('td'),td=>Array.from(td.children,div=>div.textContent))]
   }))
   assert.deepEqual(records.sort(),ids.map(id=>[id,studies[id].source,sites(id,a),sites(id,b)]).sort())
   await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')))
   assert.ok(await sheet.isHidden())
   assert.equal(await sheet.locator('tr').count(),0)
   await p.emulateMedia({media:'screen'})
   assert.equal(await p.locator('#area-lists details[open]').count(),1)
   assert.equal(await p.inputValue('#area-cancer'),cancer)
  }
  await p.selectOption('#area-two','Orange')
  assert.ok(await button.isHidden())
  await p.selectOption('#area-two','Darwin')
  assert.ok(await button.isHidden())
  assert.equal(await p.evaluate(()=>window.__printed),3)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Empty comparisons offer only areas with distinct studies in the same category and snapshot',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#areas',signedIn:false,viewport:{width:320,height:800}})
  await p.waitForSelector('#area-picker')
  const {locations,studies}=await p.evaluate(()=>JSON.parse(document.getElementById('dataset').textContent))
  const requests=[],url=p.url()
  p.on('request',r=>requests.push(r.url()))
  const places=[...new Set(locations.map(r=>r[2]))].filter(Boolean).sort()
  const choices=p.locator('.area-alternatives button')
  for(const cancer of new Set(Object.values(studies).map(s=>s.cancer))){
   const rows=locations.filter(r=>studies[r[0]].cancer===cancer)
   const absent=places.filter(area=>!rows.some(r=>r[2]===area))
   if(absent.length<2)continue
   await p.selectOption('#area-one',absent[0])
   await p.selectOption('#area-two',absent[1])
   await p.selectOption('#area-cancer',cancer)
   const expected=places.filter(area=>!absent.includes(area)).map(area=>{
    const sites=rows.filter(r=>r[2]===area)
    const n=new Set(sites.map(r=>r[0])).size
    return area+' · '+sites[0][1]+' · '+n+(n===1?' study':' studies')
   })
   assert.deepEqual(await choices.allTextContents(),expected)
   assert.ok(await p.isHidden('#print-areas'))
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await p.selectOption('#area-one','Darwin')
  await p.selectOption('#area-two','Orange')
  await p.selectOption('#area-cancer','Brain cancer')
  await choices.filter({hasText:'Sydney'}).press('Enter')
  assert.ok(await p.isVisible('#print-areas'))
  assert.equal(await p.evaluate(()=>document.activeElement.id),'area-summary')
  assert.equal(await p.inputValue('#area-one'),'Darwin')
  assert.equal(await p.inputValue('#area-two'),'Sydney')
  assert.equal(await p.inputValue('#area-cancer'),'Brain cancer')
  assert.deepEqual(await p.locator('#area-lists h3').allTextContents(),['Sydney listings (2)'])
  await p.selectOption('#area-one','Sydney')
  await p.selectOption('#area-two','Darwin')
  assert.deepEqual(await p.locator('#area-lists h3').allTextContents(),['Sydney listings (2)'])
  const sources=locations.filter(r=>r[2]==='Sydney'&&studies[r[0]].cancer==='Brain cancer').map(r=>studies[r[0]].source)
  assert.deepEqual(await p.locator('#area-lists a').evaluateAll(a=>a.map(l=>l.href).sort()),[...new Set(sources)].sort())
  await p.selectOption('#area-two','Sydney')
  assert.equal(await choices.count(),0)
  assert.equal(p.url(),url)
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('A numbered site links to its suburb and keeps that suburb in comparisons',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#map',signedIn:false,viewport:{width:320,height:740}})
  await p.waitForSelector('#chooser')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  const link=p.locator('#results a[href="#unnamed-sites"]')
  await p.fill('#query','NCT07221357')
  assert.equal(await link.count(),0)
  await p.fill('#query','NCT06921837')
  assert.equal(await p.locator('#results li').count(),5)
  await link.press('Enter')
  await p.waitForSelector('#unnamed-sites[open] table')
  assert.equal(await p.locator('#unnamed-sites tbody tr').count(),5)
  await p.fill('#query','Birtinya')
  await p.press('#unnamed-sites [data-id]','Enter')
  assert.equal(await p.inputValue('#query'),'NCT06921837')
  assert.equal(await p.locator('#results li').count(),5)
  assert.equal(await p.evaluate(()=>document.activeElement.id),'count')
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.selectOption('#area-cancer','Stomach cancer')
  for(const [i,suburb] of ['Birtinya','Darlinghurst','Heidelberg','Clayton','Westmead'].entries()){
   await p.fill('#query',suburb)
   if(await p.isVisible('#more'))await p.press('#more','Enter')
   assert.equal(await link.count(),1)
   await p.selectOption('#area-two',i===0?'Sunshine Coast':'Melbourne')
   const label='Unnamed site '+(i+1)+' · '+suburb
   assert.ok((await p.locator('#area-lists li').allTextContents()).includes(label))
  }
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
