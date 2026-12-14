// Acceptance tests T01–T34 from brief/Trialwise_Implementation_Pack/tests/08_ACCEPTANCE_TESTS.md.
// Run: cd tests/e2e && npm install && npm test   (uses the local Google Chrome via playwright-core)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, openPage, search, registry, BASE } from "./harness.mjs";
import { ctStudy } from "./fixtures.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const ids = page => page.$$eval("#list .tcard", els => els.map(e => e.dataset.id));
const card = (page, id) => page.locator(`.view:not(.hidden) .tcard[data-id="${id}"]`).first();
const results = async (page, opts) => { await search(page, opts); await page.waitForFunction(() => { const s = document.querySelector("#status")?.textContent || ""; return (s && !/^Checking/.test(s)) || document.querySelector("#list .empty"); }); };
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(60); };
const clean = async page => { assert.deepEqual(page.errors, [], "no JS errors"); assert.deepEqual(page.reg.external, [], "no requests outside the site and registry"); };

// ---------- P0: site status ----------
test("T01 closed NSW site with VIC recruiting is not a local match", async () => {
  const p = await openPage(browser); await results(p);
  assert.ok(!(await ids(p)).includes("DEMO-T01"));
  await p.check("#otherStates");
  const c = card(p, "DEMO-T01");
  assert.match(await c.locator(".pill").first().textContent(), /No confirmed recruiting site in NSW/);
  assert.match(await c.locator(".tc-where").textContent(), /recruiting in VIC/);
  assert.match(await c.locator(".site-table").textContent(), /Example Hospital North.*Completed/s);
  await clean(p);
});

test("T02 ACTIVE_NOT_RECRUITING NSW site: no green badge or local count", async () => {
  const p = await openPage(browser); await results(p);
  assert.ok(!(await ids(p)).includes("DEMO-T02"));
  assert.match(await p.textContent("#status"), /^5 studies with a recruiting site in NSW \(5 sites\)/);
  await p.check("#incNot");
  const c = card(p, "DEMO-T02");
  assert.equal(await c.locator(".pill.st-rec").count(), 0);
  assert.match(await c.locator(".site-table").textContent(), /Active, not recruiting.*ACTIVE_NOT_RECRUITING/s);
});

test("T03 NOT_YET_RECRUITING appears only in the opt-in opening-soon group", async () => {
  const p = await openPage(browser); await results(p);
  assert.ok(!(await ids(p)).includes("DEMO-T03"));
  await p.check("#incSoon");
  assert.ok((await ids(p)).includes("DEMO-T03"));
  assert.match(await card(p, "DEMO-T03").locator(".pill").textContent(), /Not yet recruiting in NSW/);
  assert.equal(await p.locator("#list h2", { hasText: "Not yet recruiting in NSW" }).count(), 1);
});

test("T04 missing site status (incl. ANZCTR) is unknown, with snapshot date", async () => {
  const p = await openPage(browser); await results(p);
  // Audit round 2: unknown status is visible by default, but only in its own section, never among local recruiting studies.
  const inGroup = g => p.$$eval(`#list .grp-${g} .tcard`, els => els.map(e => e.dataset.id));
  const local = await inGroup("local"), verify = await inGroup("verify");
  assert.ok(!local.includes("DEMO-T04") && !local.includes("ACTRN12699000011"), local.join(","));
  assert.ok(verify.includes("DEMO-T04") && verify.includes("ACTRN12699000011"), verify.join(","));
  assert.match(await card(p, "DEMO-T04").locator(".pill").textContent(), /Site status not stated/);
  const anz = card(p, "ACTRN12699000011");
  assert.match(await anz.locator(".pill").textContent(), /Site status not stated/);
  assert.match(await anz.textContent(), /our copy dated 30 Nov 2026/);
});

