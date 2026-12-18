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
// The "Filter and sort" panel starts folded; tests that use its controls open it (openFilters: false keeps the default).
const results = async (page, opts, { openFilters = true } = {}) => { await search(page, opts); await page.waitForFunction(() => { const s = document.querySelector("#status")?.textContent || ""; return (s && !/^Checking/.test(s)) || document.querySelector("#list .empty"); });
  if (openFilters) await page.evaluate(() => { const d = document.querySelector("#rcWrap"); if (d) d.open = true; }); };
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(60); };
const clean = async page => { assert.deepEqual(page.errors, [], "no JS errors"); assert.deepEqual(page.reg.external, [], "no requests outside the site and registry"); };
const loc = (facility, city, state, status) => ({ facility, city, state, country: "Australia", ...(status ? { status } : {}), contacts: [] });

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
  await c.locator("summary.tc-more").click();
  assert.doesNotMatch(await c.locator(".full-body").textContent(), /Official \(scientific\) title:/, "not repeated when it matches the registry title");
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
  await c.locator("summary.tc-more").click();
  const body = await c.locator(".full-body").textContent();
  assert.match(body, /ANZCTR contact\. Ask them if the site is recruiting/);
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
  assert.match(await p.textContent("#status"), /hidden by filters/);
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
  // Home evidence section replaced by a patient trial preview (owner, 14 Dec 2026); the neutrality statement lives on About.
  assert.match(await p.textContent("#view-about"), /No drug company, hospital or recruiter pays to be listed or ranked/);
  assert.equal(await p.title(), "Trialwise: Explore clinical trials together");
  await clean(p);
});

