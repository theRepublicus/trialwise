import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage,BASE} from './harness.mjs'

for(const entry of ['','find-trials/']){
 test('Result actions show more, widen explicitly and keep saves separate on /'+entry,async()=>{
  const b=await launch()
  try{
   const p=await openPage(b,{entry,hash:'',signedIn:false,viewport:{width:375,height:800}})
   const type=entry?'#cancer':'#pick', state=entry?'#state':'#region'
   if(!entry)await p.click('#quick-find button')
   const buttons=p.locator('.find-more')
   await buttons.nth(5).press('Enter')
   assert.equal(await buttons.count(),12)
   await p.selectOption(type,{label:'Breast cancer'})
   await p.selectOption(state,'NSW')
   if(!entry)await p.click('#quick-find button')
   await buttons.first().waitFor()
   assert.equal(await buttons.count(),1)
   assert.deepEqual(await p.locator('.study-choices button').allTextContents(),['Find more results','Save study'])
   await buttons.first().press('Enter')
   assert.equal(await p.inputValue(state),'NSW')
   await p.press('.widen','Enter')
   assert.equal(await p.inputValue(state),'')
   assert.equal(await buttons.count(),2)
   await buttons.first().press('Enter')
   assert.ok(await p.evaluate(()=>document.activeElement===document.querySelectorAll('.study-choices')[1].closest('article').querySelector('h3')))
   await buttons.last().press('Space')
   assert.equal(await p.locator('.more-paths a').getAttribute('href'),'https://www.anzctr.org.au/TrialSearch.aspx')
   assert.equal(p.url(),BASE+entry)
   assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
   assert.deepEqual(p.errors,[])
  }finally{await b.close()}
 })
}
