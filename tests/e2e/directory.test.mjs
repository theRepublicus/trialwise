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
    await items.first().locator("button").focus();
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

test("Exact location labels lead to the right dated study even after a conflicting search", async () => {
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
    await index.locator('a[href="' + hash + '"]').first().press("Enter");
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
