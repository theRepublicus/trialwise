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
