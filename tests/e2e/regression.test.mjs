// Regression tests for the second-round audit (docs/AUDIT_ROUND_2.md), T35–T45.
// Same fictional fixtures and blocked-network harness as acceptance.test.mjs.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { launch, openPage, search, registry, BASE } from "./harness.mjs";
import { ctStudy } from "./fixtures.mjs";

const require = createRequire(import.meta.url);
let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const ids = page => page.$$eval("#list .tcard", els => els.map(e => e.dataset.id));
const inGroup = (page, g) => page.$$eval(`#list .grp-${g} .tcard`, els => els.map(e => e.dataset.id));
const card = (page, id) => page.locator(`.view:not(.hidden) .tcard[data-id="${id}"]`).first();
const results = async (page, opts) => { await search(page, opts); await page.waitForFunction(() => { const s = document.querySelector("#status")?.textContent || ""; return (s && !/^Checking/.test(s)) || document.querySelector("#list .empty"); }); };
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(60); };
const clean = async page => { assert.deepEqual(page.errors, [], "no JS errors"); assert.deepEqual(page.reg.external, [], "no requests outside the site and registry"); };
const loc = (facility, city, state, status) => ({ facility, city, state, country: "Australia", ...(status ? { status } : {}), contacts: [] });

// Quiz as a carer, through the real home-page entry point.
async function carerSearch(page, { cancer = "breast", state = "NSW" } = {}) {
  await page.goto(BASE + "index.html#home");
  await page.click('.tw-hero a:has-text("I\'m helping someone I love")');
  await page.waitForFunction(() => location.hash.startsWith("#start"));
  await page.click(`.q-opt[data-k="cancer"][data-v="${cancer}"]`);
  await page.click('.q-opt[data-k="spread"][data-v="unsure"]');
  await page.click('.q-opt[data-k="treated"][data-v="unsure"]');
  await page.click(`.q-opt[data-k="state"][data-v="${state}"]`);
  await page.click("#qNext");
  await page.waitForFunction(() => location.hash.startsWith("#results"));
  await page.waitForSelector("#status:not(:empty), #list .empty");
}

// ---------- 1. Carer entry leads to the real search, in carer language ----------
test("T35 carer CTA opens the real registry search with carer wording, not the fictional workspace", async () => {
  const p = await openPage(browser);
  for (const sel of [".tw-hero", ".tw-end"]) {
    const hrefs = await p.$$eval(`${sel} a`, as => as.map(a => a.getAttribute("href")));
    assert.ok(hrefs.includes("#start?who=carer"), `${sel}: ${hrefs}`);
    assert.ok(!hrefs.includes("#support"), `${sel} must not send carers to the preview`);
  }
  await p.click('.tw-hero a:has-text("I\'m helping someone I love")');
  await p.waitForSelector("#qTitle:has-text(\"person you're helping\")");
  assert.equal(await p.getAttribute('[data-who="carer"]', "aria-pressed"), "true");
  await p.click('.q-opt[data-k="cancer"][data-v="breast"]');
  await p.waitForSelector('#qTitle:has-text("What have they been told about their cancer?")');
  assert.match(await p.textContent("#qOptions"), /spread to other parts of their body/);
  assert.doesNotMatch(await p.textContent("#qOptions"), /my body/);
  await p.click('.q-opt[data-k="spread"][data-v="unsure"]');
  await p.waitForSelector('#qTitle:has-text("Their treatment and location")');
  assert.match(await p.textContent("#qOptions"), /Have they started cancer treatment\?.*Where could they take part\?/s);
  // Switching to "For me" changes the wording, not the answers.
  await p.click('[data-who="self"]');
  assert.match(await p.textContent("#qOptions"), /Have you started cancer treatment\?/);
  await p.click('[data-who="carer"]');
  await p.click('.q-opt[data-k="treated"][data-v="unsure"]'); await p.click('.q-opt[data-k="state"][data-v="NSW"]'); await p.click("#qNext");
  await p.waitForSelector("#list .tcard");
  assert.match(p.url(), /#results/);
  assert.match(await p.textContent("#profChip"), /^Searching for someone you support: Breast cancer/);
  assert.match(await p.textContent("#resSub"), /someone you support.*not confirmed eligibility/);
  assert.match(await card(p, "DEMO-T06").locator(".tc-note").textContent(), /they're eligible/);
  assert.ok((await ids(p)).includes("DEMO-T06"), "real (fixture) registry results, not fictional DEMO-0x studies");
  // Editing keeps the carer choice.
  await p.click("text=Edit answers");
  assert.equal(await p.getAttribute('[data-who="carer"]', "aria-pressed"), "true");
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("tw.profile.v2")).who), "carer");
  await clean(p);
});

