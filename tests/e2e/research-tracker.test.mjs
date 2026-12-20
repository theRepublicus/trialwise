import test from "node:test";
import assert from "node:assert/strict";
import { launch, openPage, BASE } from "./harness.mjs";

test("Research tracker filters the published guides locally and links to the right summary", async () => {
  const browser = await launch();
  try {
    const entry = "cancer-clinical-trials/";
    const p = await openPage(browser, { entry, hash: "", signedIn: false, viewport: { width: 320, height: 810 } });
    const guides = await p.evaluate(async () => (await (await fetch("../cancer-research.json")).json()).pages);
    await p.locator(".tracker-jump").press("Enter");
    assert.equal(p.url(), BASE + entry + "#research-tracker");
    const select = p.getByLabel("Filter by cancer type");
    const list = p.locator("#research-tracker li");
    const total = Object.values(guides).flatMap(g => g.papers).length;
    assert.equal(await list.count(), total);
    const requests = [];
    p.on("request", r => requests.push(r.url()));
    for (const width of [320, 390]) {
      await p.setViewportSize({ width, height: 810 });
      await select.press("ArrowDown");
      assert.ok(await select.inputValue());
      for (const [slug, guide] of Object.entries(guides)) {
        const name = slug[0].toUpperCase() + slug.slice(1).replaceAll("-", " ");
        await select.selectOption({ label: name });
        const shown = await p.locator("#research-tracker li:visible a[rel=noreferrer]").evaluateAll(nodes => nodes.map(a => a.href));
        assert.deepEqual(shown.sort(), guide.papers.map(paper => paper.url).sort());
        assert.equal(await p.locator("#paper-controls [role=status]").innerText(), guide.papers.length + " of " + total + " papers");
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      }
      await select.press("Home");
      assert.equal(await p.locator("#research-tracker li:not([hidden])").count(), total);
    }
    assert.deepEqual(requests, []);
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    await select.selectOption({ label: "Brain cancer" });
    await p.locator("#research-tracker li:visible a").first().press("Enter");
    await p.waitForURL(BASE + "brain-cancer-clinical-trials/#paper-*");
    await p.locator(":target").waitFor({state:"visible"});
    assert.ok(p.url().startsWith(BASE + "brain-cancer-clinical-trials/#paper-"));
    assert.ok(await p.locator(":target").isVisible());
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Research timeline still opens papers when the filter script is blocked", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "cancer-clinical-trials/", signedIn: false, hash: "#research-tracker" });
    await p.route("**/tracker.js", r => r.abort());
    await p.reload();
    assert.ok(await p.locator("#paper-controls").isHidden());
    const older = p.locator("#research-tracker details").last();
    await older.locator("summary").press("Enter");
    assert.ok(await older.locator("a[rel=noreferrer]").first().isVisible());
    assert.ok(await p.locator("a[download]").isVisible());
  } finally {
    await browser.close();
  }
});

test("Online sort changes years, retains undated papers and keeps selection local", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 810}});
    const order = p.getByLabel("Newest first by");
    await order.waitFor();
    const requests = [];
    p.on("request", r => requests.push(r.url()));
    const papers = p.locator("#paper-years li");
    const ids = () => papers.locator(".paper-ids").allTextContents();
    const initial = await ids();
    await order.press("ArrowDown");
    assert.equal(await order.inputValue(), "online");
    const dates = await papers.evaluateAll(items => items.map(item => {
      const date = item.querySelectorAll("time")[1]?.dateTime;
      const group = item.closest("details").querySelector("summary").textContent;
      if (!group.startsWith(date ? date.slice(0, 4) : "Online date unconfirmed")) throw Error(group);
      return date || "";
    }));
    assert.deepEqual(dates, [...dates].sort().reverse());
    assert.ok(dates.includes("") && dates.includes("2024-12-09"));
    assert.equal(dates.filter(Boolean).length, 31)
    assert.match(await papers.last().textContent(), /STARGLO/)
    assert.equal(await papers.locator('a:text("Online date from NEJM")').count(),4)
    const agile = papers.filter({hasText:"AGILE ·"})
    assert.equal(await agile.locator("time").nth(1).getAttribute("datetime"),"2025-10-15")
    assert.match(await agile.textContent(), /First Edition, 24 Jul 2025/)
    assert.deepEqual((await ids()).sort(), [...initial].sort());
    await p.getByLabel("Filter by cancer type").selectOption({label: "Brain cancer"});
    assert.equal(await p.locator("#paper-years li:visible").count(), 2);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await order.press("Home");
    await p.getByLabel("Filter by cancer type").press("Home");
    assert.deepEqual(await ids(), initial);
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("AGILE links the two reports separately and opens the count explanation by keyboard", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    await p.selectOption("#paper-filter", "Leukaemia");
    await p.selectOption("#paper-order", "online");
    const item = p.locator("#paper-years li:visible").filter({hasText: "AGILE ·"});
    assert.equal(await item.count(), 1);
    assert.equal(await item.locator("a[rel=noreferrer]").getAttribute("href"), "https://pubmed.ncbi.nlm.nih.gov/40706052/");
    await item.locator('a[href$="#agile-reports"]').press("Enter");
    await p.waitForURL(BASE + "leukaemia-clinical-trials/#agile-reports");
    await p.waitForSelector(".paper-context[open] #agile-reports");
    const note = p.locator(".paper-context");
    assert.match(await note.innerText(), /NCT03173248/);
    assert.match(await note.innerText(), /146 people/);
    assert.match(await note.innerText(), /148 people/);
    assert.deepEqual(await note.locator("a").evaluateAll(links => links.map(a => a.href)), [
      "https://pubmed.ncbi.nlm.nih.gov/35443108/", "https://pmc.ncbi.nlm.nih.gov/articles/PMC12550153/"]);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await note.locator("summary").press("Enter");
    assert.ok(await p.locator("#agile-reports").isHidden());
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("ABC separates tumour response from survival without counting a second study", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    await p.selectOption("#paper-filter", "Melanoma");
    const item = p.locator("#paper-years li:visible").filter({hasText: "ABC ·"});
    assert.equal(await item.count(), 1);
    const followup = "https://pubmed.ncbi.nlm.nih.gov/39978375/";
    const primary = "https://pubmed.ncbi.nlm.nih.gov/29602646/";
    assert.equal(await item.locator("a[rel=noreferrer]").getAttribute("href"), followup);
    await item.locator('a[href$="#abc-reports"]').press("Enter");
    await p.waitForSelector(".paper-context[open] #abc-reports");
    const note = p.locator(".paper-context");
    assert.match(await note.innerText(), /NCT02374242/);
    assert.match(await note.locator("li").first().innerText(), /16 of 35.*5 of 25/);
    assert.match(await note.locator("li").last().innerText(), /alive at seven years.*48%.*26%/);
    assert.deepEqual(await note.locator("a").evaluateAll(a => a.map(x => x.href)), [primary, followup]);
    const articles = await p.locator('script[type="application/ld+json"]').first().evaluate(
      el => JSON.parse(el.textContent).mentions);
    assert.equal(articles.find(a => a.url === followup).citation, primary);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await note.locator("summary").press("Enter");
    assert.ok(await p.locator("#abc-reports").isHidden());
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});
