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
    assert.equal(await p.locator('.search-reason').count(),0)
    assert.equal(await p.textContent('#guide-skip'),'See all trials')
    assert.doesNotMatch(await p.textContent('form'),/Your choices stay on this page/)
    for (const [name,count] of Object.entries({'Breast cancer':3,'Brain cancer':4,'Lung cancer':4,'Bowel cancer':3,'Ovarian cancer':4,'Prostate cancer':3,Melanoma:3,
      'Cervical cancer':2,'Kidney cancer':2,Leukaemia:2,'Liver cancer':2,Lymphoma:2,
      'Multiple myeloma':2,'Pancreatic cancer':2,'Skin cancer':2,'Stomach cancer':2})) {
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
    await p.getByRole('button',{name:'← Back',exact:true}).press('Enter')
    await answer('Yes')
    await answer('No')
    await answer('I’m not sure')
    assert.equal(await p.locator('.search-reason.highlighted').count(),2)
    assert.equal(await p.locator('.search-reason').filter({hasText:'HER2'}).count(),1)
    assert.doesNotMatch(await p.innerText('#results'),/Related topics: Previous treatment/)
    await p.getByText('Show only these topics',{exact:true}).press('Enter')
    assert.equal(await p.innerText('#count'),'1 study')
    assert.match(await p.innerText('#results'),/Comparing medicines for advanced breast cancer/)
    assert.match(await p.textContent('#results'),/BREnnA/)
    await p.getByText('Show all 2 studies',{exact:true}).press('Enter')
    await p.locator('.revise').first().press('Enter')
    await answer('No')
    assert.equal(await p.locator('.topic-note').count(),0)
    await p.selectOption('#state','NSW')
    assert.match(await p.innerText('.search-reason'),/👍.*Why you’re seeing this.*Breast cancer · Site listed in NSW/s)
    assert.doesNotMatch(await p.innerText('.search-reason'),/HER2|surgery/)
    assert.equal(await p.locator('.revise').count(),1)
    assert.match(await p.innerText('.revise'),/surgery.*I’m not sure/)
    await p.check('#recruiting')
    assert.ok(await p.isHidden('#topic-tools'))
    assert.match(await p.innerText('#deeper'),/paused/)
    await p.uncheck('#recruiting')
    assert.match(await p.innerText('.revise'),/surgery.*I’m not sure/)
    await p.selectOption('#state','VIC')
    assert.equal(await p.locator('.revise').count(),3)
    await p.getByText('Clear answers',{exact:true}).press('Enter')
    await p.selectOption('#state','NSW')
    await start()
    assert.match(await p.innerText('#deeper h3'),/surgery/)
    await answer('Yes')
    await p.selectOption('#state','VIC')
    await answer('No')
    await answer('No')
    assert.match(await p.locator('.revise').last().innerText(),/surgery.*Yes/)
    await p.selectOption('#state','NT')
    await p.locator('.elsewhere button').filter({hasText:'VIC'}).press('Enter')
    assert.equal(await p.inputValue('#state'),'VIC')
    assert.equal(await p.innerText('#count'),'2 studies')
    assert.match(await p.locator('.revise').last().innerText(),/surgery.*Yes/)
    await choose('Brain cancer')
    await choose('Breast cancer')
    assert.ok(await p.isHidden('#topic-tools'))
    await p.click('[type=reset]')
    await choose('Bowel cancer')
    await start()
    await answer('No')
    await answer('Yes')
    assert.match(await p.innerText('.topic-note'),/no known BRAF/)
    const warned = p.locator('#results article:has(.caution)')
    assert.equal(await warned.locator('.highlighted').count(),0)
    assert.doesNotMatch(await warned.innerText(),/👍/)
    await p.getByText('Clear answers',{exact:true}).press('Enter')
    assert.ok(await p.isHidden('#topic-tools'))
    assert.equal(p.url(),BASE+'find-trials/')
    assert.deepEqual(requests,[])
    assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
    assert.deepEqual(p.errors,[])
  } finally {await browser.close()}
})

