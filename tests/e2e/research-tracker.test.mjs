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
    const note = p.locator(".paper-context:has(#abc-reports)");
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

test("Optional new tabs keep the selected papers, sort and open years in place", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    const toggle = p.getByRole("checkbox", {name: /Open papers and guides/});
    const links = p.locator("#paper-years a");
    const attrs = () => links.evaluateAll(nodes => nodes.map(a => [a.href, a.rel, a.target, a.getAttribute("aria-describedby")]));
    const initial = await attrs();
    const url = p.url();
    const requests = [];
    p.on("request", req => requests.push(req.url()));
    assert.ok(!await toggle.isChecked());
    await p.selectOption("#paper-filter", "Brain cancer");
    await p.selectOption("#paper-order", "online");
    await toggle.press("Space");
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const first = p.locator("#paper-years li").first();
    const paper = first.locator("a").nth(1);
    const source = await paper.getAttribute("href");
    let referrer;
    await p.context().route(source, route => {
      referrer = route.request().headers().referer || "";
      return route.fulfill({contentType: "text/html", body: "<title>Source</title>"});
    });
    const years = () => p.locator("#paper-years details[open] summary").allTextContents();
    const opened = await years();
    for (const link of [first.locator("a").first(), paper]) {
      assert.equal(await link.getAttribute("aria-describedby"), "paper-tab-notice");
      const href = await link.evaluate(a => a.href);
      const popup = p.waitForEvent("popup");
      await link.press("Enter");
      const tab = await popup;
      await tab.waitForURL(href);
      if (href !== source) await tab.waitForSelector(":target");
      assert.ok(await tab.evaluate(() => !window.opener && !document.referrer));
      await tab.close();
      assert.equal(p.url(), url);
      assert.equal(await p.inputValue("#paper-filter"), "Brain cancer");
      assert.equal(await p.inputValue("#paper-order"), "online");
      assert.equal(await p.locator("#paper-years li:visible").count(), 2);
      assert.deepEqual(await years(), opened);
    }
    assert.equal(referrer, "");
    await p.selectOption("#paper-filter", "");
    assert.ok((await attrs()).every(([, rel, target, desc]) =>
      target === "_blank" && rel.includes("noreferrer") && rel.includes("noopener") && desc === "paper-tab-notice"));
    assert.equal(await p.locator("a[download][target]").count(), 0);
    await toggle.press("Space");
    await p.selectOption("#paper-order", "issue");
    assert.deepEqual(await attrs(), initial);
    assert.deepEqual(requests, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Melanoma timeline links the 12-month estimate to its definition and sources", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    await p.selectOption("#paper-filter", "Melanoma");
    await p.selectOption("#paper-order", "online");
    const item = p.locator("#paper-years li:visible").filter({hasText: "NADINA"});
    const pubmed = "https://pubmed.ncbi.nlm.nih.gov/38828984/";
    const journal = "https://www.nejm.org/doi/10.1056/NEJMoa2402604";
    const registry = "https://www.anzctr.org.au/Trial/Registration/TrialReview.aspx?id=19797&isClinicalTrial=True";
    assert.equal(await item.locator("a[rel=noreferrer]").getAttribute("href"), pubmed);
    await item.locator('a[href$="#nadina-outcome"]').press("Enter");
    await p.waitForSelector(".paper-context[open] #nadina-outcome");
    const note = p.locator(".paper-context:has(#nadina-outcome)");
    assert.equal(await note.locator("li").count(), 3);
    assert.match(await note.innerText(), /12 months.*event-free survival/s);
    assert.match(await note.innerText(), /overall survival.*9.9 months/s);
    assert.deepEqual(await note.locator("a").evaluateAll(nodes => nodes.map(a => a.href)), [journal, registry]);
    const articles = await p.locator('script[type="application/ld+json"]').first().evaluate(
      el => JSON.parse(el.textContent).mentions);
    assert.equal(articles.find(a => a.url === pubmed).sameAs, journal);
    assert.ok(await p.locator("#abc-reports").isHidden());
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#nadina-outcome").isHidden());
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("Brain research distinguishes INDIGO follow-up from time to another treatment", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    await p.selectOption("#paper-filter", "Brain cancer");
    await p.selectOption("#paper-order", "online");
    const item = p.locator("#paper-years li:visible").filter({hasText: "PMID 41175888"});
    const followup = "https://pubmed.ncbi.nlm.nih.gov/41175888/";
    const methods = "https://pmc.ncbi.nlm.nih.gov/articles/PMC11445763/";
    assert.equal(await item.getByText("2025 follow-up on PubMed").getAttribute("href"), followup);
    await item.locator('a[href$="#indigo-outcomes"]').press("Enter");
    await p.waitForURL(BASE + "brain-cancer-clinical-trials/#indigo-outcomes");
    const note = p.locator(".paper-context:has(#indigo-outcomes)");
    await note.locator("li").first().waitFor();
    const [both, placebo] = await note.locator("li").allTextContents();
    assert.match(both, /Median follow-up.*331.*20\.1 months/);
    assert.match(placebo, /20\.1 months.*163.*placebo.*treatment or died.*could not yet estimate.*168.*vorasidenib/);
    assert.match(await note.innerText(), /progression-free survival.*Neither figure tells us how much longer people lived/s);
    assert.deepEqual(await note.locator("a").evaluateAll(nodes => nodes.map(a => a.href)), [followup, methods]);
    const articles = await p.locator('script[type="application/ld+json"]').first().evaluate(
      el => JSON.parse(el.textContent).mentions);
    assert.equal(articles.find(a => a.url === followup).citation, methods);
    await p.emulateMedia({media: "print"});
    assert.ok(await note.isVisible());
    assert.ok(await p.locator("#research .scope").isVisible());
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.match(await note.locator("a").last().evaluate(a => getComputedStyle(a, "::after").content), /PMC11445763/);
    await p.emulateMedia({media: "screen"});
    assert.equal(await p.locator("#research .paper:visible").count(), 2);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#indigo-outcomes").isHidden());
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("CAR T scan results distinguish people treated, measurable tumours and confirmed response", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    await p.selectOption("#paper-filter", "Brain cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText: "PMID 40451950"});
    await item.locator('a[href$="#car-t-scans"]').press("Enter");
    await p.waitForURL(BASE + "brain-cancer-clinical-trials/#car-t-scans");
    const note = p.locator(".paper-context:has(#car-t-scans)");
    await note.locator("li").first().waitFor();
    const [safety, scans, response] = await note.locator("li").allTextContents();
    assert.match(safety, /all 18.*Ten had severe/);
    assert.match(scans, /13 people.*8 showed some shrinkage.*5 without a measurable tumour/);
    assert.match(response, /1 of the 13.*already counted among the 8/);
    assert.match(await note.innerText(), /at least four weeks later.*cannot tell us whether people lived longer/s);
    const articles = await p.locator('script[type="application/ld+json"]').first().evaluate(
      el => JSON.parse(el.textContent).mentions);
    const paper = articles.find(a => a.url === "https://pubmed.ncbi.nlm.nih.gov/40451950/");
    assert.equal(paper.sameAs, "https://pmc.ncbi.nlm.nih.gov/articles/PMC12715680/");
    assert.equal(paper.citation, "https://pmc.ncbi.nlm.nih.gov/articles/PMC5398984/");
    assert.deepEqual(await note.locator("a").evaluateAll(nodes => nodes.map(a => a.href)), [paper.sameAs, paper.citation]);
    await p.emulateMedia({media: "print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await note.isVisible());
    assert.ok(await p.locator("#research .scope").isVisible());
    await p.emulateMedia({media: "screen"});
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#car-t-scans").isHidden());
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("DESTINY-Breast09 links both medians to the right groups and separates overall survival", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    await p.selectOption("#paper-filter", "Breast cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText: "PMID 41160818"});
    await item.locator('a[href$="#destiny-breast09-outcomes"]').press("Enter");
    await p.waitForURL(BASE + "breast-cancer-clinical-trials/#destiny-breast09-outcomes");
    const note = p.locator(".paper-context:has(#destiny-breast09-outcomes)");
    await note.locator("li").first().waitFor();
    const groups = await note.locator("li").allTextContents();
    assert.equal(groups.length, 2);
    assert.match(groups[0], /40\.7 months.*383.*deruxtecan plus pertuzumab/);
    assert.match(groups[1], /26\.9 months.*387.*taxane plus trastuzumab and pertuzumab/);
    assert.match(await note.innerText(), /26 February 2025.*did not report results for the third group.*Overall survival.*too early/s);
    const mentions = await p.locator('script[type="application/ld+json"]').first().evaluate(
      el => JSON.parse(el.textContent).mentions);
    const paper = mentions.find(a => a.url === "https://pubmed.ncbi.nlm.nih.gov/41160818/");
    assert.equal(paper.sameAs, "https://doi.org/10.1056/NEJMoa2508668");
    assert.equal(await note.locator("a").first().getAttribute("href"), paper.sameAs);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.emulateMedia({media: "print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await p.locator("#research .scope").isVisible());
    await p.emulateMedia({media: "screen"});
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#destiny-breast09-outcomes").isHidden());
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("SERENA-6 separates the tested population from the two randomised groups", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    await p.selectOption("#paper-filter", "Breast cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText: "PMID 40454637"});
    await item.locator('a[href$="#serena-6-groups"]').press("Enter");
    await p.waitForURL(BASE + "breast-cancer-clinical-trials/#serena-6-groups");
    const note = p.locator(".paper-context:has(#serena-6-groups)");
    await note.locator("li").first().waitFor();
    const groups = await note.locator("li").allTextContents();
    assert.deepEqual(groups.map(line => parseInt(line, 10)), [157, 158]);
    assert.match(groups[0], /switched.*camizestrant/);
    assert.match(groups[1], /continued the aromatase inhibitor/);
    assert.match(await note.innerText(), /3,256 people had blood tests.*ESR1.*scans.*315 people entered.*did not compare testing with no testing/s);
    const mentions = await p.locator('script[type="application/ld+json"]').first().evaluate(
      el => JSON.parse(el.textContent).mentions);
    const paper = mentions.find(a => a.url === "https://pubmed.ncbi.nlm.nih.gov/40454637/");
    assert.equal(paper.sameAs, "https://doi.org/10.1056/NEJMoa2502929");
    assert.equal(await note.locator("a").getAttribute("href"), paper.url);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await p.locator("#research .scope").isVisible());
    await p.emulateMedia({media:"screen"});
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#serena-6-groups").isHidden());
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("FLAURA2 distinguishes survival by assignment from safety by treatment received", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry: "cancer-clinical-trials/", hash: "#research-tracker",
      signedIn: false, viewport: {width: 320, height: 780}});
    await p.selectOption("#paper-filter", "Lung cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText: "PMID 41104938"});
    const doi = await item.locator('a[href^="https://doi.org/"]').getAttribute("href");
    assert.equal(doi, "https://doi.org/10.1056/NEJMoa2510308");
    await item.locator('a[href$="#flaura2-groups"]').press("Enter");
    await p.waitForURL(BASE + "lung-cancer-clinical-trials/#flaura2-groups");
    const note = p.locator(".paper-context:has(#flaura2-groups)");
    await note.locator("li").first().waitFor();
    assert.match(await note.innerText(), /exon 19 deletion or L858R.*557 people.*551 people.*at least one dose.*regardless of cause/s);
    const groups = await note.locator("li").allTextContents();
    assert.equal(groups.length, 4);
    assert.match(groups[0], /with chemotherapy.*279 people.*47\.5 months/);
    assert.match(groups[1], /alone.*278 people.*37\.6 months/);
    assert.match(groups[2], /With chemotherapy.*193 of 276 people \(70%\)/);
    assert.match(groups[3], /alone.*94 of 275 people \(34%\)/);
    const mentions = await p.locator('script[type="application/ld+json"]').first().evaluate(
      el => JSON.parse(el.textContent).mentions);
    assert.equal(mentions.find(a => a.url === "https://pubmed.ncbi.nlm.nih.gov/41104938/").sameAs, doi);
    assert.equal(await note.locator("a").getAttribute("href"), doi);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await p.locator("#research .scope").isVisible());
    await p.emulateMedia({media:"screen"});
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#flaura2-groups").isHidden());
    await p.locator('#marker-egfr a[href="#flaura2-groups"]').press("Enter");
    await p.locator("#flaura2-groups").waitFor({timeout:3000});
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test("ALINA links both stage groups to the same disease-free survival analysis", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-clinical-trials/", hash:"#research-tracker",
      signedIn:false, viewport:{width:320,height:780}});
    await p.selectOption("#paper-filter", "Lung cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText:"PMID 38598794"});
    const doi = "https://doi.org/10.1056/NEJMoa2310532";
    assert.equal(await item.locator('a[href^="https://doi.org/"]').getAttribute("href"), doi);
    await item.locator('a[href$="#alina-groups"]').press("Enter");
    await p.waitForURL(BASE + "lung-cancer-clinical-trials/#alina-groups");
    const note = p.locator(".paper-context:has(#alina-groups)");
    await note.locator("li").first().waitFor();
    const rows = await note.locator("li").allTextContents();
    assert.equal(rows.length, 2);
    assert.match(rows[0], /257 people.*IB, II and IIIA.*Alectinib 93\.6% \(130 assigned\).*Chemotherapy 63\.7% \(127 assigned\)/);
    assert.match(rows[1], /231 people.*II and IIIA.*Alectinib 93\.8% \(116 assigned\).*Chemotherapy 63\.0% \(115 assigned\)/);
    assert.match(await note.innerText(), /26 people.*at least 4 cm.*Disease-free survival.*new non-small cell.*stage IB alone.*Overall survival.*too early/s);
    assert.equal(await note.locator("a").getAttribute("href"), doi);
    const articles = await p.locator('script[type="application/ld+json"]').first().evaluate(
      el => JSON.parse(el.textContent).mentions);
    assert.equal(articles.find(a => a.url === "https://pubmed.ncbi.nlm.nih.gov/38598794/").sameAs, doi);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await note.isVisible());
    await p.emulateMedia({media:"screen"});
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#alina-groups").isHidden());
    await p.locator('#marker-alk a[href="#alina-groups"]').press("Enter");
    await p.locator("#alina-groups").waitFor({timeout:3000});
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});

test("AMPLITUDE explains overlapping DNA repair groups and scan outcomes", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-clinical-trials/", hash:"#research-tracker",
      signedIn:false, viewport:{width:320,height:780}});
    await p.selectOption("#paper-filter", "Prostate cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText:"PMID 41057655"});
    const doi = "https://doi.org/10.1038/s41591-025-03961-8";
    const paper = "https://www.nature.com/articles/s41591-025-03961-8";
    assert.equal(await item.locator('a[href^="https://doi.org/"]').getAttribute("href"), doi);
    await item.locator('a[href$="#amplitude-groups"]').press("Enter");
    await p.waitForURL(BASE + "prostate-cancer-clinical-trials/#amplitude-groups");
    const note = p.locator(".paper-context:has(#amplitude-groups)");
    await note.locator("li").first().waitFor();
    const rows = await note.locator("li").allTextContents();
    assert.equal(rows.length, 2);
    assert.match(rows[0], /387 people.*not reached.*191 assigned.*26 months.*196 assigned/);
    assert.match(rows[1], /696 people.*not reached.*348 assigned.*29\.5 months.*348 assigned/);
    assert.match(await note.innerText(), /part of the full group.*not a separate trial.*scans showed cancer progression or the person died.*“Not reached” means.*does not isolate.*Whether people lived longer was not established.*7 January 2025/s);
    assert.equal(await note.locator("a").getAttribute("href"), paper);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await note.isVisible());
    await p.emulateMedia({media:"screen"});
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#amplitude-groups").isHidden());
    await p.locator('#marker-brca1-and-brca2 a[href="#amplitude-groups"]').press("Enter");
    await p.locator("#amplitude-groups").waitFor({timeout:3000});
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});

test("ENZA-p reports distinguish survival, PSA progression, and safety denominators", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-clinical-trials/", hash:"#research-tracker",
      signedIn:false, viewport:{width:320,height:780}});
    await p.selectOption("#paper-filter", "Prostate cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText:"PMID 39956124"});
    assert.equal(await item.locator('a[href^="https://doi.org/"]').getAttribute("href"), "https://doi.org/10.1016/S1470-2045(25)00009-9");
    await item.locator('a[href$="#enza-p-reports"]').press("Enter");
    await p.waitForURL(BASE + "prostate-cancer-clinical-trials/#enza-p-reports");
    const note = p.locator(".paper-context:has(#enza-p-reports)");
    await note.locator("li").first().waitFor();
    const rows = await note.locator("li").allTextContents();
    assert.equal(rows.length, 2);
    assert.match(rows[0], /12 April 2024.*20 months.*13\.0 months.*7\.8 months/);
    assert.match(rows[1], /13 February 2025.*34 months.*death from any cause.*34 months.*26 months.*43 of 83 and 53 of 79/);
    assert.match(await note.innerText(), /one study \(NCT04419402\).*83 people.*79 to enzalutamide alone.*all 162.*160 who started treatment \(81 and 79\).*different measures.*cannot predict extra time/s);
    assert.deepEqual(await note.locator("a").evaluateAll(links => links.map(a => a.href)), [
      "https://anzup.org.au/wp-content/uploads/2024/04/ENZAp-Lancet-Onc.pdf",
      "https://anzup.org.au/wp-content/uploads/2025/03/Emmett-ENZA-p-Lancet-Oncol-2025.pdf"
    ]);
    for (const width of [320,390,768,1280]) {
      await p.setViewportSize({width,height:780});
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await note.isVisible());
    await p.emulateMedia({media:"screen"});
    await note.locator("summary").press("Space");
    assert.ok(await p.locator("#enza-p-reports").isHidden());
    await p.locator('#marker-psma a[href="#enza-p-reports"]').press("Enter");
    await p.locator("#enza-p-reports").waitFor({timeout:3000});
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});

test("PREOPANC-2 distinguishes surgery and tumour removal, including direct and printed notes", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-clinical-trials/", hash:"#research-tracker",
      signedIn:false, viewport:{width:320,height:780}});
    await p.selectOption("#paper-filter", "Pancreatic cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText:"PMID 40945523"});
    const doi = "https://doi.org/10.1016/S1470-2045(25)00363-8";
    assert.equal(await item.locator('a[href^="https://doi.org/"]').getAttribute("href"), doi);
    await item.locator('a[href$="#preopanc-2-surgery"]').press("Enter");
    const target = BASE + "pancreatic-cancer-clinical-trials/#preopanc-2-surgery";
    await p.waitForURL(target);
    const note = p.locator(".paper-context:has(#preopanc-2-surgery)");
    await note.locator("li").first().waitFor({state:"visible"});
    const rows = await note.locator("li").allTextContents();
    assert.equal(rows.length, 2);
    assert.match(rows[0], /185 in the analysis; 156 had an operation and 142 had their tumour removed/);
    assert.match(rows[1], /184 in the analysis; 166 had an operation and 138 had their tumour removed/);
    const content = await note.innerText();
    assert.match(content, /375 people assigned by chance.*remaining 369, not just those who had surgery/s);
    assert.match(content, /42\.3 months.*did not establish.*identical outcomes.*do not predict.*14 December 2023.*not a listing of Australian trial places/s);
    assert.equal(await note.locator("a").getAttribute("href"), doi);
    for (const width of [320,390,768,1280]) {
      await p.setViewportSize({width,height:780});
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await note.isVisible());
    assert.ok(await note.locator("a").isVisible());
    await p.emulateMedia({media:"screen"});
    await note.locator("summary").press("Space");
    assert.ok(await note.locator("#preopanc-2-surgery").isHidden());
    await note.locator("summary").press("Enter");
    await note.locator("#preopanc-2-surgery").waitFor({state:"visible"});
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
    // Test a fresh arrival at the cited fragment with scripts blocked.
    // Reloading the same fragment can restore the document's disclosure/scroll state.
    await p.route("**/*.js", route => route.abort());
    await p.goto(BASE + "cancer-clinical-trials/");
    await p.goto(target);
    await p.locator(".paper-context[open] #preopanc-2-surgery").waitFor({state:"visible"});
    assert.ok(await note.locator("a").isVisible());
  } finally { await browser.close(); }
});

