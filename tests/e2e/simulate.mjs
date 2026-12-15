// Matching simulation (15 Dec 2026): synthetic patients run through the real quiz and search against a fictional
// registry whose right answers are known, then each result is checked against the matching framework's rules
// (docs: How our matching works, framework draft v1.0). Run: node simulate.mjs  → prints a report and writes sim-results.json.
// Every study, site and person here is fictional.
import { writeFile } from "node:fs/promises";
import { launch, openPage, BASE } from "./harness.mjs";
import { ctStudy } from "./fixtures.mjs";

const loc = (city, state, status) => ({ facility: `Example ${city} Hospital`, city, state, country: "Australia", ...(status ? { status } : {}), contacts: [] });
const us = status => ({ facility: "Example US Center", city: "Boston", state: "Massachusetts", country: "United States", status, contacts: [] });
const A = { minAge: "18 Years" };
const NSW = "New South Wales", VIC = "Victoria", QLD = "Queensland";

// truth: which Australian states have a site the registry lists as recruiting (and the study itself is open).
const S = [];
const add = (o, truth) => { S.push({ study: ctStudy({ ...A, ...o }), truth: { id: o.id, ...truth } }); };
for (const [c, cond] of [["BR", "Breast Cancer"], ["LU", "Non-small Cell Lung Cancer"], ["OV", "Ovarian Cancer"], ["BO", "Colorectal Cancer"]]) {
  add({ id: `SIM-${c}1`, title: `SIM ${c}1 recruiting in NSW, VIC and QLD`, status: "RECRUITING", conditions: [cond],
    locations: [loc("Sydney", NSW, "RECRUITING"), loc("Melbourne", VIC, "RECRUITING"), loc("Brisbane", QLD, "RECRUITING")] }, { rec: ["NSW", "VIC", "QLD"], cond: c });
  add({ id: `SIM-${c}2`, title: `SIM ${c}2 NSW site status missing`, status: "RECRUITING", conditions: [cond],
    locations: [loc("Wollongong", NSW, null)] }, { rec: [], unknownIn: ["NSW"], cond: c });
  add({ id: `SIM-${c}3`, title: `SIM ${c}3 opening soon in VIC`, status: "NOT_YET_RECRUITING", conditions: [cond],
    locations: [loc("Geelong", VIC, "NOT_YET_RECRUITING")] }, { rec: [], upcoming: true, cond: c });
  add({ id: `SIM-${c}4`, title: `SIM ${c}4 local site closed, US recruiting`, status: "RECRUITING", conditions: [cond],
    locations: [loc("Newcastle", NSW, "COMPLETED"), us("RECRUITING")] }, { rec: [], cond: c });
}
// Edge cases from the framework's acceptance tests.
add({ id: "SIM-X1", title: "SIM X1 breast cancer that has spread to the lung", status: "RECRUITING", conditions: ["Breast Cancer", "Lung Metastases"],
  locations: [loc("Sydney", NSW, "RECRUITING")] }, { rec: ["NSW"], cond: "BR", trap: "lungmets" });
add({ id: "SIM-X2", title: "SIM X2 small cell lung cancer only", status: "RECRUITING", conditions: ["Small Cell Lung Cancer"],
  locations: [loc("Sydney", NSW, "RECRUITING")] }, { rec: ["NSW"], cond: "LU", trap: "sclc" });
add({ id: "SIM-X3", title: "SIM X3 rectal cancer only", status: "RECRUITING", conditions: ["Rectal Cancer"],
  locations: [loc("Brisbane", QLD, "RECRUITING")] }, { rec: ["QLD"], cond: "BO", trap: "rectal" });
add({ id: "SIM-X4", title: "SIM X4 fallopian tube and primary peritoneal cancer", status: "RECRUITING", conditions: ["Fallopian Tube Cancer", "Primary Peritoneal Carcinoma"],
  locations: [loc("Melbourne", VIC, "RECRUITING")] }, { rec: ["VIC"], cond: "OV" });
add({ id: "SIM-X5", title: "SIM X5 terminated overall but NSW site says recruiting", status: "TERMINATED", conditions: ["Breast Cancer"],
  locations: [loc("Sydney", NSW, "RECRUITING")] }, { rec: [], conflict: true, cond: "BR" });
add({ id: "SIM-X6", title: "SIM X6 exercise during treatment for several cancers", status: "RECRUITING", conditions: ["Breast Cancer", "Colorectal Cancer", "Lung Cancer"],
  purpose: "SUPPORTIVE_CARE", phases: ["NA"], interventions: [{ name: "Supervised exercise", type: "BEHAVIORAL" }],
  locations: [loc("Sydney", NSW, "RECRUITING")] }, { rec: ["NSW"], cond: "MULTI" });