// ---------- 2. Plain-English titles, with the registry and scientific titles kept ----------
test("T36 plain-English titles come only from the study's own fields; registry and official titles kept", async () => {
  const p = await openPage(browser);
  const r = await p.evaluate(() => {
    const C = TrialwiseCore;
    return {
      treat: C.plainTitle({ source: "CTGOV", studyType: "INTERVENTIONAL", purpose: "TREATMENT", conditions: ["HER2-positive Breast Cancer"], interventions: [{ name: "DEMO-mab" }, { name: "Placebo" }] }),
      obs: C.plainTitle({ source: "CTGOV", studyType: "OBSERVATIONAL", conditions: ["Non-small Cell Lung Cancer"], interventions: [] }),
      supp: C.plainTitle({ source: "CTGOV", studyType: "INTERVENTIONAL", purpose: "SUPPORTIVE_CARE", conditions: ["Hodgkin Lymphoma"], interventions: [{ name: "Exercise" }] }),
      none: C.plainTitle({ source: "CTGOV", studyType: "INTERVENTIONAL", title: "Registry brief title", conditions: [], interventions: [] }),
      anz: C.plainTitle({ source: "ANZCTR", title: "Public title", officialTitle: "Scientific title" }),
      sum: C.plainSummary({ studyType: "INTERVENTIONAL", phases: ["PHASE2"], allocation: "RANDOMIZED", interventions: [{ name: "Placebo" }] })
    };
  });
  assert.equal(r.treat, "Testing DEMO-mab for HER2-positive breast cancer");
  assert.equal(r.obs, "Observational study of people with non-small cell lung cancer");
  assert.equal(r.supp, "Supportive care study of exercise for people with Hodgkin lymphoma");
  assert.equal(r.none, "Registry brief title");
  assert.equal(r.anz, "Public title");
  assert.match(r.sum, /Phase 2: a study looking at how well a treatment works and its safety\. People are put into groups by chance\. Some people may receive a placebo\./);
  for (const t of Object.values(r)) assert.doesNotMatch(t, /better|effective|breakthrough|cure|best|promising/i);
  await results(p);
  const c = card(p, "DEMO-T06");
  assert.match(await c.locator(".tc-title").textContent(), /^Testing DEMO-drug A for breast cancer$/);
  assert.match(await c.locator(".tc-reg").textContent(), /Registry title: DEMO T06 early breast cancer surgery study/);
  assert.match(await c.locator(".tc-purpose").textContent(), /^Researchers are studying whether DEMO-drug A/);   // plain-language aim; registry wording under details
  assert.match(await c.locator(".tc-registry-aim").textContent(), /From the registry: A fictional study/);
  await c.locator("details.full summary").click();
  assert.match(await c.locator(".full-body").textContent(), /Official \(scientific\) title:/);
  const anz = card(p, "ACTRN12699000011");
  assert.match(await anz.locator(".tc-title").textContent(), /DEMO A11 ANZCTR-only breast study/);
  assert.match(await anz.locator(".tc-reg").textContent(), /Public title from the ANZCTR record/);   // no separate scientific title in this record
});