test("T05 global TERMINATED + NSW RECRUITING needs verification, never confirmed open", async () => {
  const p = await openPage(browser);
  const r = await p.evaluate(() => {
    const t = { status: "TERMINATED", au: [{ facility: "X", city: "Sydney", state: "NSW", status: "RECRUITING" }] };
    const c = TrialwiseCore.classify(t, "NSW"); return { group: c.group, conflict: c.conflict, label: TrialwiseCore.localLabel(c)[1] };
  });
  assert.deepEqual(r, { group: "verify", conflict: true, label: "Needs checking: registry information conflicts" });
  // Through the UI: a saved study whose overall status becomes TERMINATED on re-check.
  await results(p); await p.click('[data-save="DEMO-T06"]');
  p.reg.overrides["DEMO-T06"] = ctStudy({ id: "DEMO-T06", title: "DEMO T06 early breast cancer surgery study", status: "TERMINATED",
    locations: [{ facility: "Example Hospital North", city: "Sydney", state: "New South Wales", country: "Australia", status: "RECRUITING" }] });
  await go(p, "#shortlist"); await p.click("#recheckBtn"); await p.waitForSelector(".tcard .notice.warn");
  const c = card(p, "DEMO-T06");
  assert.match(await c.locator(".pill").first().textContent(), /Needs checking/);
  assert.match(await c.textContent(), /Overall study status: Recruiting → Terminated/);
});

// ---------- P0: evidence, titles, missing data ----------
test("T06 exclusion of metastatic disease is never a positive stage claim", async () => {
  const p = await openPage(browser); await results(p, { spread: "distant", treated: "past" });
  const c = card(p, "DEMO-T06");
  const positive = await c.locator(".why li.r-listed").allTextContents();
  assert.ok(positive.every(t => !/spread|stage|metasta|treat/i.test(t)), positive.join(" | "));
  assert.match(await c.locator(".why li.r-conflict").first().textContent(), /exclusion criteria mention how far the cancer has spread/);
  assert.match(await c.locator(".ev").textContent(), /Exclusion criteria:\s*“Metastatic disease”/);
});