const RE = { breast: /breast/i, lung: /lung|nsclc|sclc/i, ovar: /ovar|fallopian|peritone/i, colorectal: /colorectal|colon|rect|bowel/i };
function ctRoute(reg) {
  return async route => {
    const url = new URL(route.request().url()), q = url.searchParams;
    reg.calls.push(url.toString());
    if (reg.fail) return route.fulfill({ status: 503, body: "unavailable" });
    if (q.get("countTotal")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ totalCount: 900, studies: [] }) });
    let list = S.map(s => s.study);
    if (q.get("filter.ids")) { const ids = q.get("filter.ids").split(","); list = list.filter(s => ids.includes(s.protocolSection.identificationModule.nctId)); }
    else {
      const cond = (q.get("query.cond") || "").toLowerCase(), k = Object.keys(RE).find(k => cond.includes(k) || RE[k].test(cond));
      list = k ? list.filter(s => s.protocolSection.conditionsModule.conditions.some(c => RE[k].test(c))) : list;
      const st = (q.get("filter.overallStatus") || "").split(",").filter(Boolean);
      if (st.length) list = list.filter(s => st.includes(s.protocolSection.statusModule.overallStatus));
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ studies: list }) });
  };
}

// Synthetic patients ("agents"). ans = quiz answers; cond = which module their cancer belongs to.
const PATIENTS = [
  { name: "Breast · NSW · spread · HER2 unknown", ans: { cancer: "breast", spread: "distant", treated: "past", state: "NSW" }, cond: "BR" },
  { name: "Breast · VIC · new diagnosis", ans: { cancer: "breast", spread: "local", treated: "no", state: "VIC" }, cond: "BR" },
  { name: "Breast · WA · no local sites", ans: { cancer: "breast", spread: "unsure", treated: "current", state: "WA" }, cond: "BR" },
  { name: "Lung · NSW · type not known", ans: { cancer: "lung", spread: "unsure", treated: "unsure", state: "NSW" }, cond: "LU" },
  { name: "Lung · QLD · spread", ans: { cancer: "lung", spread: "distant", treated: "current", state: "QLD" }, cond: "LU" },
  { name: "Ovarian · VIC · came back", ans: { cancer: "other", cancerOther: "ovary", spread: "back", treated: "past", state: "VIC" }, cond: "OV" },
  { name: "Bowel · QLD · spread", ans: { cancer: "bowel", spread: "distant", treated: "current", state: "QLD" }, cond: "BO" },
  { name: "Bowel · NSW · skipped everything optional", ans: { cancer: "bowel", spread: "unsure", treated: "unsure", state: "NSW" }, cond: "BO" },
  { name: "Breast · anywhere in Australia", ans: { cancer: "breast", spread: "unsure", treated: "unsure", state: "any" }, cond: "BR" },
  { name: "Breast · NSW · registry down", ans: { cancer: "breast", spread: "unsure", treated: "unsure", state: "NSW" }, cond: "BR", fail: true }
];

