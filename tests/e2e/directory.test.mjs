import test from "node:test";
import assert from "node:assert/strict";
import { launch, openPage, BASE } from "./harness.mjs";

test("Mobile hospital search respects state codes, punctuation and full trial IDs", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "cancer-trial-hospitals/", hash: "",
      signedIn: false, viewport: { width: 360, height: 800 } });
    const { records } = await p.evaluate(async url => (await fetch(url)).json(), BASE + "trial-sites.json");
    const check = async (query, matches) => {
      await p.fill("#find", query);
      const ids = await p.locator("article:visible").evaluateAll(rows => rows.map(row => row.id));
      assert.deepEqual(ids, records.filter(matches).map(r => new URL(r.link).hash.slice(1)), query);
    };
    await check('FIG', r => r.name.startsWith('FIG '));
    assert.ok((await p.locator('article:visible h3').allInnerTexts()).every(t=>t.startsWith('Extra scans to plan treatment')));
    await check('Extra scans to plan treatment', r => r.name.startsWith('FIG '));
    for (const code of ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"]) {
      await check(code, r => r.state === code);
    }
    await check("nsw brain cancer", r => r.state === "NSW" && r.cancer === "Brain cancer");
    await check("Chris O'Brien Lifehouse, NSW", r => r.state === "NSW" && r.sites.includes("Chris O’Brien Lifehouse"));
    await check("ACTRN12619001735145", r => r.trialId === "ACTRN12619001735145");
    await p.locator('.regions a[href="#wa"]').click();
    assert.equal(await p.inputValue("#find"), "");
    assert.equal(await p.locator("article:visible").count(), records.length);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Public appointment list is temporary, state-specific and printable on mobile", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "cancer-trial-hospitals/", hash: "",
      signedIn: false, viewport: { width: 320, height: 800 } });
    const { records } = await p.evaluate(async url => (await fetch(url)).json(), BASE + "trial-sites.json");
    const trial = "ACTRN12619001735145";
    const choices = ["NSW","VIC"].map(state => records.find(r => r.state === state && r.trialId === trial));
    const originalUrl = p.url();
    for (const row of choices) {
      await p.fill("#find", row.state + " " + trial);
      const checkbox = p.locator("#" + new URL(row.link).hash.slice(1) + " input[type=checkbox]");
      await checkbox.focus();
      await p.keyboard.press("Space");
      assert.equal(await checkbox.isChecked(), true);
    }
    assert.equal(await p.locator("#appointment-count").textContent(), "2");
    await p.fill("#find", "melanoma");
    assert.equal(await p.locator("#appointment-count").textContent(), "2");
    await p.locator("#appointment-list summary").focus();
    await p.keyboard.press("Enter");
    const items = p.locator("#appointment-rows li");
    assert.equal(await items.count(), 2);
    for (const [i,row] of choices.entries()) {
      const item = items.nth(i);
      const text = await item.textContent();
      for (const v of [row.name,row.trialId,row.state,row.studyStatus,...row.sites]) {
        assert.ok(text.includes(v), v);
      }
      assert.equal(await item.locator("small a").getAttribute("href"), row.source);
      assert.match(text, /Checked \d{2} [A-Z][a-z]{2} \d{4}/);
    }
    assert.equal(p.url(), originalUrl);
    for (const width of [320,390]) {
      await p.setViewportSize({width,height:800});
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await p.locator("#print-appointment").focus();
    await p.keyboard.press("Enter");
    assert.equal(await p.evaluate(() => window.__printed), 1);
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("article:visible").count(), 0);
    assert.equal(await p.locator("#appointment-rows li:visible").count(), 2);
    assert.equal(await p.locator("#appointment-sheet button:visible").count(), 0);
    assert.ok(await p.locator("#appointment-sheet p").first().isVisible());
    assert.match(await items.first().locator("small a").evaluate(a => getComputedStyle(a,"::after").content), /https:/);
    await p.emulateMedia({media:"screen"});
    await p.evaluate(() => dispatchEvent(new Event("afterprint")));
    // Removing a filtered-out row updates its original checkbox and retains
    // keyboard focus in the list, even though the directory is filtered.
    await items.first().locator(".remove-appointment").focus();
    await p.keyboard.press("Enter");
    assert.equal(await p.locator("#appointment-count").textContent(), "1");
    assert.equal(await p.locator("#" + new URL(choices[0].link).hash.slice(1) + " input").isChecked(), false);
    await p.locator("#clear-appointment").click();
    assert.equal(await p.locator("#appointment-count").textContent(), "0");
    assert.equal(await p.locator("#appointment-sheet").isVisible(), false);
    // The normal browser print command also retains filtered public rows.
    const visible = await p.locator("article:visible").count();
    assert.ok(visible > 0);
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("article:visible").count(), visible);
    await p.emulateMedia({media:"screen"});
    await p.fill("#find", trial);
    await p.locator("article:visible .appointment-choice input").first().check();
    assert.equal(await p.locator("#appointment-count").textContent(), "1");
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.reg.external, []);
    await p.reload();
    assert.equal(await p.locator("#appointment-count").textContent(), "0");
    assert.equal(await p.locator(".appointment-choice input:checked").count(), 0);
    // Static study listings remain accessible if the enhancement fails.
    await p.route("**/directory.js", route => route.abort());
    await p.reload();
    assert.equal(await p.locator("article:visible").count(), records.length);
    assert.equal(await p.locator("#appointment-list").isVisible(), false);
    assert.equal(await p.locator(".appointment-choice:visible").count(), 0);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Exact location labels preserve a conflicting search and still deep-link when unfiltered", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", signedIn:false,
      hash:"#location-evidence", viewport:{width:320,height:800}, reducedMotion:"reduce"});
    const {records} = await p.evaluate(async url => (await fetch(url)).json(), BASE + "trial-sites.json");
    const index = p.locator("#location-evidence");
    const actual = await index.locator("dd a").evaluateAll(links => links.map(a =>
      a.closest("dd").previousElementSibling.textContent + a.hash));
    assert.deepEqual(actual.sort(), records.flatMap(r => r.sites.map(s => s + new URL(r.link).hash)).sort());
    await p.fill("#find", "NSW");
    await index.locator(":scope > summary").press("Enter");
    await index.locator("details summary").filter({hasText:"VIC"}).press("Enter");
    for (const width of [320,390]) {
      await p.setViewportSize({width,height:800});
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    const target = records.find(r => r.sites.includes("Austin Health"));
    const hash = new URL(target.link).hash;
    const link = index.locator('a[href="' + hash + '"]').first();
    const results = () => p.locator("section article:visible").evaluateAll(rows => rows.map(r => r.id));
    const before = await results(), count = await p.innerText("#count"), url = p.url();
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    await link.press("Enter");
    assert.ok(await p.isVisible(".appointment-preview h2:focus"));
    assert.equal(await p.locator(hash).count(), 1);
    assert.equal(await p.locator(hash + " small a").getAttribute("href"), target.source);
    assert.equal(await p.innerText("#count"), count);
    assert.deepEqual(await results(), before);
    await p.locator(hash + " input").check();
    await p.locator(".appointment-preview h2").press("Tab");
    assert.ok(await p.isVisible(".notes-back:focus"));
    assert.equal(await p.innerText(".notes-back"), "Back to search");
    await p.keyboard.press("Enter");
    assert.ok(await p.isVisible("#find:focus"));
    assert.equal(await p.inputValue("#find"), "NSW");
    assert.equal(await p.locator(".appointment-preview, .notes-back").count(), 0);
    assert.equal(await p.innerText("#appointment-count"), "1");
    assert.deepEqual(await results(), before);
    await p.fill("#find", "VIC Austin");
    await index.locator(":scope > summary").press("Enter");
    await link.press("Enter");
    assert.ok(await p.isVisible(hash + ":focus"));
    assert.equal(await p.locator(".appointment-preview").count(), 0);
    assert.ok(await p.isChecked(hash + " input"));
    await p.press(".notes-back", "Space");
    assert.equal(await p.inputValue("#find"), "VIC Austin");
    assert.equal(p.url(), url);
    assert.deepEqual(requests, []);
    await p.fill("#find", "");
    await index.locator(":scope > summary").press("Enter");
    await link.press("Enter");
    await p.waitForURL(BASE + "cancer-trial-hospitals/" + hash);
    assert.equal(await p.inputValue("#find"), "");
    assert.ok(await p.locator("article:target").isVisible());
    assert.equal(await p.locator("article:target small a").getAttribute("href"), target.source);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Campus examples open the right source listings and keep travel questions in print", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", signedIn:false,
      hash:"#campus-check", viewport:{width:320,height:800}, reducedMotion:"reduce"});
    const panel = p.locator("#campus-check");
    await panel.locator("ul").waitFor();
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    for (const item of await panel.locator("li").all()) {
      const target = await item.locator('a[href^="#"]').getAttribute("href");
      const source = await item.locator('a[rel="noreferrer"]').getAttribute("href");
      await p.fill("#find", "NSW");
      await item.locator('a[href^="#"]').press("Enter");
      await p.waitForURL(BASE + "cancer-trial-hospitals/" + target);
      assert.ok(await p.locator("article:target").isVisible());
      assert.equal(await p.locator("article:target small a").getAttribute("href"), source);
      await p.locator("article:target input").check();
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    assert.equal(await p.locator("#appointment-count").innerText(), "2");
    await p.locator("#appointment-list summary").press("Enter");
    await p.locator("#print-appointment").press("Enter");
    assert.equal(await p.evaluate(() => window.__printed), 1);
    await p.emulateMedia({media:"print"});
    assert.ok(await p.locator("#appointment-sheet p").filter({hasText:"Which campus"}).isVisible());
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(requests, []);
    await p.emulateMedia({media:"screen"});
    await p.route("**/directory.js", route => route.abort());
    await p.reload();
    await panel.locator("summary").press("Enter");
    assert.equal(await panel.locator("li:visible").count(), 2);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("St Vincent’s links distinguish state and source locality, even with a conflicting filter", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", signedIn:false,
      hash:"#st-vincents", viewport:{width:320,height:800}, reducedMotion:"reduce"});
    const panel = p.locator("#st-vincents");
    await panel.locator("ul").waitFor();
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    const cases = [
      ["nsw-nct07070232", "Sydney", "Darlinghurst", "www.svhs.org.au"],
      ["vic-nct05421663", "Melbourne", "Fitzroy", "www.svhm.org.au"],
      ["vic-nct05866458", "Melbourne", "Melbourne only", "www.svhm.org.au"],
      ["vic-nct06297226", "Melbourne", "Melbourne only", "www.svhm.org.au"]
    ];
    assert.equal(await panel.locator("li p").count(), cases.length);
    for (const [id,city,place,host] of cases) {
      const card = p.locator("article#" + id);
      const block = panel.locator("li").filter({hasText:city});
      const line = block.locator("p").filter({hasText:id.slice(4).toUpperCase()});
      assert.ok((await line.innerText()).includes("lists " + place));
      assert.equal(new URL(await block.locator(":scope > a").getAttribute("href")).host,host);
      assert.equal(await line.locator("a[rel]").getAttribute("href"),await card.locator("small a").getAttribute("href"));
      await p.fill("#find",city === "Sydney" ? "VIC" : "NSW");
      await line.locator('a[href^="#"]').press("Enter");
      await p.waitForURL(BASE + "cancer-trial-hospitals/#" + id);
      assert.ok(await card.isVisible());
      await panel.locator("summary").press("Enter");
      await card.locator('a[href="#st-vincents"]').press("Enter");
      await p.waitForURL(BASE + "cancer-trial-hospitals/#st-vincents");
      assert.ok(await block.isVisible());
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});