test("RASolute 302 distinguishes the overlapping groups and preserves the paper route", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"cancer-clinical-trials/", hash:"#research-tracker",
      signedIn:false, viewport:{width:320,height:780}});
    await p.selectOption("#paper-filter", "Pancreatic cancer");
    const item = p.locator("#paper-years li:visible").filter({hasText:"PMID 42223072"});
    const doi = "https://doi.org/10.1056/NEJMoa2605555";
    assert.equal(await item.locator('a[href^="https://doi.org/"]').getAttribute("href"), doi);
    await item.locator('a[href$="#rasolute-302-groups"]').press("Enter");
    const target = BASE + "pancreatic-cancer-clinical-trials/#rasolute-302-groups";
    await p.waitForURL(target);
    const note = p.locator(".paper-context:has(#rasolute-302-groups)");
    await note.locator("li").first().waitFor({state:"visible"});
    const rows = await note.locator("li").allTextContents();
    assert.equal(rows.length, 2);
    assert.match(rows[0], /459 people.*13\.2 months.*6\.6 months/);
    assert.match(rows[1], /500 people.*13\.2 months.*6\.7 months.*same 459 people plus 41 others/);
    assert.match(await note.innerText(), /not a separate estimate for those 41 people.*does not predict how long someone will live.*Neither comparison establishes first-treatment results or an available Australian trial place/s);
    assert.equal(await note.locator("a").getAttribute("href"), doi);
    for (const width of [320,390,768,1280]) {
      await p.setViewportSize({width,height:780});
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await p.emulateMedia({media:"print"});
    assert.equal(await p.locator("#research .paper:visible").count(), 1);
    assert.ok(await note.locator("a").isVisible());
    await p.emulateMedia({media:"screen"});
    await note.locator("summary").press("Space");
    assert.ok(await note.locator("#rasolute-302-groups").isHidden());
    // Navigate to the marker before using its link, rather than reusing the same hash.
    await p.goto(BASE + "pancreatic-cancer-clinical-trials/#marker-ras-mutations");
    await p.locator('#marker-ras-mutations a[href="#rasolute-302-groups"]').press("Enter");
    await note.locator("#rasolute-302-groups").waitFor({state:"visible"});
    assert.deepEqual(p.reg.external, []);
    assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
    assert.deepEqual(p.errors, []);
    // Fresh native fragment arrival without scripts.
    await p.route("**/*.js", route => route.abort());
    await p.goto(BASE + "cancer-clinical-trials/");
    await p.goto(target);
    await p.locator(".paper-context[open] #rasolute-302-groups").waitFor({state:"visible"});
    assert.ok(await note.locator("a").isVisible());
  } finally { await browser.close(); }
});