// ---------- 9. Preview routes are consistent ----------
test("T43 single-patient product: no carer journeys, accounts or wording anywhere a patient can reach", async () => {
  const p = await openPage(browser, { signedIn: false });
  assert.equal(await p.locator('a[href*="who=carer"], [data-who]').count(), 0);
  assert.doesNotMatch(await p.textContent("#view-home"), /someone I love|someone you support|carer workspace/i);
  assert.doesNotMatch(await p.textContent("footer"), /People I support/);
  // A carer link from before is ignored: the quiz is worded for the patient.
  await go(p, "#start?who=carer&cancer=breast&state=NSW");
  assert.equal(await p.getAttribute("#view-start", "aria-label"), "Find trials for me");
  assert.doesNotMatch(await p.textContent("#qTitle"), /they|their/i);
  // The research preview keeps its single heading and Preview tag.
  await go(p, "#research");
  assert.equal(await p.locator("#view-research h1").count(), 1);
  assert.equal(await p.locator("#view-research .d-head .tag").first().textContent(), "Preview");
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

test("T45 print: patient printout wording, plain and registry titles, print CSS hides the site chrome", async () => {
  const p = await openPage(browser); await results(p);
  await p.click('[data-save="DEMO-T06"]');
  await go(p, "#shortlist"); await p.check("#printProfile"); await p.click("#printBtn");
  const sheet = await p.textContent("#printSheet");
  assert.match(sheet, /Clinical trials I'd like to discuss/);
  assert.match(sheet, /About me \(self-reported\): Breast cancer/);
  assert.doesNotMatch(sheet, /person I support|Do they meet/);
  assert.match(sheet, /Testing DEMO-drug A for breast cancer/);
  assert.match(sheet, /Registry title\s*DEMO T06 early breast cancer surgery study/);
  await p.emulateMedia({ media: "print" });
  assert.equal(await p.$eval("header.top", e => getComputedStyle(e).display), "none");
  assert.equal(await p.$eval("#printSheet", e => getComputedStyle(e).display), "block");
  assert.equal(await p.$eval("#view-shortlist", e => getComputedStyle(e).display), "none");
  // Mobile: results with the unknown-status section and controls don't overflow.
  const m = await openPage(browser, { viewport: { width: 390, height: 844 } }); await results(m, undefined, { openFilters: false });
  assert.equal(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await m.$eval("#rcWrap", d => d.open), false, "filters start folded");
  await m.click("#rcWrap > summary"); assert.ok(await m.isVisible("#sortBy"));
  assert.equal(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.ok(await m.isVisible("#list .grp-verify"));
  await clean(p); await clean(m);
});

// ---------- 12. Accounts: email code, no password; My Trialwise; alerts; demo accounts ----------
async function codeSignIn(page, email, { name = "", alerts = null } = {}) {
  await page.waitForSelector("#authSheet[open] #authEmailIn");
  await page.fill("#authEmailIn", email); await page.click("#authEmail button[type=submit]");
  await page.waitForSelector("#authShown");
  assert.equal(await page.locator("#authSheet input[type=password]").count(), 0, "no password field");
  await page.fill("#authCodeIn", await page.textContent("#authShown")); await page.click("#authCode button[type=submit]");
  if (await page.locator("#authSetup").count()) {
    if (name) await page.fill("#authName", name);
    if (alerts !== null) await page.setChecked("#authAlerts", alerts);
    await page.click("#authSetup button[type=submit]");
  }
  await page.waitForFunction(() => !document.querySelector("#authSheet[open]"));
}

test("T46 a guest finishing the questions signs in with an email code and lands on My matches; returning visit says welcome back", async () => {
  const p = await openPage(browser, { signedIn: false }); await results(p);
  await codeSignIn(p, "sam@example.com", { name: "Sam" });
  assert.match(p.url(), /#my$/);
  await p.waitForSelector("#list .tcard:visible");
  await p.click('[data-save="DEMO-T06"]');
  assert.equal(await p.textContent("#shortCount"), "1");
  assert.equal(await p.getAttribute('[data-save="DEMO-T06"]', "aria-pressed"), "true");
  // Come back later: land on My matches, with a light check-in.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("tw.session")); s.lastVisit = new Date(Date.now() - 5 * 864e5).toISOString(); localStorage.setItem("tw.session", JSON.stringify(s)); });
  await p.goto(BASE + "registry.html"); await p.waitForSelector("#view-results:not(.hidden) #list .tcard");
  assert.equal(await p.evaluate(() => location.hash), "#my");
  assert.match(await p.textContent("#myCheck"), /Welcome back, Sam\. Has anything changed since we last spoke\?/);
  await p.click('[data-changed="none"]');
  assert.match(await p.textContent("#toast"), /same answers/);
  assert.equal(await p.textContent("#myCheck"), "");
  // Sign out lives in Settings only: back to guest, no account in storage; signing in again with the same email skips setup.
  assert.equal(await p.locator(".my-side .my-signout").count(), 0);
  await go(p, "#my?p=settings"); await p.click("#view-my .my-signout");
  assert.equal(await p.evaluate(() => localStorage.getItem("tw.session")), null);
  assert.equal((await p.textContent("#navAccount .acct-label")).trim(), "Your dashboard");
  await p.click("#navAccount"); await codeSignIn(p, "sam@example.com");
  assert.match(await p.textContent("#navAccount"), /Your dashboard/);
  assert.equal(await p.getAttribute("#brandLink", "href"), "#home", "the logo always goes home");
  await clean(p);
});

test("T47 no local results: the gate says what was checked; after the email code, the alert card turns alerts on", async () => {
  const p = await openPage(browser, { signedIn: false }); await results(p, { cancer: "bowel" });
  await p.click("#authSheet >> text=Not now");
  assert.match(await p.textContent("#resGate"), /We checked \d+ stud(y|ies) for bowel cancer/);
  await p.click('#resGate [data-signin="results"]');
  await codeSignIn(p, "pat@example.com", { alerts: false });
  const card = p.locator("#noLocal .alert-card");
  assert.match(await card.textContent(), /New trials open regularly\..*Free\. Optional\. Unsubscribe at any time\./s);
  assert.equal(await p.locator("#alertEmail").count(), 0, "signed in: no email field");
  await p.click("#noLocal >> text=Set up trial alerts");
  await p.waitForSelector("#noLocal .alert-card.on");
  assert.match(await p.textContent("#noLocal"), /Trial alerts are on/);
  assert.equal(JSON.parse(await p.evaluate(() => localStorage.getItem("tw.session"))).alerts, true);
  await clean(p);
});

test("T48 demo accounts switcher: top-centre menu switches guest, new patient, returning patient and sponsor views", async () => {
  const p = await openPage(browser, { signedIn: false });
  const box = await p.locator("#demoBtn").boundingBox();
  assert.ok(Math.abs(box.x + box.width / 2 - 640) < 40 && box.y < 30, "button sits at the top centre");
  const pick = async id => { await p.click("#demoBtn"); await p.click(`#demoMenu [data-persona="${id}"]`); };
  assert.equal(await p.locator('#demoMenu [data-persona="carer"]').count(), 0, "no carer persona");
  await pick("returning"); await p.waitForSelector("#view-results:not(.hidden) #list .tcard");
  assert.match(await p.textContent("#demoBtn"), /Sam · returning patient/);
  assert.match(await p.textContent("#profChip"), /Breast cancer/);
  assert.ok(+(await p.textContent("#shortCount")) > 0);
  await pick("research"); await p.waitForFunction(() => location.hash === "#research");
  await pick("guest"); await p.waitForFunction(() => location.hash === "#home");
  assert.equal(await p.getAttribute("#navAccount", "data-signin"), "");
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
  // The header is Home and Your dashboard only; Resources is in the footer.
  assert.deepEqual(await p.$$eval("header.top .top-ctas a", els => els.map(e => e.querySelector(".acct-label")?.textContent.trim() || e.textContent.trim())), ["Home", "Your dashboard"]);
  const nav = p.locator('footer a[href="#resources"]');
  await nav.click(); await at("#resources");
  assert.deepEqual(await h1s(), ["Resources"]);
  for (const h of ["Cancer types", "Types of treatment", "Medical words"]) assert.equal(await p.locator(`#view-resources h2:text-is("${h}")`).count(), 1, h);
  // Cancer page: one h1, quiz link pre-filled with the cancer type, Australian sources, doctor note.
  await p.click('#view-resources a[href="#resources/cancer/breast"]'); await at("#resources/cancer/breast");
  assert.deepEqual(await h1s(), ["Breast cancer"]);
  assert.equal(await p.evaluate(() => document.activeElement.textContent.trim()), "Breast cancer", "focus moves to the page heading");
  assert.equal(await p.getAttribute('#view-resources a:has-text("Find trials for breast cancer")', "href"), "#start?who=self&cancer=breast");
  assert.ok(await p.locator('#view-resources a[href^="https://www.cancer.org.au/"]').count() >= 1);
  assert.match(await p.textContent("#view-resources"), /Talk to your doctor/);
  // Treatment page.
  await p.click('#view-resources .res-chips a[href="#resources/treatment/chemotherapy"]'); await at("#resources/treatment/chemotherapy");
  assert.deepEqual(await h1s(), ["Chemotherapy"]);
  for (const h of ["What it is", "How it is given", "What it might mean in a trial", "Questions to ask your doctor", "Talk to your doctor"]) assert.equal(await p.locator(`#view-resources h2:text-is("${h}")`).count(), 1, h);
  // Treatment words on a trial card lead to their page.
  await results(p);
  await card(p, "DEMO-R01").locator("summary.tc-more").click();
  await card(p, "DEMO-R01").locator('.tc-registry-aim a.g:text-is("immunotherapy")').click(); await at("#resources/treatment/immunotherapy");
  assert.deepEqual(await h1s(), ["Immunotherapy"]);
  // Interventions: a known treatment type goes to its guide, anything else to a fallback page.
  await go(p, "#results"); await card(p, "DEMO-R01").locator("summary.tc-more").click();
  await card(p, "DEMO-R01").locator('a.tlink:text-is("Stereotactic radiation")').click(); await at("#resources/treatment/radiotherapy");
  assert.deepEqual(await h1s(), ["Radiotherapy"]);
  await go(p, "#results"); await card(p, "DEMO-R01").locator("summary.tc-more").click();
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

test("T50 My Trialwise: Discover inbox shows real updates, View study opens it on My matches, mark all read; stages drive the printout", async () => {
  const p = await openPage(browser, { signedIn: false });
  await p.click("#demoBtn"); await p.click('#demoMenu [data-persona="returning"]');
  await p.waitForSelector("#view-results:not(.hidden) #list .tcard");
  const side = "#view-results .my-side-links";
  for (const t of ["My matches", "Discover", "My trials", "Settings"]) assert.equal(await p.locator(side + " a", { hasText: t }).count(), 1, t);
  assert.equal(await p.getAttribute(side + " a[aria-current=page]", "href"), "#my");
  const bell = +(await p.textContent(side + " .num"));
  assert.ok(bell > 0, "Discover shows a count of unread updates");
  await go(p, "#my?p=discover"); await p.waitForSelector("#view-my .ev");
  assert.equal((await p.textContent("#myTitle")).trim(), "Your research updates");
  assert.equal(await p.locator("#view-my .ev.unread").count(), bell);
  assert.match(await p.textContent("#inboxH"), new RegExp(bell + " unread"));
  assert.match(await p.textContent("#view-my .ev-search"), /Based on your saved search.*Breast cancer · New South Wales/s);
  assert.equal(await p.getAttribute("#view-my .my-head-action", "href"), "#my?p=settings");
  assert.equal(await p.locator("#view-my .ev-how").count(), 0, "no How research updates work explainer");
  // Upcoming study: notify me when it opens.
  const w = p.locator("#view-my [data-watch]").first();
  if (await w.count()) { await w.click(); assert.match(await p.textContent("#toast"), /starts recruiting/); assert.equal(await p.getAttribute("#view-my [data-watch]", "aria-pressed"), "true"); }
  // View study: opens My matches at that study, with its details open.
  const link = p.locator('#view-my .ev[data-ev="new"] a:has-text("View study")').first();
  const id = decodeURIComponent((await link.getAttribute("href")).split("study=")[1]);
  await link.click(); await p.waitForSelector("#list .tcard.tc-focus");
  assert.equal(await p.getAttribute("#list .tcard.tc-focus", "data-id"), id);
  assert.equal(await p.$eval("#list .tcard.tc-focus details.full", d => d.open), true);
  await go(p, "#my?p=discover"); await p.click("[data-mark-read]");
  assert.equal(await p.locator("#mySide .num").count(), 0);
  assert.equal(await p.locator("#view-my .ev.unread").count(), 0);
  await go(p, "#my?p=trials"); await p.waitForFunction(() => location.hash === "#shortlist");
  const sel = p.locator("#shortList select[data-stage]").first(); const sid = await sel.getAttribute("data-stage");
  assert.equal(await sel.inputValue(), "To review");
  await sel.selectOption("Ready to discuss");
  assert.match(await p.textContent("#toast"), /your own notes, not a clinical assessment/);
  const entry = await p.evaluate(i => JSON.parse(localStorage.getItem("tw.shortlist"))[i], sid);
  assert.equal(entry.stage, "Ready to discuss"); assert.equal(entry.selected, true);
  // No For you page: an old link opens Discover.
  await go(p, "#my?p=foryou"); assert.equal(await p.locator("#view-my .my-side a", { hasText: "My resources" }).count(), 0);
  await clean(p);
});

test("T51 US-tool gaps: treatment approach filter, travel and costs note, free nurse line", async () => {
  const reg = registry();
  reg.extra.push(ctStudy({ id: "DEMO-A02", title: "DEMO A02 placebo early study", status: "RECRUITING", minAge: "18 Years", phases: ["PHASE1"], allocation: "RANDOMIZED",
    interventions: [{ name: "DEMO-tinib Dose Level 1", type: "DRUG" }, { name: "DEMO-tinib Dose Level 2", type: "DRUG" }, { name: "Placebo", type: "DRUG" }],
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] }));
  reg.extra.push(ctStudy({ id: "DEMO-A01", title: "DEMO A01 radiation approach study", status: "RECRUITING", minAge: "18 Years",
    interventions: [{ name: "Stereotactic body radiotherapy", type: "RADIATION" }],
    locations: [loc("Example Hospital North", "Sydney", "New South Wales", "RECRUITING")] }));
  const p = await openPage(browser, { reg });
  await results(p);
  const cards = () => p.$$eval("#list .tcard", els => els.map(e => e.dataset.id));
  const before = await cards();
  assert.ok(before.includes("DEMO-A01"));
  await p.selectOption("#fApproach", "rad"); await p.waitForTimeout(80);
  const after = await cards();
  assert.ok(after.includes("DEMO-A01"), "radiation study stays");
  assert.ok(after.length < before.length, "non-radiation studies are filtered out");
  await p.click("#fReset"); await p.waitForTimeout(80);
  assert.equal(await p.inputValue("#fApproach"), "");
  // Travel and costs: non-commercial study, NSW profile -> IPTAAS rule with its conditions.
  const card = p.locator('#list .tcard[data-id="DEMO-A01"]');
  // Generated drawing reflects the registry's intervention type, with a text caption and an accessible label.
  assert.equal((await card.locator(".tc-art figcaption").textContent()).trim(), "Radiation therapy");
  assert.equal(await card.locator(".tc-art svg").getAttribute("aria-hidden"), "true", "drawing is decorative; the caption is the text");
  // Patient review: dose levels are one medicine; randomisation is explained without odds; placebo and phase 1 are plain text.
  const early = p.locator('#list .tcard[data-id="DEMO-A02"]');
  assert.equal((await early.locator(".tc-art figcaption").textContent()).trim(), "A medicine · You can't choose your group");
  assert.match(await early.locator(".tc-chips").textContent(), /Early safety study: one of the first in people.*Some people get a placebo/s);
  await card.locator("summary.tc-more").click();
  const travel = await card.locator(".tc-travel").textContent();
  assert.match(travel, /Travel and costs/);
  assert.match(travel, /IPTAAS/); assert.match(travel, /non-commercial/); assert.match(travel, /100 km/);
  assert.equal(await card.locator('.tc-travel a[href^="https://www.iptaas.health.nsw.gov.au/"]').count(), 1);
  // Sources moved to their own page, linked from the footer and a one-line note under the matches.
  assert.equal(await p.locator("#view-results .res-help").count(), 0);
  assert.equal(await p.locator("#view-results .sources").count(), 0);
  await p.click('footer a[href="#sources"]');
  await p.waitForSelector("#view-sources:not(.hidden)");
  assert.match(await p.textContent("#view-sources h1"), /Where these studies come from/);
  assert.match(await p.textContent("#ctNote"), /ClinicalTrials\.gov (checked|results retrieved)/);
  assert.match(await p.textContent("#view-sources"), /not a recommendation/);
  await clean(p);
});

test("T52 distance from postcode: nearest recruiting site on the card, nearest-first sort, attribution; no postcode, no distance", async () => {
  const reg = registry();
  reg.postcodes = { "2145": [-33.8, 150.97] };
  const g = (facility, city, status, lat, lon) => ({ ...loc(facility, city, "New South Wales", status), geoPoint: { lat, lon } });
  reg.extra.push(ctStudy({ id: "DEMO-D01", title: "DEMO D01 far study", status: "RECRUITING", minAge: "18 Years",
    locations: [g("Example Hospital Far", "Newcastle", "RECRUITING", -32.93, 151.78)] }));
  reg.extra.push(ctStudy({ id: "DEMO-D02", title: "DEMO D02 near study", status: "RECRUITING", minAge: "18 Years",
    locations: [g("Example Hospital Near", "Westmead", "RECRUITING", -33.81, 150.99), g("Example Hospital Closed", "Parramatta", "COMPLETED", -33.8, 150.97)] }));
  const p = await openPage(browser, { reg, storage: { "tw.profile.v2": { who: "self", cancer: "breast", spread: "unsure", treated: "unsure", state: "NSW", postcode: "2145" } }, hash: "#my" });
  await p.waitForFunction(() => document.querySelector('#list .tcard[data-id="DEMO-D02"] .tc-dist'));
  const near = await p.textContent('#list .tcard[data-id="DEMO-D02"] .tc-dist');
  assert.match(near, /nearest recruiting site under 5 km from 2145 \(Westmead\)/);
  assert.match(await p.textContent('#list .tcard[data-id="DEMO-D01"] .tc-dist'), /about 1\d\d km from 2145 \(Newcastle\)/);
  assert.match(await p.textContent("#ctNote"), /GeoNames/);
  await p.click("#rcWrap summary");
  assert.equal(await p.locator('#sortBy option[value="nearest"]').evaluate(o => o.hidden), false);
  await p.selectOption("#sortBy", "nearest"); await p.waitForTimeout(100);
  const ids = await p.$$eval("#list .tcard", els => els.map(e => e.dataset.id));
  assert.ok(ids.indexOf("DEMO-D02") < ids.indexOf("DEMO-D01"), "nearer study first");
  assert.equal(ids[0], "DEMO-D02", "only studies with a site location get a distance; nearest is first");
  await clean(p);
  // Without a postcode: no distance, no nearest sort.
  const q = await openPage(browser, { reg: Object.assign(registry(), { postcodes: reg.postcodes, extra: reg.extra }) });
  await results(q);
  assert.equal(await q.locator("#list .tc-dist").count(), 0);
  assert.equal(await q.locator('#sortBy option[value="nearest"]').evaluate(o => o.hidden), true);
  await clean(q);
});

test("T53 My next steps: history, one Now card, Up next, dismissible why, picked-for-you; guests see none", async () => {
  const prof = { who: "self", cancer: "breast", spread: "unsure", treated: "unsure", state: "NSW" };
  const p = await openPage(browser, { storage: { "tw.profile.v2": prof }, hash: "#my" });
  await p.waitForSelector("#mySteps .step-now");
  assert.match(await p.textContent("#stepsH"), /Good to see you/);
  assert.match(await p.textContent("#mySteps .steps-hist summary"), /1 completed/);
  assert.match(await p.textContent("#mySteps .step-now h3"), /Look through your matches/);
  assert.match(await p.textContent("#mySteps .step-next"), /Up next: Save the studies/);
  assert.equal(await p.locator("#mySteps .steps-pick").count(), 0, "no Picked for you");
  // Dismiss the explainer; it stays dismissed after a reload.
  await p.click("#mySteps [data-why-hide]");
  assert.equal(await p.locator("#mySteps .step-why").count(), 0);
  // Opening a study completes the step.
  await p.waitForSelector("#list details.full");
  await p.locator("#list details.full").first().evaluate(d => { d.open = true; });
  await p.waitForFunction(() => /Save the studies/.test(document.querySelector("#mySteps .step-now h3")?.textContent || ""));
  assert.match(await p.textContent("#mySteps .steps-hist summary"), /2 completed/);
  assert.equal(await p.locator("#mySteps .step-why").count(), 1, "the next step's explainer still shows");
  await p.reload(); await p.waitForSelector("#mySteps .step-now");
  assert.match(await p.textContent("#mySteps .step-now h3"), /Save the studies/);
  await clean(p);
  // On a phone only the Now card shows: no history, Up next or picked resource.
  const m = await openPage(browser, { viewport: { width: 390, height: 844 }, storage: { "tw.profile.v2": prof }, hash: "#my" });
  await m.waitForSelector("#mySteps .step-now");
  assert.ok(await m.isVisible("#mySteps .step-now"));
  for (const sel of [".steps-hist", ".step-next"]) assert.equal(await m.isVisible("#mySteps " + sel), false, sel + " hidden on mobile");
  const hgt = await m.$eval("#mySteps", el => el.getBoundingClientRect().height);
  assert.ok(hgt < 520, "steps card is short on mobile: " + hgt);
  await clean(m);
  const g = await openPage(browser, { storage: { "tw.profile.v2": prof }, hash: "#my", signedIn: false });
  await g.waitForTimeout(800);
  assert.equal(await g.locator("#mySteps .steps-card").count(), 0);
  await clean(g);
});

test("T54 preview sign-in from See your matches still asks for an email but accepts anything", async () => {
  const p = await openPage(browser, { signedIn: false }); await results(p);
  if (!(await p.locator("#authSheet[open]").count())) await p.click('[data-signin="results"]');
  await p.waitForSelector("#authSheet[open] #authEmailIn");
  assert.match(await p.textContent("#authTitle"), /See your matches/);
  assert.match(await p.textContent("#authSheet"), /Type any email address and any code/);
  await p.fill("#authEmailIn", "not an email"); await p.click("#authEmail button[type=submit]");
  await p.waitForSelector("#authCodeIn");
  await p.fill("#authCodeIn", "1"); await p.click("#authCode button[type=submit]");
  if (await p.locator("#authSetup").count()) await p.click("#authSetup button[type=submit]");
  await p.waitForFunction(() => !document.querySelector("#authSheet[open]"));
  await p.waitForSelector("#list .tcard");
  await clean(p);
});

test("T55 phone: every My Trialwise page shows its content (the side menu is hidden, the page isn't)", async () => {
  const prof = { who: "self", cancer: "breast", spread: "unsure", treated: "unsure", state: "NSW" };
  for (const h of ["#my?p=discover", "#my?p=settings"]) {
    const p = await openPage(browser, { viewport: { width: 390, height: 844 }, hash: h, storage: { "tw.profile.v2": prof } });
    await p.waitForFunction(() => (document.querySelector("#myBody")?.innerText || "").length > 40);
    assert.ok(await p.isVisible("#view-my .my-main"), h + " main content visible");
    assert.ok(await p.$eval("#myBody", el => el.getBoundingClientRect().height) > 100, h + " has height");
    await clean(p);
  }
});

test("T56 matching framework: spread sites aren't primary cancers, lung type isn't assumed, and group 1 needs a relevant population", async () => {
  const loc = (city, state) => ({ facility: `Example ${city} Hospital`, city, state, country: "Australia", status: "RECRUITING", contacts: [] });
  const S = [
    ctStudy({ id: "DEMO-M01", title: "DEMO M01 non-small cell lung study", status: "RECRUITING", minAge: "18 Years", conditions: ["Non-small Cell Lung Cancer"], locations: [loc("Sydney", "New South Wales")] }),
    ctStudy({ id: "DEMO-M02", title: "DEMO M02 small cell lung study", status: "RECRUITING", minAge: "18 Years", conditions: ["Small Cell Lung Cancer"], locations: [loc("Sydney", "New South Wales")] }),
    ctStudy({ id: "DEMO-M03", title: "DEMO M03 breast cancer with lung spread", status: "RECRUITING", minAge: "18 Years", conditions: ["Breast Cancer", "Lung Metastases"], locations: [loc("Sydney", "New South Wales")] })
  ];
  const p = await openPage(browser, {});
  await p.route("https://clinicaltrials.gov/**", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ studies: new URL(r.request().url()).searchParams.get("countTotal") ? [] : S }) }));
  await search(p, { cancer: "lung", state: "NSW" });
  await p.waitForSelector('#list .tcard[data-id="DEMO-M03"]');
  const card = id => p.$eval(`#list .tcard[data-id="${id}"]`, el => ({ pill: el.querySelector(".tc-top .pill").innerText, why: [...el.querySelectorAll(".tc-why li")].map(li => li.className + "|" + li.innerText) }));
  const m02 = await card("DEMO-M02"), m03 = await card("DEMO-M03");
  assert.ok(m02.why.some(w => w.startsWith("r-check|") && /which type of lung cancer/i.test(w)), "SCLC-only study asks which type, no tick: " + m02.why);
  assert.ok(!m03.why.some(w => w.startsWith("r-listed|") && /lung/i.test(w)), "lung metastases never ticked as lung cancer: " + m03.why);
  assert.match(m03.pill, /needs checking/i, "a breast study isn't 'recruiting near you' for a lung patient");
  assert.match((await card("DEMO-M01")).pill, /Recruiting in NSW/);
  await clean(p);
});

// ---------- Live site status: confirmations from data/site-status.json ----------
test("T57 site confirmations: confirmed-open outranks registry, closed sites and studies hidden, old confirmations lapse", async () => {
  const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const site = (city, status = "RECRUITING") => ({ facility: `Example ${city} Hospital`, city, state: "New South Wales", country: "Australia", status, contacts: [] });
  const S = [
    ctStudy({ id: "DEMO-C01", title: "DEMO C01 confirmed open", status: "RECRUITING", minAge: "18 Years", updated: "2026-01-10", locations: [site("Sydney")] }),
    ctStudy({ id: "DEMO-C02", title: "DEMO C02 overall status unknown", status: "UNKNOWN", minAge: "18 Years", locations: [site("Penrith")] }),
    ctStudy({ id: "DEMO-C03", title: "DEMO C03 one site closed", status: "RECRUITING", minAge: "18 Years", locations: [site("Newcastle"), site("Wollongong")] }),
    ctStudy({ id: "DEMO-C04", title: "DEMO C04 closed everywhere", status: "RECRUITING", minAge: "18 Years", locations: [site("Dubbo")] }),
    ctStudy({ id: "DEMO-C05", title: "DEMO C05 old confirmation", status: "RECRUITING", minAge: "18 Years", locations: [site("Orange")] }),
    ctStudy({ id: "DEMO-C06", title: "DEMO C06 registry only", status: "RECRUITING", minAge: "18 Years", updated: "2026-12-10", locations: [site("Tamworth")] })
  ];
  const conf = (id, city, status, d, extra = {}) => Object.assign({ trialId: id, facility: `Example ${city} Hospital`, city, state: "NSW", status, source: "site", method: "phone", confirmedAt: day(d) }, extra);
  const statusFile = { generated: day(0), maxAgeDays: 60, sites: [
    conf("DEMO-C01", "Sydney", "recruiting", 5, { notes: "Referral from your oncologist needed" }),
    conf("DEMO-C02", "Penrith", "recruiting", 3, { source: "sponsor", method: "sponsor_list" }),
    conf("DEMO-C03", "Newcastle", "closed", 2),
    conf("DEMO-C04", "Dubbo", "closed", 4),
    conf("DEMO-C05", "Orange", "recruiting", 90)
  ] };
  const p = await openPage(browser, {});
  await p.route("**/data/site-status.json", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(statusFile) }));
  await p.route("https://clinicaltrials.gov/**", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ studies: new URL(r.request().url()).searchParams.get("countTotal") ? [] : S }) }));
  await search(p, { cancer: "breast", state: "NSW" });
  await p.waitForSelector('#list .tcard[data-id="DEMO-C06"]');
  const ids = await p.$$eval("#list .tcard", els => els.map(e => e.dataset.id));
  const card = id => p.$eval(`#list .tcard[data-id="${id}"]`, el => ({ pill: el.querySelector(".tc-top .pill").innerText, title: el.querySelector(".tc-top .pill").title, badge: el.querySelector(".tc-top .vbadge").className + "|" + el.querySelector(".tc-top .vbadge").innerText, text: el.textContent }));
  const c1 = await card("DEMO-C01");
  assert.match(c1.pill, /Recruiting in NSW/, c1.pill); assert.match(c1.title, /Open in NSW: confirmed with the site/);
  assert.match(c1.badge, /is-verified\|[\s\S]*Verified\s*· \d+ \w+/, c1.badge);
  assert.match(c1.text, /✓ Confirmed with the site/); assert.match(c1.text, /Referral from your oncologist needed/);
  assert.ok(ids.indexOf("DEMO-C01") < ids.indexOf("DEMO-C06"), "confirmed-open ranks above a newer registry-only study: " + ids);
  assert.match((await card("DEMO-C02")).title, /confirmed with the sponsor/, "a sponsor confirmation resolves an unknown overall status");
  const c3 = await card("DEMO-C03");
  assert.doesNotMatch(c3.text, /Example Newcastle Hospital/); assert.match(c3.text, /1 site confirmed closed is not shown/);
  assert.ok(!ids.includes("DEMO-C04"), "closed at every site: hidden");
  assert.match(await p.textContent("#closedNote"), /1 study confirmed closed at every Australian site is not shown/);
  const c5 = await card("DEMO-C05");
  assert.match(c5.pill, /^\W*Recruiting in NSW/); assert.match(c5.title, /Registry reports recruiting/);
  assert.match(c5.badge, /is-unverified\|Unverified/, "a lapsed confirmation is unverified: " + c5.badge);
  assert.match((await card("DEMO-C03")).badge, /is-unverified/, "only a closed confirmation: unverified"); assert.match(c5.text, /over 60 days ago/);
  assert.match((await card("DEMO-C06")).text, /not confirmed with the site/);
  assert.deepEqual(p.errors, []);
  await clean(p);
});