test("Appointment sheets keep each locality with its source hospital and leave visit addresses blank", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", signedIn:false,
      hash:"#campus-check", viewport:{width:320,height:800}, reducedMotion:"reduce"});
    await p.waitForSelector("#filter");
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    const expected = {
      "nsw-nct07070232": ["St Vincent’s Hospital Sydney", "Darlinghurst"],
      "vic-nct05421663": ["St Vincent’s Hospital Melbourne", "Fitzroy"],
      "vic-nct05866458": ["St Vincent’s Hospital Melbourne", "Melbourne only"],
      "vic-nct06297226": ["St Vincent’s Hospital Melbourne", "Melbourne only"],
      "vic-nct07070232": ["Austin Health", "Heidelberg"],
      "vic-actrn12623000900617": ["Austin Hospital", "Heidelberg"],
      "nsw-actrn12619001735145": null
    };
    for (const id of Object.keys(expected)) await p.press("#" + id + " input", "Space");
    await p.fill("#find", "Austin");
    await p.press("#campus-check summary", "Enter");
    await p.press('#vic-nct07070232 a[href="#campus-check"]', "Enter");
    assert.ok(await p.locator("#campus-check[open]").isVisible());
    assert.equal(await p.inputValue("#find"), "Austin");
    await p.press("#appointment-list summary", "Enter");
    const rows = p.locator("#appointment-rows li");
    assert.equal(await rows.count(), 7);
    assert.equal(await rows.locator("input, textarea, .visit-notes:visible").count(), 0);
    for (const [id, evidence] of Object.entries(expected)) {
      const row = rows.filter({has:p.locator("strong", {hasText:id.slice(0,3).toUpperCase()})})
        .filter({has:p.locator("small", {hasText:id.slice(4).toUpperCase()})});
      assert.equal(await row.locator("small a").getAttribute("href"),
        await p.locator("#" + id + " small a").getAttribute("href"));
      const note = row.locator(".source-locality");
      assert.equal(await note.count(), evidence ? 1 : 0);
      if (evidence) {
        assert.equal(await note.evaluate(el => el.previousElementSibling.textContent), evidence[0]);
        assert.equal(await note.innerText(), " (source lists " + evidence[1] + ")");
      }
    }
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.press("#print-appointment", "Enter");
    await p.emulateMedia({media:"print"});
    assert.equal(await rows.locator(".source-locality:visible").count(), 6);
    for (const label of ["Campus and street address", "Building and entrance"]) {
      assert.equal(await rows.locator(".visit-notes div:visible").filter({hasText:label}).count(), 7);
    }
    assert.ok(await p.locator("#appointment-sheet p").filter({hasText:"exact visit address"}).isVisible());
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(requests, []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Mark one hospital per study and state without losing other sources or storing choices", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", hash:"", signedIn:false, viewport:{width:320,height:740}});
    const {records} = await p.evaluate(async url => (await fetch(url)).json(), BASE+"trial-sites.json");
    const requests = [], original = p.url();
    p.on("request", r => requests.push(r.url()));
    await p.fill("#find","NCT07070232");
    const selectRow = code => p.press("#"+code+"-nct07070232 input","Space");
    await selectRow("nsw");
    await p.press("#appointment-list summary","Enter");
    const rows = p.locator("#appointment-rows li");
    const nsw = rows.first(), vic = rows.last();
    const choose = item => item.getByRole("combobox",{name:/Hospital to ask about/});
    const question = item => item.locator(".hospital-question");
    assert.equal(await choose(nsw).inputValue(),"");
    await choose(nsw).press("End");
    await selectRow("vic");
    await choose(vic).press("ArrowDown");
    await p.fill("#find","QLD");
    for(const [item,state,name] of [[nsw,"NSW","St Vincent’s Hospital Sydney"],[vic,"VIC","Austin Health"]]){
      const row = records.find(r=>r.trialId==="NCT07070232" && r.state===state);
      assert.deepEqual(await choose(item).locator("option").allTextContents(),["No preference",...row.sites]);
      assert.ok((await question(item).innerText()).includes(name));
      assert.equal(await item.locator("small a").getAttribute("href"),row.source);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.press("#print-appointment","Enter");
    await p.emulateMedia({media:"print"});
    assert.equal(await rows.locator("select:visible").count(),0);
    assert.equal(await rows.locator(".hospital-question:visible").count(),2);
    assert.match(await nsw.innerText(),/Blacktown Hospital/);
    assert.match(await nsw.innerText(),/source lists Darlinghurst/);
    assert.match(await vic.innerText(),/The Alfred Hospital/);
    assert.match(await vic.innerText(),/source lists Heidelberg/);
    await p.emulateMedia({media:"screen"});
    await p.evaluate(()=>dispatchEvent(new Event("afterprint")));
    await choose(nsw).press("Home");
    assert.equal(await question(nsw).textContent(),"");
    await choose(nsw).press("End");
    await nsw.locator(".remove-appointment").press("Enter");
    await p.fill("#find","NCT07070232");
    await selectRow("nsw");
    assert.equal(await choose(nsw).inputValue(),"");
    assert.equal(await choose(vic).inputValue(),"Austin Health");
    await p.press("#clear-appointment","Enter");
    await selectRow("vic");
    assert.equal(await choose(vic).inputValue(),"");
    assert.deepEqual(requests,[]);
    assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[]);
    assert.equal(p.url(),original);
    assert.deepEqual(p.errors,[]);
  } finally {await browser.close()}
});