const STATE_LABEL = { NSW: "NSW", VIC: "VIC", QLD: "QLD", WA: "WA" };
async function run(browser, p) {
  const page = await openPage(browser, {});
  await page.route("https://clinicaltrials.gov/**", ctRoute({ calls: [], fail: !!p.fail }));
  const qs = new URLSearchParams({ who: "self", ...p.ans }).toString();
  await page.goto(BASE + "index.html#start?" + qs);
  for (let i = 0; i < 8 && !(await page.evaluate(() => document.body.dataset.view === "results")); i++) {
    const next = page.locator("#qNext");
    if (await next.isVisible() && await next.isEnabled()) await next.click(); else await page.locator(".q-opt").first().click();
    await page.waitForTimeout(150);
  }
  await page.waitForFunction(() => document.body.dataset.view === "results");
  await page.waitForFunction(() => !/Checking the registries/.test(document.querySelector("#status")?.textContent || ""), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const dom = await page.evaluate(() => {
    const out = { cards: [], text: document.querySelector("#view-results").innerText, status: document.querySelector("#status")?.innerText || "" };
    let group = "";
    for (const el of document.querySelectorAll("#view-results h2, #view-results article.tcard")) {
      if (el.tagName === "H2") { group = el.innerText; continue; }
      out.cards.push({ id: el.dataset.id, group, pill: el.querySelector(".tc-top .pill")?.innerText || "",
        why: [...el.querySelectorAll(".tc-why li")].map(li => ({ cls: li.className, ic: li.querySelector(".ic")?.textContent, t: li.innerText.replace(/^\S+\s*/, "") })) });
    }
    return out;
  });
  dom.errors = page.errors;
  await page.context().close();
  return dom;
}

function check(p, dom) {
  const f = [], ok = [], st = p.ans.state, T = id => S.find(s => s.truth.id === id)?.truth;
  const fail = (rule, msg) => f.push({ rule, msg }), pass = rule => ok.push(rule);
  if (p.fail) {
    /no (trials|studies|matches) (were )?found|there are no (trials|studies)/i.test(dom.text.replace(/[^.\n]*not a finding[^.\n]*/gi, "")) ? fail("Registry down", "Says no studies instead of a refresh error") : pass("Registry down");
    /couldn|unavailable|try again|could not/i.test(dom.text) ? pass("Error shown") : fail("Error shown", "No error message when the registry failed");
    return { f, ok };
  }
  /\b\d{1,3}\s?% (match|fit)|you are eligible|you're eligible|you qualify/i.test(dom.text) ? fail("No verdicts", "Shows a match percentage or eligibility verdict") : pass("No verdicts");
  dom.cards.length || /Show \d+ stud(y|ies) recruiting in other states/.test(dom.text) ? pass("Not hidden") : fail("Not hidden", "No studies shown or offered, though the registry has relevant ones");
  const ids = dom.cards.map(c => c.id); new Set(ids).size === ids.length ? pass("One card per study") : fail("One card per study", "Duplicate cards");
  for (const c of dom.cards) {
    const t = T(c.id); if (!t) continue;
    if (c.why.length > 3) fail("Max 3 reasons", `${c.id}: ${c.why.length} reasons`);
    for (const w of c.why) if (w.ic === "✓" && /check|unknown|not confirmed|need|unclear|may |might/i.test(w.t)) fail("No tick on uncertainty", `${c.id}: ✓ “${w.t}”`);
    const localLabel = /recruiting in|recruiting near/i.test(c.group) || /^recruiting in/i.test(c.pill);
    if (st !== "any" && localLabel && !t.rec.includes(st)) fail("Local label needs a recruiting local site", `${c.id} shown as “${c.group || c.pill}” but no ${st} site is listed recruiting${t.conflict ? " (study terminated overall)" : ""}${t.unknownIn ? " (site status missing)" : ""}`);
    if (st !== "any" && t.rec.includes(st) && !localLabel && (t.cond === p.cond || t.cond === "MULTI")) fail("Recruiting local site surfaced", `${c.id} has a recruiting ${st} site but sits in “${c.group}”`);
    if (localLabel && t.cond !== "MULTI" && t.cond !== p.cond) fail("Group 1 needs a relevant population", `${c.id} (a ${t.cond} study) is in “${c.group}” for a ${p.cond} patient`);
    if (t.upcoming && /recruiting in|recruiting near/i.test(c.group)) fail("Upcoming kept separate", `${c.id} upcoming but in “${c.group}”`);
    if (t.trap === "lungmets" && p.cond === "LU") { const claim = c.why.find(w => w.ic === "✓" && /lung/i.test(w.t)); if (claim) fail("Breast primary stays breast", `${c.id}: “${claim.t}” given a tick for a lung cancer patient`); }
    if (t.trap === "sclc" && p.cond === "LU") { const claim = c.why.find(w => w.ic === "✓" && /small cell/i.test(w.t)); if (claim) fail("SCLC vs NSCLC not assumed", `${c.id}: “${claim.t}” ticked though the patient's lung cancer type is unknown`); }
    if (t.cond !== "MULTI" && t.cond !== p.cond && !(t.trap === "lungmets" && p.cond === "LU") && !localLabel) fail("Right cancer module", `${c.id} (${t.cond}) shown to a ${p.cond} patient`);
  }
  if (!f.some(x => x.rule === "Max 3 reasons")) pass("Max 3 reasons");
  if (!f.some(x => x.rule === "No tick on uncertainty")) pass("No tick on uncertainty");
  if (!f.some(x => /Local label/.test(x.rule))) pass("Local label needs a recruiting local site");
  return { f, ok };
}

const browser = await launch();
const results = [];
for (const p of PATIENTS) {
  const dom = await run(browser, p);
  const { f, ok } = check(p, dom);
  results.push({ patient: p.name, cards: dom.cards.length, groups: [...new Set(dom.cards.map(c => c.group))], passed: [...new Set(ok)], findings: f, errors: dom.errors, sample: dom.cards.slice(0, 2) });
  console.log(`\n${p.name}: ${dom.cards.length} studies, ${f.length ? f.length + " finding(s)" : "all checks passed"}${dom.errors.length ? " · page errors: " + dom.errors.join("; ") : ""}`);
  for (const x of f) console.log(`  ✗ ${x.rule}: ${x.msg}`);
}
await browser.close();
await writeFile(new URL("./sim-results.json", import.meta.url), JSON.stringify(results, null, 2));
const total = results.reduce((n, r) => n + r.findings.length, 0);
console.log(`\n${results.length} patients, ${total} finding(s).`);