// ---------- 3. ANZCTR coverage and a visible, differentiated unknown-status section ----------
test("T37 ANZCTR: 'Bowel cancer', trailing-p IDs and missing states are covered and shown as needs checking", async () => {
  const p = await openPage(browser);
  const r = await p.evaluate(() => {
    const C = TrialwiseCore;
    const anz = { source: "ANZCTR", id: "ACTRN12699000020", secondaryIds: [], conditions: ["Bowel cancer"], title: "x", au: [], provenance: [{ source: "ANZCTR", id: "ACTRN12699000020" }] };
    const ct = { source: "CTGOV", id: "DEMO-Z1", secondaryIds: ["ACTRN12699000020p"], au: [], provenance: [{ source: "CTGOV", id: "DEMO-Z1" }] };
    return {
      bowel: C.anzMatchesFor({ cancer: "bowel" }, [anz]).length,
      lung: C.anzMatchesFor({ cancer: "lung" }, [anz]).length,
      merged: C.mergeSources([ct], [anz]).length,
      status: ["Active, not recruiting", "Not yet recruiting", "recruiting", "Stopped early"].map(C.normStatus)
    };
  });
  assert.deepEqual(r, { bowel: 1, lung: 0, merged: 1, status: ["ACTIVE_NOT_RECRUITING", "NOT_YET_RECRUITING", "RECRUITING", "UNKNOWN"] });
  await results(p, { cancer: "bowel" });
  // ClinicalTrials.gov has no bowel fixtures: the ANZCTR-only study must still be visible by default.
  assert.deepEqual(await inGroup(p, "verify"), ["ACTRN12699000012"]);
  const c = card(p, "ACTRN12699000012");
  assert.match(await c.locator(".pill").first().textContent(), /Needs checking: site location not stated/);
  assert.match(await p.textContent("#list .grp-verify .grp-note"), /Missing information doesn't mean a study is closed/);
  assert.equal(await p.locator("#list .grp-verify").evaluate(e => getComputedStyle(e).borderStyle), "dashed");
  await c.locator("details.full summary").click();
  const body = await c.locator(".full-body").textContent();
  assert.match(body, /Contact listed in the ANZCTR record\. Site recruitment status isn't stated/);
  assert.doesNotMatch(body, /contact listed for a recruiting site/i);
  assert.match(await c.locator(".prov a").getAttribute("href"), /ACTRN=12699000012$/);
  await clean(p);
});

// ---------- 4. No contradictory status labels anywhere in the classification matrix ----------
test("T38 recruitment classification matrix: labels, groups and descriptions never contradict", async () => {
  const p = await openPage(browser);
  const bad = await p.evaluate(() => {
    const C = TrialwiseCore, S = ["RECRUITING", "NOT_YET_RECRUITING", "ACTIVE_NOT_RECRUITING", "ENROLLING_BY_INVITATION", "COMPLETED", "WITHDRAWN", "TERMINATED", "SUSPENDED", "UNKNOWN"];
    const closed = ["COMPLETED", "WITHDRAWN", "TERMINATED", "SUSPENDED", "ACTIVE_NOT_RECRUITING", "ENROLLING_BY_INVITATION"];
    const out = [];
    for (const g of S) for (const here of S) for (const away of [null, ...S]) for (const placed of [true, false]) {
      const au = [{ facility: "A", city: "Sydney", state: placed ? "NSW" : "", status: here }];
      if (away) au.push({ facility: "B", city: "Melbourne", state: "VIC", status: away });
      const t = { status: g, au };
      const c = C.classify(t, "NSW"), [k, label] = C.localLabel(c), where = C.whereLine(c);
      const id = `${g}/${placed ? "NSW" : "no-state"}:${here}/VIC:${away}`;
      const positiveHere = /Registry reports recruiting in NSW/.test(label) || /^Recruiting at .* in NSW/.test(where);
      if (c.group === "local" !== positiveHere) out.push(id + " positive wording without a local match (or the reverse): " + label + " | " + where);
      if (c.group === "local" && !(g === "RECRUITING" && placed && here === "RECRUITING")) out.push(id + " local without a recruiting NSW site and recruiting study");
      if (k === "rec" && c.group !== "local") out.push(id + " green badge outside local group");
      if ((c.group === "local" || c.group === "soon") && closed.includes(g)) out.push(id + " closed study shown as open/opening");
      if (c.group === "soon" && !/Not yet recruiting in NSW/.test(label)) out.push(id + " opening-soon label mismatch");
      if (c.group === "verify" && !/Needs checking|not stated/.test(label)) out.push(id + " verify label doesn't say it needs checking");
      if (c.group === "not" && /recruiting in NSW/i.test(label) && !/No confirmed/.test(label)) out.push(id + " not-group label claims recruiting");
      if (!placed && c.group !== "verify" && c.group !== "not" && c.group !== "elsewhere") out.push(id + " site without a state counted as local");
      if (c.group === "elsewhere" && !(g === "RECRUITING" && away === "RECRUITING")) out.push(id + " elsewhere without a recruiting site elsewhere");
    }
    return out;
  });
  assert.deepEqual(bad, []);
  // Section headings in the UI use the same cautious wording.
  await results(p); await p.check("#incNot");
  const heads = await p.$$eval("#list h2.group-h", hs => hs.map(h => h.textContent));
  assert.ok(heads.some(h => /^No confirmed recruiting site in NSW/.test(h)), heads.join(" | "));
  assert.ok(!heads.some(h => /^Not recruiting in/.test(h)), heads.join(" | "));
  // Overall status UNKNOWN with a "recruiting" NSW site: needs checking, never local.
  const reg = registry(); reg.extra = [ctStudy({ id: "DEMO-U01", title: "DEMO U01 overall status unknown", status: "UNKNOWN", locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] })];
  const q = await openPage(browser, { reg }); await results(q);
  assert.ok((await inGroup(q, "verify")).includes("DEMO-U01"));
  assert.match(await card(q, "DEMO-U01").locator(".pill").first().textContent(), /Needs checking: overall study status not stated/);
  assert.match(await card(q, "DEMO-U01").locator(".tc-where").textContent(), /1 site in NSW listed as recruiting/);
  assert.ok(q.reg.calls.some(u => /filter\.overallStatus=RECRUITING%2CNOT_YET_RECRUITING%2CUNKNOWN/.test(u)));
});

// ---------- 5. Incomplete search and outages never read as "no trials" ----------
test("T39 empty, partial and failed searches say what wasn't checked, never 'no trials'", async () => {
  // a) ClinicalTrials.gov fine but nothing local; unknown-status ANZCTR study exists.
  const p = await openPage(browser); await results(p, { cancer: "bowel" });
  const empty = await p.textContent("#noLocal");
  assert.match(empty, /No study in these results confirms a recruiting site in NSW/);
  assert.match(empty, /This is not a finding that there are no trials/);
  assert.match(empty, /1 study lists Australian sites whose recruitment status isn't stated/);
  assert.doesNotMatch(empty, /No recruiting sites found/);
  // b) ClinicalTrials.gov down, ANZCTR copy available.
  const reg = registry(); reg.fail = true;
  const q = await openPage(browser, { reg }); await results(q, { cancer: "bowel" });
  assert.match(await q.textContent("#noLocal"), /We couldn't check which studies are recruiting in NSW/);
  assert.match(await q.textContent("#noLocal"), /couldn't reach ClinicalTrials\.gov/);
  assert.match(await q.textContent("#status"), /^ClinicalTrials\.gov couldn't be checked/);
  // c) No ANZCTR copy configured (optional since 14 Dec 2026): no warning, but the sources note still links ANZCTR.
  const reg2 = registry(); reg2.anzFail = true;
  const r = await openPage(browser, { reg: reg2 }); await results(r);
  assert.doesNotMatch(await r.textContent("#srcNotice"), /ANZCTR/);
  assert.match(await r.textContent("#anzNote"), /Some Australian studies are only on the Australian registry, ANZCTR/);
  // d) Filters hide everything: says so, offers to clear.
  await r.fill("#fText", "zzzz-no-such-word"); await r.waitForSelector("#noMatch");
  assert.match(await r.textContent("#noMatch"), /No studies match your filters.*hidden by the filters you chose.*isn't a finding that there are no trials/s);
  await r.click("#noMatch [data-clear-filters]"); await r.waitForSelector("#list .tcard");
  assert.equal(await r.inputValue("#fText"), "");
  // e) More records than the page cap: warned in the notices and in the empty state.
  const reg3 = registry(); reg3.endless = true;
  const e = await openPage(browser, { reg: reg3 }); await results(e, { cancer: "bowel" });
  assert.match(await e.textContent("#srcNotice"), /Only the first 2,000 were checked, so some studies may be missing/);
  assert.match(await e.textContent("#noLocal"), /returned more studies than we could check/);
  assert.equal(e.reg.calls.filter(u => u.includes("query.cond")).length, 4);
  await clean(p); await clean(q); await clean(e);
});

// ---------- 6. Shortlist re-check is safe against concurrent changes ----------
test("T40 re-check: removal, double clicks, clearing and other-tab changes during a check", async () => {
  const reg = registry(); reg.idsDelay = 700;
  const p = await openPage(browser, { reg }); await results(p);
  for (const id of ["DEMO-T06", "DEMO-T08", "DEMO-T09"]) await p.click(`[data-save="${id}"]`);
  await go(p, "#shortlist");
  await p.click("#recheckBtn");
  assert.equal(await p.getAttribute("#recheckBtn", "aria-busy"), "true");
  await p.evaluate(() => document.querySelector("#recheckBtn").click());           // double click while running
  await card(p, "DEMO-T08").locator("[data-remove]").click();                        // removed mid-check
  await p.waitForSelector("#recheckBtn:not([aria-busy])");
  assert.equal(p.reg.calls.filter(u => u.includes("filter.ids")).length, 1, "only one re-check request");
  assert.equal(await p.locator('#shortList .tcard[data-id="DEMO-T08"]').count(), 0, "removed study stays removed");
  assert.deepEqual(Object.keys(await p.evaluate(() => JSON.parse(localStorage.getItem("tw.shortlist")))).sort(), ["DEMO-T06", "DEMO-T09"]);
  assert.match(await p.textContent("#shortStatus"), /1 study was removed or changed during the check/);
  assert.match(await card(p, "DEMO-T06").textContent(), /Last successful check:/);
  // Clearing during a check: nothing comes back.
  await p.click("#recheckBtn");
  p.once("dialog", d => d.accept());
  await p.click("[data-clear-local]");
  await p.waitForTimeout(900);
  assert.equal(await p.textContent("#shortCount"), "0");
  assert.equal(await p.evaluate(() => localStorage.getItem("tw.shortlist")), null);
  // Another tab removes a study and changes the search answers.
  await results(p);
  await p.click('[data-save="DEMO-T06"]'); await p.click('[data-save="DEMO-T09"]');
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("tw.shortlist")); delete s["DEMO-T09"];
    localStorage.setItem("tw.shortlist", JSON.stringify(s)); window.dispatchEvent(new StorageEvent("storage", { key: "tw.shortlist" }));
    localStorage.setItem("tw.profile.v2", JSON.stringify({ cancer: "lung", spread: "unsure", treated: "unsure", state: "NSW" }));
    window.dispatchEvent(new StorageEvent("storage", { key: "tw.profile.v2" }));
  });
  await p.waitForSelector('.tcard[data-id="DEMO-L01"]');
  assert.equal(await p.textContent("#shortCount"), "1");
  assert.match(await p.textContent("#resTitle"), /Lung cancer/);
  await clean(p);
});

// ---------- 7. Sorting and filtering ----------
test("T41 sort and filter controls: type, phase, keyword, freshness; sections and counts stay honest", async () => {
  const reg = registry(); reg.extra = [ctStudy({ id: "DEMO-S01", title: "DEMO S01 stale listing", status: "RECRUITING", updated: "2024-01-10", phases: ["PHASE4"],
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] })];
  const p = await openPage(browser, { reg }); await results(p);
  for (const id of ["sortBy", "fType", "fPhase", "fText", "fFresh"]) assert.equal(await p.locator(`label[for="${id}"], label:has(#${id})`).count() > 0, true, id + " has a label");
  await p.selectOption("#sortBy", "phaseEarly");
  assert.equal((await inGroup(p, "local"))[0], "DEMO-T07");                 // the only phase 1 study
  await p.selectOption("#sortBy", "phaseLate");
  assert.equal((await inGroup(p, "local"))[0], "DEMO-S01");                 // phase 4
  await p.selectOption("#sortBy", "updated");
  assert.equal((await inGroup(p, "local")).at(-1), "DEMO-S01");             // oldest last
  await p.selectOption("#fType", "OBSERVATIONAL");
  assert.deepEqual(await inGroup(p, "local"), ["DEMO-T10"]);
  assert.match(await p.textContent("#status"), /hidden by your filters/);
  await p.selectOption("#fType", ""); await p.selectOption("#fPhase", "3");
  assert.deepEqual(await inGroup(p, "local"), ["DEMO-T08"]);
  await p.selectOption("#fPhase", ""); await p.fill("#fText", "basket"); await p.waitForTimeout(400);
  assert.deepEqual(await ids(p), ["DEMO-T07"]);
  await p.fill("#fText", ""); await p.check("#fFresh"); await p.waitForTimeout(400);
  assert.ok(!(await ids(p)).includes("DEMO-S01"));
  assert.ok((await inGroup(p, "verify")).includes("ACTRN12699000011"), "ANZCTR copy has no update date, so it isn't hidden as stale");
  await p.click("#fReset");
  assert.equal(await p.inputValue("#sortBy"), "suggested");
  assert.ok((await ids(p)).includes("DEMO-S01"));
  // Section order never changes with sorting: local recruiting first.
  await p.selectOption("#sortBy", "updated");
  assert.equal(await p.$eval("#list .grp", g => g.className), "grp grp-local");
  await clean(p);
});

// ---------- 8. Home page: legacy tiles and redundant sections removed, V2 direction kept ----------
test("T42 home: no diagnosis photo tiles, cancer rail, photo split or teaser; V2 hero and statement kept", async () => {
  const p = await openPage(browser);
  const home = p.locator("#view-home");
  for (const sel of [".tile", ".tiles", "#cancerRail", ".rail", ".split-photo", ".updates-sheet"]) assert.equal(await home.locator(sel).count(), 0, sel);
  const html = await home.innerHTML();
  assert.doesNotMatch(html, /people-[1-4]\.jpg|I've just been diagnosed|My cancer has come back/);
  assert.equal((await p.textContent("#view-home h1")).trim(), "Explore clinical trials together.");
  assert.match(await p.textContent("#twMission"), /Clinical trials shouldn't be a conversation we leave until last\./);
  assert.equal(await p.textContent("#twMission em"), "leave until last.");
  assert.match(await p.textContent(".tw-facts"), /No drug company or hospital pays to be listed or ranked/);
  assert.equal(await p.title(), "Trialwise: Explore clinical trials together");
  await clean(p);
});

// ---------- 9. Preview routes are consistent ----------
test("T43 account, patient, carer and sponsor previews: consistent labels, headings and links", async () => {
  const p = await openPage(browser);
  for (const r of ["account", "dashboard", "profile", "updates", "preferences", "support", "research"]) {
    await go(p, "#" + r);
    const v = p.locator("#view-" + r);
    assert.equal(await v.locator("h1").count(), 1, r + " has one h1");
    assert.equal(await v.locator(".d-head .tag").first().textContent(), "Preview", r);
    assert.ok(await p.isVisible("#demoBanner"), r + " shows the preview banner");
    assert.doesNotMatch(await v.textContent(), /(^|[^a-z])Recruiting(?! study)/, r + ": bare 'Recruiting' label");
  }
  // Same cancer list as the live quiz.
  await go(p, "#profile");
  const opts = await p.$$eval("#dpC option", os => os.map(o => o.value));
  for (const k of ["breast", "lung", "bowel", "blood", "ovary", "meso", "unsure"]) assert.ok(opts.includes(k), k);
  // Carer workspace links to the real search for the active person.
  await go(p, "#support");
  const href = await p.getAttribute('#view-support a:has-text("Search real registry listings")', "href");
  assert.equal(href, "#start?who=carer&cancer=breast&state=NSW");
  await p.click('#view-support a:has-text("Search real registry listings")');
  // Cancer type and state are pre-filled, so the quiz opens at the next question, in carer wording.
  await p.waitForSelector('#qTitle:has-text("What have they been told about their cancer?")');
  // Demo sign-in labels stay "Preview".
  await go(p, "#account"); await p.click('[data-d="createCarer"]');
  // The preview no longer takes over the main navigation (the real account owns it); its own bar says it's a demo.
  await p.waitForFunction(() => location.hash === "#support" && /Signed in as a demo carer/.test(document.querySelector("#view-support").textContent));
  assert.doesNotMatch(await p.textContent("#navAccount"), /People I support/);
  assert.equal((await p.textContent("#view-support h1")).trim(), "People I support");
  await clean(p);
});

// ---------- 10/11. Accessibility (axe), printing and mobile ----------
test("T44 axe: no serious or critical WCAG 2.2 AA violations on main routes (desktop and 390px)", async () => {
  const axe = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
  const found = [];
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    const p = await openPage(browser, { viewport, reducedMotion: "reduce" }); await results(p);
    await p.click('[data-save="DEMO-T06"]');
    for (const r of ["home", "results", "shortlist", "words", "about", "start", "account", "dashboard", "updates", "preferences", "support", "research"]) {
      await go(p, "#" + r); await p.waitForTimeout(120);
      await p.addScriptTag({ content: axe });
      const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }))
        .violations.filter(x => x.impact === "serious" || x.impact === "critical").map(x => `${x.id}: ${x.nodes.slice(0, 3).map(n => n.target.join(" ")).join(", ")}`));
      v.forEach(x => found.push(`${viewport.width}px #${r} ${x}`));
    }
  }
  assert.deepEqual(found, []);
});