test("View the appointment list and return to the same filtered listing by keyboard", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", hash:"", signedIn:false,
      viewport:{width:320,height:780}});
    const url = p.url(), requests = [];
    p.on("request", r => requests.push(r.url()));
    const panel = p.locator("#appointment-list");
    const back = panel.locator(".appointment-back");
    const last = p.locator("article:visible").last();
    const original = await last.getAttribute("id");
    assert.ok(original.startsWith("act-"));
    const check = last.locator("input");
    assert.equal(await p.locator(".appointment-view").count(), 0);
    await check.press("Space");
    await p.keyboard.press("Tab");
    assert.equal(await p.locator(".appointment-view:focus").innerText(), "View appointment list (1)");
    await p.keyboard.press("Enter");
    assert.ok(await panel.locator("summary:focus").isVisible());
    await p.keyboard.press("Tab");
    assert.ok(await back.evaluate(el => el === document.activeElement));
    for (const button of [back, last.locator(".appointment-view")]) {
      assert.ok((await button.boundingBox()).height >= 44);
    }
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.keyboard.press("Enter");
    assert.equal(await p.locator("article:has(input:focus)").getAttribute("id"), original);
    assert.ok(await check.isChecked());
    await p.fill("#find", "NSW");
    const row = p.locator("#nsw-nct07070232");
    await row.locator("input").check();
    const view = row.locator(".appointment-view");
    assert.equal(await view.innerText(), "View appointment list (2)");
    await view.click();
    const hospital = panel.locator(".ask-hospital select").first();
    await hospital.press("End");
    const choice = await hospital.inputValue();
    assert.ok(choice);
    await back.click();
    assert.equal(await p.inputValue("#find"), "NSW");
    assert.ok(await row.locator("input:focus").isVisible());
    await view.press("Enter");
    assert.equal(await hospital.inputValue(), choice);
    await p.emulateMedia({media:"print"});
    assert.ok(await view.isHidden() && await back.isHidden());
    await p.emulateMedia({media:"screen"});
    await panel.locator(".remove-appointment").first().click();
    assert.equal(await view.count(), 0);
    await back.click();
    assert.ok(await row.locator("input:focus").isVisible());
    assert.ok(!await row.locator("input").isChecked());
    await p.fill("#find","ACT");
    await p.locator(".appointment-view:visible").click();
    await p.fill("#find","VIC");
    assert.ok(await back.isHidden());
    await p.click("#clear-appointment");
    assert.equal(await p.locator(".appointment-view").count(), 0);
    assert.equal(p.url(), url);
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Reopen a selected listing without changing the search, source or hospital choice", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", hash:"", signedIn:false,
      viewport:{width:320,height:780}});
    const url = p.url(), requests = [];
    p.on("request", r => requests.push(r.url()));
    const row = p.locator("#nsw-nct07070232");
    const source = await row.locator("small a").getAttribute("href");
    const panel = p.locator("#appointment-list");
    const show = panel.getByRole("button", {name:"Show listing for NCT07070232 in NSW"});
    const results = () => p.locator("section article:visible").evaluateAll(rows => rows.map(r => r.id));
    await p.fill("#find", "NSW Blacktown");
    await row.locator("input").press("Space");
    await row.locator(".appointment-view").press("Enter");
    const hospital = panel.locator("select");
    await hospital.press("End");
    const choice = await hospital.inputValue();
    assert.match(choice, /Vincent/);
    for (const query of ["VIC", "Liverpool", "unknown hospital"]) {
      await p.fill("#find", query);
      const matches = await results(), count = await p.innerText("#count");
      assert.ok(await row.isHidden());
      assert.ok((await show.boundingBox()).height >= 44);
      await show.press("Enter");
      assert.match(await p.innerText(".appointment-preview h2:focus"), /NSW.*Outside/);
      const chosen = row.locator(".chosen-hospital");
      assert.equal(await chosen.innerText(), "Ask about " + choice);
      assert.equal(await chosen.locator("a").getAttribute("href"), "#st-vincents");
      assert.equal(await p.locator(".appointment-preview h2").getAttribute("aria-describedby"),
        await chosen.getAttribute("id"));
      assert.ok(await row.locator("input").isChecked());
      assert.equal(await row.locator("small a").getAttribute("href"), source);
      assert.deepEqual(await results(), matches);
      assert.equal(await p.innerText("#count"), count);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await p.emulateMedia({media:"print"});
      assert.ok(await row.isHidden());
      await p.emulateMedia({media:"screen"});
      // Guide, campus, source, checkbox, then the return shortcut.
      for (let i = 0; i < 5; i++) await p.keyboard.press("Tab");
      assert.ok(await row.locator(".appointment-view:focus").isVisible());
      await p.keyboard.press("Enter");
      assert.ok(await show.evaluate(el => el === document.activeElement));
      assert.ok(await p.locator("#nsw #nsw-nct07070232").isHidden());
      assert.equal(await hospital.inputValue(), choice);
      assert.equal(await p.inputValue("#find"), query);
    }
    await show.press("Enter");
    await p.fill("#find", "");
    assert.equal(await p.locator(".appointment-preview").count(), 0);
    assert.ok(await row.isHidden());
    await panel.locator("summary").press("Enter");
    await show.press("Enter");
    assert.ok(await row.locator("input:focus").isVisible());
    assert.ok(await p.locator("#nsw .more-locations").isHidden());
    await p.fill("#find", "VIC");
    await panel.locator("summary").press("Enter");
    await show.press("Enter");
    await row.locator("input").press("Space");
    assert.ok(await panel.locator("summary:focus").isVisible());
    assert.equal(await p.innerText("#appointment-count"), "0");
    assert.equal(await p.locator(".appointment-preview").count(), 0);
    assert.equal(p.url(), url);
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Each multi-site listing puts the requested hospital first and restores the original locations", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", hash:"#appointment-list",
      signedIn:false, viewport:{width:320,height:740}});
    const {records} = await p.evaluate(async url => (await fetch(url)).json(), BASE+"trial-sites.json");
    const requests = [], url = p.url();
    p.on("request", r => requests.push(r.url()));
    const panel = p.locator("#appointment-list");
    await panel.locator("summary").press("Enter");
    const multi = records.filter(r => r.sites.length > 1);
    assert.ok(multi.length > 0);
    assert.ok(await p.locator("article a").evaluateAll(links => links.every(a =>
      getComputedStyle(a).borderTopWidth === "0px" && getComputedStyle(a).paddingTop === "0px")));
    for (const record of multi) {
      const row = p.locator(new URL(record.link).hash);
      const check = row.locator("input");
      const original = await row.locator("p").innerHTML();
      await check.press("Space");
      const select = panel.locator("select");
      for (const name of record.sites) {
        await select.selectOption(name);
        const chosen = row.locator(".chosen-hospital");
        assert.equal(await chosen.textContent(), "Ask about " + name);
        assert.equal(await check.getAttribute("aria-describedby"), await chosen.getAttribute("id"));
        assert.equal(await row.locator("p").textContent(), "Ask about " + name + "Also listed · " +
          record.sites.filter(site => site !== name).join(" · "));
        assert.deepEqual(await row.locator("p a").evaluateAll(as => as.map(a => a.href).sort()),
          await panel.locator("li p a").evaluateAll(as => as.map(a => a.href).sort()));
        assert.equal(await row.locator("small a").getAttribute("href"), record.source);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      }
      await select.press("Home");
      assert.equal(await row.locator("p").innerHTML(), original);
      assert.equal(await check.getAttribute("aria-describedby"), null);
      await select.press("End");
      await panel.locator(".remove-appointment").press("Enter");
      assert.equal(await row.locator("p").innerHTML(), original);
    }
    assert.equal(p.url(), url);
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Campus notes return to the exact hospital in results, appointments and previews", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", signedIn:false,
      viewport:{width:320,height:800}, reducedMotion:"reduce"});
    await p.waitForSelector("#filter");
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    async function roundTrip(link, useStudyLink = false) {
      const hash = await link.getAttribute("href");
      const name = await link.textContent();
      const query = await p.inputValue("#find");
      const count = await p.innerText("#count");
      await link.press("Enter");
      await p.waitForSelector(hash + " summary:focus");
      await p.keyboard.press("Tab");
      const back = p.locator(hash + " .campus-back:focus");
      assert.ok((await back.innerText()).includes(name));
      assert.ok((await back.boundingBox()).height >= 44);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (useStudyLink) await p.press(hash + ' a[href="#vic-nct07070232"]', "Enter");
      else await p.keyboard.press("Space");
      assert.ok(await link.evaluate(el => el === document.activeElement));
      assert.equal(await p.inputValue("#find"), query);
      assert.equal(await p.innerText("#count"), count);
      assert.equal(await p.locator(".campus-back").count(), 0);
      assert.equal(p.url(), BASE + "cancer-trial-hospitals/" + hash);
    }
    await p.fill("#find", "VIC Austin");
    const austin = p.locator("#vic-nct07070232 a[data-locality]");
    await roundTrip(austin);
    await roundTrip(austin, true);
    await austin.press("Enter");
    await p.fill("#find", "NSW Blacktown");
    assert.equal(await p.locator(".campus-back").count(), 0);
    const card = p.locator("#nsw-nct07070232");
    await card.locator("input").press("Space");
    await card.locator(".appointment-view").press("Enter");
    const sheet = p.locator("#appointment-rows");
    await sheet.locator("select").selectOption("St Vincent’s Hospital Sydney");
    await p.fill("#find", "VIC");
    await roundTrip(sheet.locator("a[data-locality]"));
    await sheet.locator(".appointment-show").press("Enter");
    await roundTrip(card.locator(".chosen-hospital a"));
    assert.ok(await card.locator("input").isChecked());
    assert.equal(await sheet.locator("select").inputValue(), "St Vincent’s Hospital Sydney");
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});

