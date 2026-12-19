import test from "node:test";
import assert from "node:assert/strict";
import { launch, openPage, BASE } from "./harness.mjs";

test("Priority public discovery routes fit mobile and declare canonical URLs", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "", hash: "", signedIn: false, viewport: { width: 360, height: 800 } });
    for (const slug of ["melanoma-clinical-trials", "recurrent-glioblastoma-trials", "interstate-cancer-trials",
      "melanoma-or-skin-cancer-trials", "leukaemia-clinical-trials", "lymphoma-clinical-trials", "concierge"]) {
      await p.goto(BASE + slug + "/");
      assert.equal(await p.locator("h1").count(), 1, slug);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), slug);
      assert.equal(await p.locator("link[rel=canonical]").getAttribute("href"), "https://trialwise.com.au/" + slug + "/");
    }
    assert.match(await p.locator("main").innerText(), /Trialwise Australia’s cancer trial Concierge is coming soon/);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Observatory counts distinct studies per jurisdiction for every category",async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#observatory',signedIn:false,viewport:{width:320,height:720}})
  const sample=await p.evaluate(async()=>await (await fetch('snapshot.json')).json())
  for(const name of ['',...new Set(Object.values(sample.studies).map(s=>s.cancer))]){
   await p.selectOption('#obs-category',{label:name||'All cancer categories'})
   const expected=Object.keys(sample.studies).filter(id=>!name||sample.studies[id].cancer===name)
   const output=await p.locator('#obs-bars> *').evaluateAll(nodes=>nodes.map(n=>[n.querySelector('strong').textContent,n.querySelector('b').textContent,[...n.querySelectorAll('a')].map(a=>a.href)]))
   assert.equal(output.length,8)
   for(const [code,label,links] of output){
    const ids=new Set(sample.locations.filter(r=>r[1]===code&&expected.includes(r[0])).map(r=>r[0]))
    assert.equal(label,ids.size+' / '+expected.length)
    assert.deepEqual(links.sort(),[...ids].map(id=>sample.studies[id].source).sort())
   }
  }
  await p.locator('#obs-bars summary').first().press('Enter')
  assert.ok(await p.locator('#obs-bars details[open] a').first().isVisible())
  assert.ok(await p.locator('#observatory').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test("Home guided search keeps filters local and can widen an empty selection",async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'',hash:'',signedIn:false,viewport:{width:320,height:760}})
  await p.selectOption('#pick','./brain-cancer-clinical-trials/')
  await p.click('#quick-find button')
  await p.click('#guide-links button')
  const dialog=p.locator('.tw-finder')
  await dialog.locator('select').first().selectOption('NT')
  await dialog.locator('select').last().selectOption({index:1})
  await dialog.getByText('Show studies').click()
  await dialog.getByText(/See all Australian/).click()
  assert.equal(await dialog.locator('article').count(),2)
  assert.equal(p.url(),BASE)
  assert.ok(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
  await p.keyboard.press('Escape')
  await dialog.waitFor({state:"detached", timeout:3000})
  assert.equal(await dialog.count(),0)
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test("Postcode gaps stay fixed across chart filters and work by keyboard on mobile", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "australian-clinical-trials-report/", hash: "#postcode",
      signedIn: false, viewport: { width: 320, height: 740 } });
    await p.waitForSelector("#chooser");
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    await p.press('#postcode a[href="#postcode-coverage"]', "Enter");
    await p.waitForURL("**/#postcode-coverage");
    const section = p.locator("#postcode-coverage");
    await section.locator("summary").first().press("Enter");
    assert.equal(await section.locator("tbody tr:visible").count(), 8);
    const table = await section.locator("table").innerText();
    await p.selectOption("#obs-category", {label: "Brain cancer"});
    assert.equal(await section.locator("table").innerText(), table);
    await section.locator("summary").last().press("Space");
    assert.equal(await section.locator("ol li:visible").count(), 3);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(requests, []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});
