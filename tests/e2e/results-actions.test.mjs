import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage,BASE} from './harness.mjs'

for(const entry of ['','find-trials/','find-trials/#guided']){
 test('Result actions show more, widen explicitly and keep saves separate on /'+entry,async()=>{
  const b=await launch()
  try{
   const p=await openPage(b,{entry:entry.split('#')[0],hash:entry.includes('#')?'#guided':'',signedIn:false,viewport:{width:375,height:800}})
   const type=entry?'#cancer':'#pick', state=entry?'#state':'#region'
   if(!entry)await p.click('#quick-find button')
   if(entry.includes('#'))await p.press('#guide-skip','Enter')
   const buttons=p.locator('.find-more')
   const cards=p.locator('.study-choices')
   await buttons.first().waitFor()
   assert.equal(await buttons.count(),1)
   assert.equal(await cards.count(),3)
   assert.equal(await buttons.innerText(),'Show more studies')
   await buttons.first().press('Enter')
   assert.equal(await cards.count(),6)
   assert.ok(await p.evaluate(()=>document.activeElement===document.querySelectorAll('.study-choices')[3].closest('article').querySelector('h3')))
   await p.selectOption(type,{label:'Breast cancer'})
   await p.selectOption(state,'NSW')
   if(!entry)await p.click('#quick-find button')
   await buttons.first().waitFor()
   assert.equal(await buttons.count(),1)
   assert.deepEqual(await p.locator('.study-choices button').allTextContents(),['View study','Save study'])
   assert.equal(await buttons.innerText(),'Find more results')
   assert.equal(await p.inputValue(state),'NSW')
   await p.press('.widen','Enter')
   assert.equal(await p.inputValue(state),'')
   assert.equal(await cards.count(),2)
   assert.equal(await p.locator('.more-paths').count(),0)
   assert.equal(p.url(),BASE+entry)
   await buttons.press('Space')
   await p.waitForSelector('#guide-question')
   assert.equal(await p.innerText('#guide-question'),'Which cancer are you looking for?')
   assert.ok(await p.evaluate(()=>document.activeElement.id==='guide-question'))
   assert.ok(await p.isHidden('#results'))
   assert.equal(p.url(),BASE+(entry||'find-trials/#guided'))
   if(entry){
    assert.equal(await p.inputValue('#cancer'),'Breast cancer')
    await p.press('#guide-skip','Enter')
    assert.equal(await cards.count(),2)
    await p.press('.refine-results','Enter')
    assert.equal(await p.locator('.answer-options button:visible').count(),3)
   }
   assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
   assert.deepEqual(p.errors,[])
  }finally{await b.close()}
 })
}