test("Campus notes can open a second listing without clearing or inflating results", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", signedIn:false,
      viewport:{width:320,height:800}, reducedMotion:"reduce"});
    await p.waitForSelector("#filter");
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    for (const [query, first, second, guide, outside] of [
      ["VIC Austin", "vic-nct07070232", "vic-actrn12623000900617", "campus-check", false],
      ["NSW Blacktown", "nsw-nct07070232", "vic-nct05421663", "st-vincents", true]
    ]) {
      await p.fill("#find", query);
      const count = await p.innerText("#count");
      const results = () => p.locator("section article:visible").evaluateAll(rows => rows.map(r => r.id));
      const ids = await results();
      const source = p.locator('#' + first + ' a[href="#' + guide + '"]');
      const note = p.locator('#' + guide + ' a[href="#' + second + '"]');
      await source.press("Enter");
      await p.waitForSelector("#" + guide + " summary:focus");
      await note.press("Enter");
      assert.ok(await p.isVisible(outside ? ".appointment-preview h2:focus" : "#" + second + ":focus"));
      assert.equal(await p.locator("#" + second).count(), 1);
      assert.equal(await p.locator(".appointment-preview").count(), Number(outside));
      assert.equal(await p.inputValue("#find"), query);
      assert.equal(await p.innerText("#count"), count);
      assert.deepEqual(await results(), ids);
      assert.equal(p.url(), BASE + "cancer-trial-hospitals/#" + guide);
      await p.keyboard.press("Tab");
      assert.ok(await p.isVisible("#" + second + " .notes-back:focus"));
      await p.keyboard.press("Enter");
      assert.ok(await note.evaluate(el => el === document.activeElement));
      await p.press(".campus-back", "Enter");
      assert.ok(await source.evaluate(el => el === document.activeElement));
      assert.equal(await p.locator(".appointment-preview, .notes-back").count(), 0);
      assert.deepEqual(await results(), ids);
    }
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});