test("T45 print: carer printout wording, plain and registry titles, print CSS hides the site chrome", async () => {
  const p = await openPage(browser); await carerSearch(p);
  await p.click('[data-save="DEMO-T06"]');
  await go(p, "#shortlist"); await p.check("#printProfile"); await p.click("#printBtn");
  const sheet = await p.textContent("#printSheet");
  assert.match(sheet, /Clinical trials we'd like to discuss/);
  assert.match(sheet, /About the person I support \(as I reported it\): Breast cancer/);
  assert.match(sheet, /Do they meet the requirements/);
  assert.match(sheet, /Testing DEMO-drug A for breast cancer/);
  assert.match(sheet, /Registry title\s*DEMO T06 early breast cancer surgery study/);
  await p.emulateMedia({ media: "print" });
  assert.equal(await p.$eval("header.top", e => getComputedStyle(e).display), "none");
  assert.equal(await p.$eval("#printSheet", e => getComputedStyle(e).display), "block");
  assert.equal(await p.$eval("#view-shortlist", e => getComputedStyle(e).display), "none");
  // Mobile: results with the unknown-status section and controls don't overflow.
  const m = await openPage(browser, { viewport: { width: 390, height: 844 } }); await results(m);
  assert.equal(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await m.$eval("#rcWrap", d => d.open), false, "filters start folded on phones");
  await m.click("#rcWrap > summary"); assert.ok(await m.isVisible("#sortBy"));
  assert.equal(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.ok(await m.isVisible("#list .grp-verify"));
  await clean(p); await clean(m);
});

// ---------- 12. Accounts: email code, no password; My Trialwise; alerts; demo accounts ----------
async function codeSignIn(page, email, { name = "", carer = false, alerts = null } = {}) {
  await page.waitForSelector("#authSheet[open] #authEmailIn");
  await page.fill("#authEmailIn", email); await page.click("#authEmail button[type=submit]");
  await page.waitForSelector("#authShown");
  assert.equal(await page.locator("#authSheet input[type=password]").count(), 0, "no password field");
  await page.fill("#authCodeIn", "000000"); await page.click("#authCode button[type=submit]");
  assert.match(await page.textContent("#authErr"), /didn't match/);
  await page.fill("#authCodeIn", await page.textContent("#authShown")); await page.click("#authCode button[type=submit]");
  if (await page.locator("#authSetup").count()) {
    if (carer) await page.check('input[name=atype][value=carer]');
    if (name) await page.fill("#authName", name);
    if (alerts !== null) await page.setChecked("#authAlerts", alerts);
    await page.click("#authSetup button[type=submit]");
  }
  await page.waitForFunction(() => !document.querySelector("#authSheet[open]"));
}

test("T46 saving as a guest: email code sign-in finishes the save; returning visit lands on My Trialwise", async () => {
  const p = await openPage(browser, { signedIn: false }); await results(p);
  await p.click('[data-save="DEMO-T06"]');
  await codeSignIn(p, "sam@example.com", { name: "Sam" });
  assert.match(p.url(), /#results/);
  assert.equal(await p.textContent("#shortCount"), "1");
  assert.equal(await p.getAttribute('[data-save="DEMO-T06"]', "aria-pressed"), "true");
  // Come back later: land on My Trialwise.
  await p.goto(BASE + "index.html"); await p.waitForSelector("#view-my:not(.hidden) .my-metrics");
  assert.equal((await p.textContent("#myTitle")).trim(), "Welcome back, Sam.");
  assert.match(await p.textContent("#view-my .my-metrics"), /1\s*Saved trial/);
  assert.match(await p.textContent("#view-my"), /Has anything changed since we last spoke\?/);
  assert.match(await p.textContent("#view-my"), /1 saved trial to discuss with your oncologist/);
  await p.click('[data-changed="none"]');
  assert.match(await p.textContent("#toast"), /same answers/);
  // Sign out: back to guest, no account in storage; signing in again with the same email skips setup.
  assert.equal(await p.locator(".my-side .my-signout").count(), 0, "sign out lives in Settings only");
  await go(p, "#my?p=settings"); await p.click("#view-my .my-signout");
  assert.equal(await p.evaluate(() => localStorage.getItem("tw.session")), null);
  assert.equal((await p.textContent("#navAccount .acct-label")).trim(), "Sign in");
  await p.click("#navAccount"); await codeSignIn(p, "sam@example.com");
  assert.match(await p.textContent("#navAccount"), /My Trialwise/);
  await clean(p);
});

test("T47 no local results: alert card sets up alerts through the same email code, never a password", async () => {
  const p = await openPage(browser, { signedIn: false }); await results(p, { cancer: "bowel" });
  const card = p.locator("#noLocal .alert-card");
  assert.match(await card.textContent(), /New trials open regularly\..*Free\. Optional\. Unsubscribe at any time\./s);
  await p.fill("#alertEmail", "pat@example.com"); await p.click("#noLocal >> text=Set up trial alerts");
  assert.equal(await p.inputValue("#authEmailIn"), "pat@example.com");
  await p.click("#authEmail button[type=submit]");
  await p.fill("#authCodeIn", await p.textContent("#authShown")); await p.click("#authCode button[type=submit]");
  assert.equal(await p.isChecked("#authAlerts"), true, "alerts pre-ticked when asked for");
  await p.click("#authSetup button[type=submit]");
  await p.waitForSelector("#noLocal .alert-card.on");
  assert.match(await p.textContent("#noLocal"), /Trial alerts are on/);
  assert.equal(JSON.parse(await p.evaluate(() => localStorage.getItem("tw.session"))).alerts, true);
  await clean(p);
});

test("T48 demo accounts switcher: top-centre menu switches guest, patient, returning patient, carer and sponsor views", async () => {
  const p = await openPage(browser, { signedIn: false });
  const box = await p.locator("#demoBtn").boundingBox();
  assert.ok(Math.abs(box.x + box.width / 2 - 640) < 40 && box.y < 30, "button sits at the top centre");
  const pick = async id => { await p.click("#demoBtn"); await p.click(`#demoMenu [data-persona="${id}"]`); };
  await pick("returning"); await p.waitForSelector("#view-my:not(.hidden) .my-new h2:not(:has-text('Checking'))");
  assert.match(await p.textContent("#demoBtn"), /Sam · returning patient/);
  assert.match(await p.textContent("#view-my"), /Breast cancer · NSW/);
  assert.ok(+(await p.textContent("#shortCount")) > 0);
  await pick("carer"); await p.waitForFunction(() => /Alex/.test(document.querySelector("#myTitle").textContent));
  assert.match(await p.textContent("#view-my"), /for someone you support/);
  assert.match(await p.textContent("#navAccount"), /My carer workspace/);
  await pick("research"); await p.waitForFunction(() => location.hash === "#research");
  await pick("guest"); await p.waitForFunction(() => location.hash === "#home");
  assert.equal((await p.textContent("#navAccount .acct-label")).trim(), "Sign in");
  assert.equal(await p.evaluate(() => localStorage.getItem("tw.session")), null);
  await clean(p);
});

// ---------- 12. Resources: cancer types, treatments and medical words ----------
test("T49 resources: nav link, cancer and treatment pages, treatment links on trial cards, fallback page, #words redirect", async () => {
  const reg = registry();
  reg.extra.push(ctStudy({ id: "DEMO-R01", title: "DEMO R01 resources link study", status: "RECRUITING", minAge: "18 Years",
    summary: "This fictional study tests an immunotherapy medicine. It is used only for automated tests.",
    interventions: [{ name: "DEMO-mab Z", type: "BIOLOGICAL" }, { name: "Stereotactic radiation", type: "RADIATION" }],
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] }));
  const p = await openPage(browser, { reg });
  const h1s = () => p.$$eval("#view-resources h1", els => els.map(e => e.textContent.trim()));
  const at = async h => { await p.waitForFunction(x => location.hash === x, h); await p.waitForTimeout(60); };
  // Nav: "Resources" replaces "Medical words" and is marked current on every Resources page.
  const nav = p.locator('#navLinks a[data-nav="resources"]');
  assert.equal((await nav.textContent()).trim(), "Resources");
  assert.equal(await p.locator('#navLinks a[href="#words"]').count(), 0);
  await nav.click(); await at("#resources");
  assert.deepEqual(await h1s(), ["Resources"]);
  assert.equal(await nav.getAttribute("aria-current"), "page");
  for (const h of ["Cancer types", "Types of treatment", "Medical words"]) assert.equal(await p.locator(`#view-resources h2:text-is("${h}")`).count(), 1, h);
  // Cancer page: one h1, quiz link pre-filled with the cancer type, Australian sources, doctor note.
  await p.click('#view-resources a[href="#resources/cancer/breast"]'); await at("#resources/cancer/breast");
  assert.deepEqual(await h1s(), ["Breast cancer"]);
  assert.equal(await p.evaluate(() => document.activeElement.textContent.trim()), "Breast cancer", "focus moves to the page heading");
  assert.equal(await nav.getAttribute("aria-current"), "page");
  assert.equal(await p.getAttribute('#view-resources a:has-text("Find trials for breast cancer")', "href"), "#start?who=self&cancer=breast");
  assert.ok(await p.locator('#view-resources a[href^="https://www.cancer.org.au/"]').count() >= 1);
  assert.match(await p.textContent("#view-resources"), /Talk to your doctor/);
  // Treatment page.
  await p.click('#view-resources .res-chips a[href="#resources/treatment/chemotherapy"]'); await at("#resources/treatment/chemotherapy");
  assert.deepEqual(await h1s(), ["Chemotherapy"]);
  for (const h of ["What it is", "How it is given", "What it might mean in a trial", "Questions to ask your doctor", "Talk to your doctor"]) assert.equal(await p.locator(`#view-resources h2:text-is("${h}")`).count(), 1, h);
  // Treatment words on a trial card lead to their page.
  await results(p);
  await card(p, "DEMO-R01").locator("summary").click();
  await card(p, "DEMO-R01").locator('.tc-registry-aim a.g:text-is("immunotherapy")').click(); await at("#resources/treatment/immunotherapy");
  assert.deepEqual(await h1s(), ["Immunotherapy"]);
  // Interventions: a known treatment type goes to its guide, anything else to a fallback page.
  await go(p, "#results"); await card(p, "DEMO-R01").locator("summary").click();
  await card(p, "DEMO-R01").locator('a.tlink:text-is("Stereotactic radiation")').click(); await at("#resources/treatment/radiotherapy");
  assert.deepEqual(await h1s(), ["Radiotherapy"]);
  await go(p, "#results"); await card(p, "DEMO-R01").locator("summary").click();
  await card(p, "DEMO-R01").locator('a.tlink:text-is("DEMO-mab Z")').click();
  await p.waitForFunction(() => location.hash.startsWith("#resources/treatment/demo-mab-z")); await p.waitForTimeout(60);
  assert.deepEqual(await h1s(), ["DEMO-mab Z"]);
  assert.match(await p.textContent("#view-resources"), /We don't have a plain-English page for this yet\..*biological medicine/s);
  // Unknown slugs never show a blank page.
  await go(p, "#resources/treatment/not-a-real-treatment");
  assert.deepEqual(await h1s(), ["Not a real treatment"]);
  assert.match(await p.textContent("#view-resources"), /We don't have a plain-English page for this yet/);
  assert.equal(await p.locator('#view-resources a[href="#resources/treatment"]').count() >= 1, true);
  assert.equal(await p.locator('#view-resources a[href^="https://www.eviq.org.au/"]').count(), 1);
  // Old #words link redirects to the Medical words section; treatment words there link to their guide.
  await go(p, "#words"); await at("#resources/words");
  assert.deepEqual(await h1s(), ["Medical words, in plain English"]);
  assert.ok(await p.locator("#wordsBody tr").count() > 60);
  assert.equal(await p.locator('#wordsBody a[href="#resources/treatment/chemotherapy"]').count(), 1);
  assert.equal(await p.locator('footer a[href="#words"]').count(), 0);
  assert.equal(await p.locator('footer a[href="#resources/words"]').count(), 1);
  await clean(p);
  // Accessibility, overflow and tap targets on Resources pages (desktop and 390px).
  const axe = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
  const found = [];
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    const m = await openPage(browser, { viewport, reducedMotion: "reduce" });
    for (const r of ["resources", "resources/cancer", "resources/cancer/meso", "resources/treatment", "resources/treatment/placebo", "resources/treatment/xyz", "resources/words"]) {
      await go(m, "#" + r); await m.waitForTimeout(80);
      assert.equal(await m.$$eval("#view-resources h1", els => els.length), 1, r + " has one h1");
      assert.equal(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "overflow on #" + r);
      const small = await m.$$eval("#view-resources a.btn, #view-resources .res-grid a, #view-resources .res-chips a, #view-resources .res-crumbs a", els => els
        .filter(e => e.offsetParent).map(e => [e.textContent.trim().slice(0, 30), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 44));
      assert.deepEqual(small, [], "targets under 44px on #" + r);
      await m.addScriptTag({ content: axe });
      const v = await m.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }))
        .violations.filter(x => x.impact === "serious" || x.impact === "critical").map(x => `${x.id}: ${x.nodes.slice(0, 3).map(n => n.target.join(" ")).join(", ")}`));
      v.forEach(x => found.push(`${viewport.width}px #${r} ${x}`));
    }
    await clean(m);
  }
  assert.deepEqual(found, []);
});

test("T50 My Trialwise: progress stages drive the printout; Discover shows real new studies; mark all read clears the bell", async () => {
  const p = await openPage(browser, { signedIn: false });
  await p.click("#demoBtn"); await p.click('#demoMenu [data-persona="returning"]');
  await p.waitForSelector("#view-my:not(.hidden) .my-new h2:not(:has-text('Checking'))");
  for (const t of ["Overview", "Discover", "My trials", "My resources", "Settings"]) assert.equal(await p.locator("#mySide a", { hasText: t }).count(), 1, t);
  const bell = +(await p.textContent("#mySide .num"));
  assert.ok(bell > 0, "bell shows new updates");
  await go(p, "#my?p=discover");
  assert.equal(await p.locator("#view-my .my-event").count(), bell);
  assert.match(await p.textContent("#view-my .my-event"), /New study listed/);
  await p.click("[data-mark-read]");
  assert.equal(await p.locator("#mySide .num").count(), 0);
  await go(p, "#my?p=trials"); await p.waitForFunction(() => location.hash === "#shortlist");
  const sel = p.locator("#shortList select[data-stage]").first(); const id = await sel.getAttribute("data-stage");
  assert.equal(await sel.inputValue(), "To review");
  await sel.selectOption("Ready to discuss");
  assert.match(await p.textContent("#toast"), /your own notes, not a clinical assessment/);
  const entry = await p.evaluate(i => JSON.parse(localStorage.getItem("tw.shortlist"))[i], id);
  assert.equal(entry.stage, "Ready to discuss"); assert.equal(entry.selected, true);
  await go(p, "#shortlist");
  assert.equal(await p.inputValue(`#shortList select[data-stage="${id}"]`), "Ready to discuss");
  await go(p, "#my?p=foryou");
  assert.ok(await p.locator('#view-my a[href="#resources/cancer/breast"]').count() > 0, "links into Resources for the user's cancer");
  await clean(p);
});