test("T07 basket study: may include, not confirmed; no score", async () => {
  const p = await openPage(browser); await results(p);
  const c = card(p, "DEMO-T07");
  assert.match(await c.locator(".why li.r-possible").textContent(), /may include yours; this isn't confirmed/);
  assert.equal(await c.locator(".why li.r-listed", { hasText: "condition" }).count(), 0);
  assert.doesNotMatch(await p.textContent("#list"), /\d+\s*%|match score|perfect match/i);
});

test("T08 missing ages and logistics are 'not stated', enrolment is a target", async () => {
  const p = await openPage(browser); await results(p);
  const text = await card(p, "DEMO-T08").textContent();
  assert.match(text, /Age range not stated in the listing/);
  assert.match(text, /This is a target, not the number of places available/);
  assert.match(text, /aren't published in the registry listing/);
  assert.doesNotMatch(text, /any age|\bfree\b|places available now|spots/i);
  assert.match(await card(p, "DEMO-T10").locator(".tc-kind").textContent(), /Observational study/);
  // Plain titles come from each study's own registry fields; the registry title is always kept beside it.
  assert.equal(new Set(await p.$$eval("#list .tc-reg", e => e.map(x => x.textContent))).size, (await ids(p)).length);
  assert.match(await card(p, "DEMO-T10").locator(".tc-title").textContent(), /^Observational study of people with breast cancer$/);
});

// ---------- P0: provenance, dedup, caching, race ----------
test("T09 same study on two registries is shown once with both provenances", async () => {
  const p = await openPage(browser); await results(p);
  assert.equal(await p.locator('.tcard[data-id="DEMO-T09"]').count(), 1);
  assert.equal(await p.locator('.tcard[data-id="ACTRN12699000009"]').count(), 0);
  const prov = await card(p, "DEMO-T09").locator(".prov li").allTextContents();
  assert.equal(prov.length, 2);
  assert.match(prov.join(" "), /ClinicalTrials\.gov DEMO-T09.*ANZCTR ACTRN12699000009/s);
});

test("T10 a slow earlier search never overwrites a newer one", async () => {
  const reg = registry(); reg.delay = { "lung cancer": 2500 };
  const p = await openPage(browser, { reg, storage: { "tw.profile.v2": { cancer: "lung", spread: "unsure", treated: "unsure", state: "NSW" } }, hash: "#results" });
  await p.waitForTimeout(100);
  await p.goto(BASE + "index.html#start?edit=1");
  await p.click('.q-opt[data-k="cancer"][data-v="breast"]');
  for (let i = 0; i < 3; i++) await p.click("#qNext");
  await p.waitForTimeout(3200);
  const shown = await ids(p);
  assert.ok(shown.includes("DEMO-T06") && !shown.includes("DEMO-L01"), shown.join(","));
  assert.match(await p.textContent("#resTitle"), /Breast cancer/);
});

test("T11 cached results are labelled as a saved copy with source dates", async () => {
  const p = await openPage(browser); await results(p);
  assert.match(await p.textContent("#ctNote"), /checked at/);
  await go(p, "#about"); await go(p, "#results"); await p.waitForSelector("#list .tcard");
  assert.match(await p.textContent("#ctNote"), /a saved copy from earlier in this visit/);
  assert.equal(p.reg.calls.filter(u => u.includes("query.cond")).length, 1);
  assert.match(await p.textContent("#anzNote"), /copy dated\s*30 Nov 2026/);
  assert.match(await card(p, "DEMO-T06").locator(".tc-fresh").textContent(), /record updated 20 Nov 2026 · retrieved/);
});

test("T12 registry down with no data: error, not 'no trials'; retry; no hardcoded count", async () => {
  const reg = registry(); reg.fail = true; reg.anzFail = true;
  const p = await openPage(browser, { reg });
  assert.doesNotMatch(await p.textContent("#view-home"), /861|\d{3,} cancer trials/);
  await results(p);
  const t = await p.textContent("#list");
  assert.match(t, /couldn't refresh the registry/); assert.match(t, /This is not a finding of no trials/);
  assert.equal(await p.textContent("#status"), "");
  reg.fail = false; reg.anzFail = false;
  await p.click("[data-retry]"); await p.waitForSelector("#list .tcard");
  assert.ok((await ids(p)).includes("DEMO-T06"));
  // Partial outage: ClinicalTrials.gov down, ANZCTR copy available.
  const reg2 = registry(); reg2.fail = true;
  const p2 = await openPage(browser, { reg: reg2 }); await results(p2);
  assert.match(await p2.textContent("#srcNotice"), /couldn't refresh ClinicalTrials\.gov.*not a finding of no trials/s);
});

// ---------- P1 ----------
test("T13 guest search with skipped questions: no account or email gate", async () => {
  const p = await openPage(browser, { signedIn: false });
  assert.equal(await p.locator("text=Create an account").count(), 0);
  await results(p, { spread: "unsure", treated: "unsure" });
  assert.ok((await ids(p)).length > 0);
  assert.equal(await p.locator("input[type=email]:not([disabled])").count(), 0);
});

test("T14 edit answers: prefilled, change updates results, cancel keeps previous", async () => {
  const p = await openPage(browser); await results(p, { spread: "distant" });
  await p.click("text=Edit answers");
  assert.equal(await p.getAttribute('.q-opt[data-k="cancer"][data-v="breast"]', "aria-pressed"), "true");
  await p.click("#qNext");
  assert.equal(await p.getAttribute('.q-opt[data-k="spread"][data-v="distant"]', "aria-pressed"), "true");
  // Cancel after changing: previous answers stay.
  await p.click("#qExit"); await p.waitForSelector("#list .tcard");
  await p.click("text=Edit answers");
  await p.click('.q-opt[data-k="cancer"][data-v="lung"]'); await p.click("#qExit");
  await p.waitForSelector("#list .tcard");
  assert.match(await p.textContent("#resTitle"), /Breast cancer/);
  // Change cancer type: results update.
  await p.click("text=Edit answers");
  await p.click('.q-opt[data-k="cancer"][data-v="lung"]');
  for (let i = 0; i < 3; i++) await p.click("#qNext");
  await p.waitForSelector('.tcard[data-id="DEMO-L01"]');
  assert.match(await p.textContent("#profChip"), /Lung cancer · Spread to other parts/);
});

test("T15 saving keeps you on results, updates count, no duplicates", async () => {
  const p = await openPage(browser); await results(p);
  await p.click('[data-save="DEMO-T06"]'); await p.click('[data-save="DEMO-T08"]');
  assert.match(p.url(), /#results/);
  assert.equal(await p.textContent("#shortCount"), "2");
  assert.match(await p.textContent("#toast"), /Added to your shortlist\. Keep exploring\./);
  assert.equal(await p.getAttribute('[data-save="DEMO-T06"]', "aria-pressed"), "true");
  await p.evaluate(() => { const b = document.querySelector('[data-save="DEMO-T09"]'); b.click(); });
  await p.check("#incVerify"); // re-render must not duplicate entries
  const stored = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("tw.shortlist"))));
  assert.deepEqual(stored.sort(), ["DEMO-T06", "DEMO-T08", "DEMO-T09"]);
});

test("T16 remove from shortlist is immediate, undo restores", async () => {
  const p = await openPage(browser); await results(p);
  await p.click('[data-save="DEMO-T06"]'); await p.click('[data-save="DEMO-T08"]');
  await go(p, "#shortlist");
  await card(p, "DEMO-T06").locator("[data-remove]").click();
  assert.equal(await p.locator('#shortList .tcard[data-id="DEMO-T06"]').count(), 0);
  assert.equal(await p.textContent("#shortCount"), "1");
  await p.click("#toast [data-undo]");
  assert.equal(await p.locator('#shortList .tcard[data-id="DEMO-T06"]').count(), 1);
  assert.equal(await p.textContent("#shortCount"), "2");
});

test("T17 saved local site closes while global recruits: change shown, not 'recruiting locally'", async () => {
  const p = await openPage(browser); await results(p);
  await p.click('[data-save="DEMO-T06"]');
  p.reg.overrides["DEMO-T06"] = ctStudy({ id: "DEMO-T06", title: "DEMO T06 early breast cancer surgery study", status: "RECRUITING", updated: "2026-12-12",
    locations: [{ facility: "Example Hospital North", city: "Sydney", state: "New South Wales", country: "Australia", status: "COMPLETED" }] });
  await go(p, "#shortlist"); await p.click("#recheckBtn"); await p.waitForSelector(".tcard .notice.warn");
  const t = await card(p, "DEMO-T06").textContent();
  assert.match(t, /Changed since you saved it/); assert.match(t, /Example Hospital North, Sydney NSW: Recruiting → Completed/);
  assert.match(await card(p, "DEMO-T06").locator(".pill").first().textContent(), /No confirmed recruiting site in NSW/);
  assert.match(t, /Last successful check:/);
});

test("T18 failed or missing re-check keeps the last successful date and warns on print", async () => {
  const p = await openPage(browser); await results(p);
  await p.click('[data-save="DEMO-T06"]'); await p.click('[data-save="DEMO-T08"]');
  p.reg.overrides["DEMO-T08"] = null;
  await go(p, "#shortlist"); await p.click("#recheckBtn"); await p.waitForSelector("text=didn't return this study");
  assert.match(await p.textContent("#shortStatus"), /Checked 1 of 2 .* 1 not returned/);
  const okText = await card(p, "DEMO-T06").textContent();
  const lastOk = okText.match(/Last successful check: ([^.]+)/)[1];
  p.reg.fail = true;
  await p.click("#recheckBtn"); await p.waitForSelector("text=Re-check failed");
  assert.match(await card(p, "DEMO-T06").textContent(), new RegExp("Last successful check: " + lastOk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(await p.textContent("#shortStatus"), /Nothing was updated/);
  await p.click("#printBtn");
  const sheet = await p.textContent("#printSheet");
  assert.match(sheet, /Re-check failed on/);
  assert.doesNotMatch(sheet, /Status re-checked when printed/);
});

test("T19 print: only selected studies, sources, local status, dates, questions, no optional data", async () => {
  const p = await openPage(browser); await results(p, { spread: "distant" });
  for (const id of ["DEMO-T06", "DEMO-T08", "DEMO-T09"]) await p.click(`[data-save="${id}"]`);
  await go(p, "#shortlist");
  await card(p, "DEMO-T08").locator("[data-select]").uncheck();
  await p.click("#printBtn");
  assert.equal(await p.evaluate(() => window.__printed), 1);
  const sheet = await p.textContent("#printSheet");
  assert.equal(await p.locator("#printSheet .p-trial").count(), 2);
  assert.doesNotMatch(sheet, /DEMO T08/);
  assert.match(sheet, /clinicaltrials\.gov\/study\/DEMO-T06/); assert.match(sheet, /ANZCTR ACTRN12699000009/);
  assert.match(sheet, /Example Hospital North, Sydney NSW: recruiting/);
  assert.match(sheet, /not re-checked since/); assert.match(sheet, /Do I meet the requirements/);
  assert.doesNotMatch(sheet, /About me|Spread to other parts/);
  await p.check("#printProfile"); await p.click("#printBtn");
  assert.match(await p.textContent("#printSheet"), /About me \(self-reported\): Breast cancer · Spread to other parts/);
  // Selection is capped at 5.
  await go(p, "#results"); await p.check("#incVerify"); await p.check("#incSoon");
  for (const id of ["DEMO-T10", "DEMO-T07", "DEMO-T04", "DEMO-T03"]) await p.click(`[data-save="${id}"]`);
  await go(p, "#shortlist");
  assert.ok(await p.locator("[data-select]:checked").count() <= 5);
});

// ---------- P2 previews ----------
test("T20 guests search freely; saving asks for an account, declining saves nothing; nothing opted in", async () => {
  // Product decision 14 Dec 2026: saving a shortlist needs a free account (email code, no password). Search stays open.
  const p = await openPage(browser, { signedIn: false }); await results(p);
  await p.click("#resPromo [data-promo-dismiss]");
  assert.equal(await p.locator(".promo").count(), 0);
  await p.click('[data-save="DEMO-T06"]');
  await p.waitForSelector("#authSheet[open]");
  assert.match(await p.textContent("#authSheet"), /No password/);
  await p.click("#authSheet >> text=Not now");
  assert.equal(await p.locator("#authSheet[open]").count(), 0);
  assert.equal(await p.textContent("#shortCount"), "0");
  assert.equal(await p.getAttribute('[data-save="DEMO-T06"]', "aria-pressed"), "false");
  assert.ok((await ids(p)).length > 0, "results still shown");
  assert.equal(await p.evaluate(() => localStorage.getItem("tw.session")), null);
  await go(p, "#shortlist");
  assert.match(await p.textContent("#shortList"), /Create a free account to save studies/);
  await go(p, "#preferences");
  assert.equal(await p.locator("#view-preferences input[type=checkbox]:checked").count(), 0);
  await clean(p);
});

test("T21 demo account: explicit demo label, no contact data collected or stored", async () => {
  const p = await openPage(browser);
  await go(p, "#account");
  assert.match(await p.textContent("#view-account"), /Demo only — no account is created/);
  assert.ok(await p.locator("#view-account input").evaluateAll(els => els.every(e => e.disabled)));
  assert.ok(await p.isVisible("#demoBanner"));
  await p.click("text=Continue as demo patient");
  await p.waitForSelector("#view-dashboard:not(.hidden) h1");
  assert.match(await p.textContent("#view-dashboard"), /demo patient/);
  assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
  await clean(p);
});

test("T22 profile question: skip or not sure never blocks or infers", async () => {
  const p = await openPage(browser); await go(p, "#profile");
  assert.match(await p.textContent("#view-profile"), /Has your doctor mentioned HER2\?/);
  await p.click('[data-d="skip:her2"]');
  assert.match(await p.textContent("#view-profile"), /Has your doctor mentioned hormone receptors/);
  await p.click('#view-profile button:has-text("Not tested, or I\'m not sure")');
  const table = await p.textContent("#view-profile .site-table");
  assert.match(table, /hormone receptors.*Not tested, or I'm not sure.*Self-reported/s);
  assert.doesNotMatch(table, /HER2|positive|negative/);
});

test("T23 fresh preferences: all off; channels and sponsor purposes independent", async () => {
  const p = await openPage(browser); await go(p, "#preferences");
  assert.equal(await p.locator("#view-preferences input[type=checkbox]").count(), 6);
  assert.equal(await p.locator("#view-preferences input[type=checkbox]:checked").count(), 0);
  await p.check("#dPrE");
  assert.equal(await p.isChecked("#dPrS"), false);
  await p.check("#dPrU");
  assert.equal(await p.isChecked("#dPrSE"), false); assert.equal(await p.isChecked("#dPrSS"), false);
});

test("T24 sponsored email without health-profile permission is not eligible", async () => {
  const p = await openPage(browser); await go(p, "#preferences");
  await p.check("#dPrSE");
  assert.match(await p.textContent("#view-preferences"), /You won't receive sponsored invitations: you've chosen a channel but haven't allowed your health profile/);
  await p.click('[data-d="savePrefs"]'); await go(p, "#updates");
  assert.match(await p.textContent("#view-updates"), /haven't allowed Trialwise to use your health profile/);
  const r = await p.evaluate(() => TrialwiseDemo._rules.dispatchDecision({ type: "sponsored" },
    { sponsorUse: false, sponsorEmail: true, email: true }, "email", { status: "Approved (simulated)", studyId: "DEMO-01", siteId: "S1", ethicsRef: "x", copyRef: "x", expiry: "2099-01-01", copy: "ok", checks: { ethics: true, site: true, copy: true } }));
  assert.equal(r.allowed, false);
  assert.ok(r.reasons.some(x => /health profile/.test(x)));
});

test("T25 opt-out, pause or revoke after queueing: nothing dispatched", async () => {
  const p = await openPage(browser); await go(p, "#preferences");
  await p.check("#dPrE"); await p.check("#dPrS"); await p.click('[data-d="savePrefs"]');
  await go(p, "#updates"); await p.click('[data-d="queue"]');
  assert.match(await p.textContent("#view-updates"), /simulated messages queued/);
  await go(p, "#preferences"); await p.click('[data-d="unsubscribe"]');
  await go(p, "#updates"); await p.click('[data-d="process"]');
  const log = await p.locator("#view-updates .log li").allTextContents();
  assert.ok(log.length > 0 && log.every(l => /suppressed because/.test(l)), log.join("\n"));
  assert.match(await p.textContent("#view-updates"), /Messages sent by this preview: 0/);
  // Pause also suppresses at send time.
  await go(p, "#preferences"); await p.check("#dPrE"); await p.click('[data-d="savePrefs"]');
  await go(p, "#updates"); await p.click('[data-d="queue"]');
  await go(p, "#preferences"); await p.check("#dPrP"); await p.click('[data-d="savePrefs"]');
  await go(p, "#updates"); await p.click('[data-d="process"]');
  assert.match((await p.locator("#view-updates .log li").first().textContent()), /updates are paused/);
  await clean(p);
});

test("T26 the same site event twice creates one inbox item", async () => {
  const p = await openPage(browser); await go(p, "#updates");
  await p.click('[data-d="refresh"]'); await p.click('[data-d="refresh"]');
  assert.equal(await p.locator("#view-updates h3", { hasText: "A NSW site may now be recruiting" }).count(), 1);
  assert.match(await p.textContent("#view-updates"), /no changes since the last check\. No duplicate update created/);
});

test("T27 support cases are isolated; print shows the active case only", async () => {
  const p = await openPage(browser); await go(p, "#support");
  const a = await p.textContent("#view-support");
  assert.match(a, /Person A/); assert.ok(await p.locator('#view-support [data-d="untrack:DEMO-01"]').count());
  await p.click('[data-d="case:B"]');
  assert.equal(await p.locator('#view-support [data-d="untrack:DEMO-01"]').count(), 0);
  assert.equal(await p.locator('#view-support [data-d="untrack:DEMO-04"]').count(), 1);
  assert.equal(await p.inputValue("#dcC"), "lung");
  await p.selectOption("#dstDEMO-04", "Ready to discuss");
  await p.click('[data-d="printCase"]');
  const sheet = await p.textContent("#printSheet");
  assert.match(sheet, /Studies to discuss: Person B/); assert.match(sheet, /DEMO-04/); assert.doesNotMatch(sheet, /DEMO-01|Person A/);
  await p.click('[data-d="addCase"]');
  assert.match(await p.textContent("#view-support"), /No tracked studies yet/);
  await p.click('[data-d="case:A"]');
  assert.equal(await p.inputValue("#dstDEMO-01"), "Ready to discuss");
});

test("T28 campaign without ethics reference or verified site cannot progress; no send", async () => {
  const p = await openPage(browser); await go(p, "#research");
  await p.click('[data-d="review"]');
  const t = await p.textContent("#view-research");
  assert.match(t, /Add the ethics approval reference/); assert.match(t, /Choose a verified Australian site/);
  assert.match(t, /Draft/);
  await p.fill("#dkE", "DEMO-HREC-0001"); await p.press("#dkE", "Tab");
  await p.fill("#dkC", "DEMO-COPY-v1"); await p.press("#dkC", "Tab");
  await p.fill("#dkX", "2099-01-01"); await p.press("#dkX", "Tab");
  await p.selectOption("#dkSite", "S1");
  for (const id of ["#dkc1", "#dkc2", "#dkc3"]) await p.check(id);
  // An unverified site blocks readiness.
  await p.selectOption("#dkS", "DEMO-05"); await p.selectOption("#dkSite", "S5"); await p.check("#dkc2");
  assert.match(await p.textContent("#view-research"), /isn't verified as recruiting/);
  await p.selectOption("#dkS", "DEMO-01"); await p.selectOption("#dkSite", "S1"); await p.check("#dkc2");
  assert.match(await p.textContent("#view-research"), /Ready to request review/);
  await p.click('[data-d="review"]');
  assert.match(await p.textContent("#view-research"), /Review requested/);
  assert.equal(await p.locator("#view-research button", { hasText: /send|launch|export|download/i }).count(), 0);
  await clean(p);
});

test("T29 sponsor dashboard: aggregates only, small cells suppressed, no export, no rank control", async () => {
  const p = await openPage(browser); await go(p, "#research");
  const t = await p.textContent("#view-research");
  assert.match(t, /Authorised a referral\s*Fewer than 20/);
  assert.match(t, /Funding never changes organic search ranking/);
  assert.equal(await p.locator("#view-research a[download], #view-research button", { hasText: /export|download|rank|boost/i }).count(), 0);
  assert.doesNotMatch(t, /Person A|@example|\b04\d{2}\b/);
});

test("T30 sponsored invitation: labelled, dismissable, referral needs separate consent", async () => {
  const p = await openPage(browser); await go(p, "#preferences");
  await p.check("#dPrU"); await p.check("#dPrSE"); await p.click('[data-d="savePrefs"]');
  await go(p, "#updates");
  assert.match(await p.textContent("#view-updates .sponsored .pill"), /Sponsored research invitation · Funded by Example Research Pty Ltd \(fictional\)/);
  assert.match(await p.textContent("#view-updates .sponsored"), /Search rankings are independent\. A study team must assess eligibility\./);
  await p.click('[data-d="openReferral"]');
  assert.match(await p.textContent("#view-updates"), /Separate, optional permission/);
  await p.click('[data-d="confirmReferral"]');
  assert.match(await p.textContent("#view-updates"), /Tick the box to agree first/);
  await p.check("#dInvAgree"); await p.click('[data-d="confirmReferral"]');
  assert.match(await p.textContent("#view-updates"), /Demo only: nothing was shared/);
  await p.click('[data-d="notInterested"]');
  assert.equal(await p.locator("#view-updates .sponsored").count(), 0);
  await clean(p);
});

// ---------- Regression, accessibility, security ----------
test("T31 mobile 390px: no overflow, 44px targets; keyboard; reduced motion", async () => {
  const p = await openPage(browser, { viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await results(p);
  await p.check("#incVerify"); await p.check("#otherStates");
  const routes = ["home", "results", "shortlist", "words", "about", "account", "dashboard", "profile", "updates", "preferences", "support", "research", "start"];
  for (const r of routes) {
    await go(p, "#" + r); await p.waitForTimeout(80);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "overflow on #" + r);
    const small = await p.$$eval("button:not(.link-btn), a.btn, a.pill, select, input[type=checkbox]", els => els
      .filter(e => e.offsetParent && !e.closest("abbr, .quiz-top, .foot, .nav-links, summary"))
      .map(e => { const r = e.getBoundingClientRect(); const box = e.type === "checkbox" ? e.closest("label, .check, .switch").getBoundingClientRect() : r; return [e.textContent.trim().slice(0, 30) || e.id, Math.round(box.height)]; })
      .filter(([, h]) => h < 44));
    assert.deepEqual(small, [], "targets under 44px on #" + r);
  }
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector(".q-bar i")).transitionDuration), "0s");
  // Keyboard: skip link first, then save a study with the keyboard.
  await go(p, "#results"); await p.waitForSelector("#list .tcard");
  assert.equal(await p.evaluate(() => document.activeElement.id), "resTitle", "focus moves to the new view's heading");
  const fresh = await openPage(browser, { viewport: { width: 390, height: 844 } });
  await fresh.keyboard.press("Tab");
  assert.equal(await fresh.evaluate(() => document.activeElement.className), "skip");
  await p.focus('[data-save="DEMO-T06"]'); await p.keyboard.press("Enter");
  assert.equal(await p.getAttribute('[data-save="DEMO-T06"]', "aria-pressed"), "true");
  assert.equal(await p.evaluate(() => document.activeElement.dataset.save), "DEMO-T06");
  // Focus outline is visible.
  assert.notEqual(await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), "none");
});

test("T32 untrusted registry text and URL parameters are escaped", async () => {
  const reg = registry(); reg.xss = true;
  const p = await openPage(browser, { reg }); await results(p);
  await p.check("#incVerify");
  const c = card(p, "DEMO-X01");
  assert.match(await c.locator(".tc-reg").textContent(), /<img src=x onerror/);
  assert.match(await c.textContent(), /<svg onload/);   // condition text is shown as text in "Why this appeared"
  await c.locator("summary").click(); await c.hover(); await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => window.__xss), undefined);
  assert.equal(await p.locator("#list img[src=x], #list script, #list svg[onload]").count(), 0);
  await p.goto(BASE + `index.html#start?cancer=%3Cscript%3Ewindow.__xss%3D9%3C/script%3E&state=XX&postcode=abcd`);
  assert.equal(await p.locator('.q-opt[aria-pressed="true"]').count(), 0);
  assert.equal(await p.evaluate(() => window.__xss), undefined);
  assert.ok(p.reg.calls.every(u => !/postcode|spread|treated|NSW/.test(u)), "only cancer type and Australia are sent");
});

test("T33 legacy routes, base path, glossary, registry links and old shortlists still work", async () => {
  const p = await openPage(browser);
  for (const r of ["home", "start", "about", "shortlist"]) {
    await go(p, "#" + r); assert.ok(await p.isVisible("#view-" + r), r);
  }
  // Medical words moved under Resources; the old #words link still lands there.
  await go(p, "#words"); assert.ok(await p.isVisible("#view-resources #wordsBody"), "words");
  await go(p, "#start?cancer=other&cancerOther=melanoma");
  assert.match(await p.textContent("#qTitle"), /What have you been told/);
  await go(p, "#nonsense"); assert.ok(await p.isVisible("#view-home"));
  assert.ok(await p.locator("#wordsBody tr").count() > 60);
  assert.equal(await p.evaluate(async () => (await fetch("img/people-1.jpg")).status), 200);
  await results(p);
  assert.equal(await card(p, "DEMO-T06").locator('a[href="https://clinicaltrials.gov/study/DEMO-T06"]').count(), 1);
  assert.match(await card(p, "DEMO-T06").locator(".criteria").textContent(), /Exclusion Criteria/);
  // A shortlist saved by the previous version migrates without losing anything.
  const old = { "DEMO-OLD": { savedAt: "2026-12-01T00:00:00.000Z", savedStatus: "RECRUITING", t: { source: "CTGOV", id: "DEMO-OLD", title: "Old saved study", status: "RECRUITING",
    phases: ["PHASE2"], interventions: [], conditions: ["Breast Cancer"], summary: "", criteria: "", au: [{ facility: "Example", city: "Sydney", state: "NSW", status: "RECRUITING", contacts: [] }] } } };
  const p2 = await openPage(browser, { storage: { "tw.shortlist": old, "tw.account": { name: "Example" } }, hash: "#shortlist" });
  assert.match(await p2.textContent("#shortList"), /Old saved study/);
  assert.equal(await p2.evaluate(() => localStorage.getItem("tw.account")), null);
  await clean(p2);
});

test("T34 demo state is in memory only: reload clears it; no new network or storage", async () => {
  const p = await openPage(browser);
  await go(p, "#preferences"); await p.check("#dPrE"); await p.click('[data-d="savePrefs"]');
  await go(p, "#support"); await p.click('[data-d="addCase"]');
  await go(p, "#research"); await p.fill("#dkE", "DEMO-HREC-0001"); await p.press("#dkE", "Tab");
  await go(p, "#profile"); await p.click('[data-d="skip:her2"]');
  await go(p, "#account"); await p.click('[data-d="createAccount"]');
  assert.deepEqual(await p.evaluate(() => window.__storageWrites), []);
  assert.equal(await p.evaluate(() => document.cookie), "");
  await p.reload(); await go(p, "#preferences");
  assert.equal(await p.locator("#view-preferences input[type=checkbox]:checked").count(), 0);
  await go(p, "#support"); assert.doesNotMatch(await p.textContent("#view-support"), /Person C/);
  await go(p, "#research"); assert.equal(await p.inputValue("#dkE"), "");
  await go(p, "#dashboard"); assert.doesNotMatch(await p.textContent("#view-dashboard"), /demo patient/);
  assert.deepEqual(p.reg.calls, []);
  await clean(p);
});