test('Flag possible exclusions before recruitment status without dropping or reordering studies',async()=>{
  const browser = await launch()
  try {
    const p = await openPage(browser,{entry:'find-trials/',hash:'',signedIn:false,viewport:{width:320,height:680}})
    await p.waitForSelector('#jump')
    const requests = []
    p.on('request',r=>requests.push(r.url()))
    const sources = () => p.locator('#results .actions a:nth-child(2)').evaluateAll(nodes=>nodes.map(a=>a.href))
    for (const [type,answers,terms,section,ids] of [
      ['Bowel cancer','NYN','BRAF V600E','Key inclusion criteria',[24365]],
      ['Bowel cancer','NNY','MSI / MMR','Key inclusion criteria',[24365]],
      ['Bowel cancer','NYY','BRAF V600E, MSI / MMR','Key inclusion criteria',[24365]],
      ['Lung cancer','NYYN','EGFR, ALK','Key exclusion criteria',[25153,24621]],
      ['Ovarian cancer','YNYN','BRCA','Key exclusion criteria, Part C',[24426]],
      ['Melanoma','NYN','','',[]]
    ]) {
      await p.selectOption('#cancer',{label:type})
      const before = await sources()
      await p.press('.start-topics','Enter')
      for (const a of answers) await p.locator('.answer-options button').nth(a==='Y'?0:1).press('Enter')
      assert.deepEqual(await sources(),before)
      const boxes = p.locator('article .caution')
      assert.equal(await boxes.count(),ids.length)
      assert.equal(await p.locator('#topic-tools .caution-title').count(),Number(!!terms))
      for (const [i,id] of ids.entries()) {
        const box = boxes.nth(i)
        assert.equal(await box.locator('strong').innerText(),'Possible exclusion · '+terms)
        assert.ok(await box.evaluate(node=>node.nextElementSibling.classList.contains('meta')))
        assert.ok((await box.locator('a').innerText()).includes(section))
        assert.equal(await box.locator('a').getAttribute('href'),'https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id='+id+'&isClinicalTrial=True')
        assert.ok(await box.evaluate(node=>node.querySelector('a').href===node.closest('article').querySelector('.actions a:nth-child(2)').href))
      }
      if (type==='Bowel cancer') {
        await p.getByText('Review possible exclusions',{exact:true}).press('Enter')
        assert.equal(await boxes.count(),1)
        await p.getByText('Show all 2 studies',{exact:true}).press('Enter')
        assert.deepEqual(await sources(),before)
      }
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      await p.getByText('Clear answers',{exact:true}).press('Enter')
      assert.equal(await p.locator('.caution-title').count(),0)
    }
    assert.deepEqual(requests,[])
    assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
    assert.deepEqual(p.errors,[])
  } finally {await browser.close()}
})

test('Guided results keep the reasons and cycle through listed sites without extra prompts', async () => {
  const browser = await launch()
  try {
    const p = await openPage(browser,{entry:'find-trials/',hash:'#guided',signedIn:false,viewport:{width:1320,height:900}})
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.selectOption('#cancer',{label:'Brain cancer'})
    await p.press('#guide-next','Enter')
    await p.press('#guide-next','Enter')
    for(let i=0;i<4;i++) await p.locator('.answer-options button').first().press('Enter')
    assert.ok(await p.isHidden('#topic-tools'))
    assert.doesNotMatch(await p.innerText('#results'),/Check with the team/)
    assert.equal(await p.locator('.search-reason').count(),2)
    const card = p.locator('#results article').first()
    const panel = card.locator('.location-panel')
    assert.ok((await panel.boundingBox()).x > (await card.locator('h3').boundingBox()).x)
    assert.ok(await panel.locator('.text').isHidden())
    const names = await card.locator('.study-locations li').allTextContents()
    assert.ok(names.length > 1)
    for(const name of names) {
      assert.equal(await panel.locator('.site-names [aria-hidden=false]').innerText(),name)
      await panel.getByRole('button',{name:'Next location'}).press('Enter')
    }
    await panel.getByRole('button',{name:'Previous location'}).press('Enter')
    assert.equal(await panel.locator('.site-names [aria-hidden=false]').innerText(),names.at(-1))
    await p.selectOption('#state','NSW')
    assert.equal(await panel.locator('button').count(),0)
    assert.doesNotMatch(await panel.innerText(),/VIC|QLD/)
  } finally { await browser.close() }
})
