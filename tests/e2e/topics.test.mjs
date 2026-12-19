import test from 'node:test'
import assert from 'node:assert/strict'
import {launch,openPage,BASE} from './harness.mjs'

test('Optional study topics stay local and never infer eligibility',async()=>{
  const browser = await launch()
  try {
    const p = await openPage(browser,{entry:'find-trials/',hash:'',signedIn:false,viewport:{width:320,height:740}})
    await p.waitForSelector('#jump')
    const requests = []
    p.on('request',r=>requests.push(r.url()))
    const choose = name => p.selectOption('#cancer',{label:name})
    const answer = name => p.locator('.answer-options').getByRole('button',{name,exact:true}).press('Enter')
    const start = () => p.press('.start-topics','Enter')
    const fits = async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    assert.ok(await p.isHidden('#deeper'))
    for (const [name,count] of Object.entries({'Breast cancer':3,'Brain cancer':4,'Lung cancer':4,'Bowel cancer':3,'Ovarian cancer':4,'Prostate cancer':3,Melanoma:3,
      'Cervical cancer':1,'Kidney cancer':1,Leukaemia:2,'Liver cancer':1,Lymphoma:1,
      'Multiple myeloma':1,'Pancreatic cancer':1,'Skin cancer':1,'Stomach cancer':1})) {
      await choose(name)
      await start()
      for (let i=0;i<count;i++) {
        assert.equal(await p.locator('.answer-options button').count(),3)
        assert.ok(await p.locator('#deeper h3').evaluate(node=>node===document.activeElement))
        await fits()
        await answer('I’m not sure')
      }
      assert.equal(await p.locator('#topic-tools li').count(),count)
      assert.equal(await p.locator('#results article').count(),2)
      assert.equal(await p.locator('.topic-note').count(),0)
      await fits()
    }
    await choose('Breast cancer')
    await start()
    await answer('Yes')
    await p.getByText('← Back',{exact:true}).press('Enter')
    await answer('Yes')
    await answer('No')
    await answer('I’m not sure')
    await p.getByText('Show only these topics',{exact:true}).press('Enter')
    assert.equal(await p.innerText('#count'),'1 study')
    assert.match(await p.innerText('#results'),/BREnnA/)
    await p.getByText('Show all 2 studies',{exact:true}).press('Enter')
    await p.locator('.revise').first().press('Enter')
    await answer('No')
    assert.equal(await p.locator('.topic-note').count(),0)
    await p.selectOption('#state','NSW')
    assert.ok(await p.isHidden('#topic-tools'))
    await start()
    assert.match(await p.innerText('#deeper h3'),/surgery/)
    await p.check('#recruiting')
    assert.ok(await p.isHidden('#deeper'))
    await p.click('[type=reset]')
    await choose('Bowel cancer')
    await start()
    await answer('No')
    await answer('Yes')
    assert.match(await p.innerText('.topic-note'),/no known BRAF/)
    await p.getByText('Clear answers',{exact:true}).press('Enter')
    assert.ok(await p.isHidden('#topic-tools'))
    assert.equal(p.url(),BASE+'find-trials/')
    assert.deepEqual(requests,[])
    assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
    assert.deepEqual(p.errors,[])
  } finally {await browser.close()}
})