test("Hospital index keeps Back to search after campus notes and a second study", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", signedIn:false,
      hash:"#location-evidence", viewport:{width:320,height:800}, reducedMotion:"reduce"});
    await p.waitForSelector("#filter");
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    const index = p.locator("#location-evidence");
    const results = () => p.locator("section article:visible").evaluateAll(rows => rows.map(r => r.id));
    for (const [query, id, guide, second] of [
      ["NSW", "vic-nct07070232", "campus-check", null],
      ["VIC Austin", "nsw-nct07070232", "st-vincents", "vic-nct05421663"],
      ["VIC Austin", "vic-nct07070232", "campus-check", "vic-actrn12623000900617"]
    ]) {
      await p.fill("#find", query);
      const before = await results(), count = await p.innerText("#count");
      await index.locator(":scope > summary").press("Enter");
      const entry = index.locator('a[href="#' + id + '"]').first();
      if (!await entry.isVisible()) {
        await index.locator("details summary").filter({hasText:id.slice(0,3).toUpperCase()}).press("Enter");
      }
      await entry.press("Enter");
      const card = p.locator("#" + id);
      const link = card.locator('a[href="#' + guide + '"]');
      const source = await card.locator("small a").getAttribute("href");
      await card.locator("input").check();
      await link.press("Enter");
      await p.waitForSelector("#" + guide + " summary:focus");
      if (second) {
        await p.press('#' + guide + ' a[href="#' + second + '"]', "Enter");
        await p.press("#" + second + " .notes-back", "Enter");
        await p.press('#' + guide + ' a[href="#' + id + '"]', "Enter");
      } else {
        await p.press(".campus-back", "Space");
      }
      assert.ok(await link.evaluate(a => a === document.activeElement));
      assert.equal(await card.locator(".notes-back").count(), 1);
      assert.equal(await card.locator(".notes-back").innerText(), "Back to search");
      assert.equal(await card.locator("small a").getAttribute("href"), source);
      await card.locator(".notes-back").press("Enter");
      assert.ok(await p.isVisible("#find:focus"));
      assert.equal(await p.inputValue("#find"), query);
      assert.equal(await p.innerText("#count"), count);
      assert.deepEqual(await results(), before);
      assert.ok(await card.locator("input").isChecked());
      assert.equal(await p.locator(".appointment-preview,.campus-back,.notes-back").count(), 0);
      assert.equal(p.url(), BASE + "cancer-trial-hospitals/#" + guide);
    }
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});

