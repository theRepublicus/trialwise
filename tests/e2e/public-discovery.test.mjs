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
   const multi=expected.filter(id=>new Set(sample.locations.filter(r=>r[0]===id).map(r=>r[1])).size>1).length
   const summary=await p.innerText('#obs-total')
   assert.ok(summary.includes(expected.length===1 ? (multi?'in several states':'in one state') :
     multi+' of '+expected.length+' studies listed sites in more than one state'),summary)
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

test("Postcode search leads to the relevant registry records by area on mobile", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "australian-clinical-trials-report/", hash: "#postcode",
      signedIn: false, viewport: { width: 320, height: 740 } });
    await p.waitForSelector("#chooser");
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    await p.press('#postcode a[href="#area-gaps"]', "Enter");
    await p.waitForURL("**/#area-gaps");
    const cards = p.locator("#area-gaps .gap-areas > div:visible");
    assert.equal(await cards.count(), 7);
    const { studies, locations } = await p.evaluate(() => JSON.parse(document.querySelector("#dataset").textContent));
    for (const card of await cards.all()) {
      const area = (await card.locator("h4").innerText()).split(" · ")[0];
      const local = locations.filter(r => r[2] === area);
      const ids = [...new Set(local.filter(r => !r[4]).map(r => r[0]))].sort();
      assert.deepEqual(await card.locator("a").allTextContents(), ids);
      for (const id of ids) {
        const link = card.getByRole("link", {name: id, exact: true});
        assert.equal(await link.getAttribute("href"), studies[id].source);
        assert.equal(await link.locator("..").locator("small").innerText(),
          local.some(r => r[0] === id && r[4]) ? "Some locations have postcodes" : "No postcode in this area");
      }
    }
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.press("#area-gaps summary", "Space");
    assert.equal(await cards.count(), 0);
    await p.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    assert.equal(await cards.count(), 7);
    await p.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    assert.equal(await cards.count(), 0);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(requests, []);
    await p.reload();
    await p.waitForSelector("#chooser");
    assert.equal(await cards.count(), 7);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("ACT stays over Canberra without obscuring other map filters", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "", hash: "#locations", signedIn: false });
    const act = p.locator('#map-controls [data-code="ACT"]');
    await act.waitFor();
    for (const width of [320, 390, 421, 768, 1280]) {
      await p.setViewportSize({width, height:800});
      // Read all positions in one frame, including during scroll to #locations.
      const [map, pin, ...others] = await act.evaluate(b => {
        const m = b.parentElement;
        return [m, b, ...Array.from(m.children).filter(el => el !== b)]
          .map(el => el.getBoundingClientRect().toJSON());
      });
      // Same Canberra point as the report, on the 812 × 565 Natural Earth SVG.
      const scale = map.width * 1.2 / 812;
      assert.ok(Math.abs(pin.x + pin.width/2 - map.x - 539.5*scale) < 2);
      assert.ok(Math.abs(pin.y + pin.height/2 - map.y - map.height/2 - (404.2-565/2)*scale) < 2);
      for (const r of others) {
        assert.ok(r.x+r.width <= pin.x || pin.x+pin.width <= r.x ||
          r.y+r.height <= pin.y || pin.y+pin.height <= r.y);
      }
      await act.press("Enter");
      assert.equal(await p.inputValue("#region"), "ACT");
      assert.ok(await act.evaluate(b => b === document.activeElement));
      await act.press("Space");
      assert.equal(await p.inputValue("#region"), "");
    }
  } finally { await browser.close(); }
});

test('Full sample study counts stay separate from the selected category and open by citation',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#study-count',signedIn:false,viewport:{width:320,height:740}})
  const panel=p.locator('#study-count')
  await panel.locator('table').waitFor()
  await p.selectOption('#obs-category',{label:'Brain cancer'})
  assert.match(await panel.innerText(),/23 of 26 studies/)
  assert.deepEqual(await panel.locator('tfoot td').allTextContents(),['26','110'])
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await panel.locator('summary').press('Space')
  await p.press('#methods a[href="#study-count"]','Enter')
  assert.ok(await panel.locator('table').isVisible())
  assert.equal(await p.inputValue('#obs-category'),'Brain cancer')
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('Cancer breakdown keeps all categories visible when filtering coverage',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#studies-by-cancer',signedIn:false,viewport:{width:320,height:740}})
  const panel=p.locator('#studies-by-cancer')
  await panel.locator('table').waitFor()
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.selectOption('#obs-category',{label:'Skin cancer'})
  assert.equal(await panel.locator('tbody tr').count(),15)
  assert.deepEqual(await panel.locator('tbody tr').filter({hasText:'Skin cancer'}).locator('td').allTextContents(),['1','1','2'])
  assert.deepEqual(await panel.locator('tfoot td').allTextContents(),['3','23','26'])
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await panel.locator('summary').press('Space')
  await p.press('#methods a[href="#studies-by-cancer"]','Enter')
  assert.ok(await panel.locator('table').isVisible())
  assert.equal(await p.inputValue('#obs-category'),'Skin cancer')
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})

test('NSW and Victoria evidence keeps the dated IDs separate from finder and category filters',async()=>{
 const browser=await launch()
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#nsw-vic-studies',signedIn:false,viewport:{width:320,height:740}})
  const panel=p.locator('#nsw-vic-studies')
  await panel.locator('details summary').waitFor()
  await p.waitForSelector('#state-tool')
  const requests=[]
  p.on('request',r=>requests.push(r.url()))
  await p.selectOption('#obs-category',{label:'Brain cancer'})
  await p.selectOption('#state-second','QLD')
  await panel.locator('details summary').press('Enter')
  const rows=panel.locator('tbody tr')
  assert.equal(await rows.count(),24)
  assert.equal(await rows.filter({hasText:'Both'}).count(),21)
  assert.equal(await rows.filter({hasText:'NSW only'}).count(),2)
  assert.equal(await rows.filter({hasText:'VIC only'}).count(),1)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await panel.locator(':scope > summary').press('Space')
  await p.press('#methods a[href="#nsw-vic-studies"]','Enter')
  assert.ok(await panel.locator('table').isVisible())
  assert.equal(await p.inputValue('#obs-category'),'Brain cancer')
  assert.equal(await p.inputValue('#state-second'),'QLD')
  await panel.locator('a[href="#compare-states"]').press('Enter')
  await p.waitForURL('**/#compare-states')
  assert.equal(await p.inputValue('#state-second'),'QLD')
  assert.deepEqual(requests,[])
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[])
  assert.deepEqual(p.errors,[])
 }finally{await browser.close()}
})