test("Appointment list opened from the hospital index keeps the direct return to search", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-trial-hospitals/", signedIn:false,
      hash:"#location-evidence", viewport:{width:320,height:800}, reducedMotion:"reduce"});
    await p.waitForSelector("#filter");
    const index = p.locator("#location-evidence"), panel = p.locator("#appointment-list");
    const requests = [];
    p.on("request", r => requests.push(r.url()));
    const results = () => p.locator("section article:visible").evaluateAll(rows => rows.map(r => r.id));
    const id = "vic-nct07070232", card = p.locator("#" + id);
    const source = await card.locator("small a").getAttribute("href");
    for (const [query, outside] of [["NSW", true], ["VIC Austin", false]]) {
      await p.fill("#find", query);
      const before = await results(), count = await p.innerText("#count"), url = p.url();
      await index.locator(":scope > summary").press("Enter");
      const entry = index.locator('a[href="#' + id + '"]').first();
      if (!await entry.isVisible()) await index.locator("details summary").filter({hasText:"VIC"}).press("Enter");
      await entry.press("Enter");
      assert.equal(await p.locator(".appointment-preview").count(), Number(outside));
      await card.locator("input").check();
      await card.locator(".appointment-view").press("Enter");
      assert.ok(await panel.locator("summary:focus").isVisible());
      await p.keyboard.press("Tab");
      const searchBack = panel.getByRole("button", {name:"Back to search", exact:true});
      assert.ok(await searchBack.evaluate(el => el === document.activeElement));
      assert.ok((await searchBack.boundingBox()).height >= 44);
      const select = panel.locator("select");
      await select.press("End");
      const choice = await select.inputValue();
      assert.ok(choice);
      // Returning to the listing must also restore its original search shortcut.
      await panel.locator(".appointment-back").press("Enter");
      assert.ok(await card.locator(".notes-back").isVisible());
      assert.equal(await p.locator(".appointment-preview").count(), Number(outside));
      assert.ok(await card.locator("input").isChecked());
      assert.equal(await card.locator("small a").getAttribute("href"), source);
      await card.locator(".appointment-view").press("Enter");
      assert.equal(await select.inputValue(), choice);
      // The sheet's own Show listing route should return to the same index view.
      await panel.getByRole("button",{name:"Show listing for NCT07070232 in VIC"}).press("Enter");
      assert.ok(await card.locator(".notes-back").isVisible());
      await card.locator(".appointment-view").press("Enter");
      for (const width of [320,390,768,1280]) {
        await p.setViewportSize({width,height:800});
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      }
      await p.emulateMedia({media:"print"});
      assert.ok(await searchBack.isHidden());
      await p.emulateMedia({media:"screen"});
      await searchBack.press("Space");
      assert.ok(await p.isVisible("#find:focus"));
      assert.ok(!await panel.locator("ol").isVisible());
      assert.equal(await p.inputValue("#find"), query);
      assert.deepEqual(await results(), before);
      assert.equal(await p.innerText("#count"), count);
      assert.ok(await card.locator("input").isChecked());
      assert.equal(await p.locator(".appointment-preview, .notes-back").count(), 0);
      assert.equal(p.url(), url);
    }
    // A regular appointment flow must not inherit an old index return.
    await p.fill("#find", "VIC Austin");
    await card.locator(".appointment-view").press("Enter");
    assert.ok(await panel.getByRole("button", {name:"Back to search",exact:true}).isHidden());
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});
