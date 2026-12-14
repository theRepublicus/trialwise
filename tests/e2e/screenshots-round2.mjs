// Screenshots for docs/AUDIT_ROUND_2.md (fictional fixtures only). Run: node screenshots-round2.mjs
import { launch, openPage, search, registry, BASE } from "./harness.mjs";
import { mkdir } from "node:fs/promises";
const OUT = new URL("../../docs/screenshots/round2/", import.meta.url).pathname;
await mkdir(OUT, { recursive: true });
const b = await launch();
const shot = (p, n, full = false) => p.screenshot({ path: OUT + n + ".png", fullPage: full });
const wait = p => p.waitForSelector("#status:not(:empty), #list .empty");
for (const [w, h, tag] of [[1440, 960, "desktop"], [390, 844, "mobile"]]) {
  const p = await openPage(b, { viewport: { width: w, height: h }, reducedMotion: "reduce" });
  await shot(p, `${tag}_01_home_full`, true);
  await p.goto(BASE + "index.html#start?who=carer"); await p.waitForTimeout(200); await shot(p, `${tag}_02_carer_quiz`);
  await search(p); await wait(p); await shot(p, `${tag}_03_results`);
  await p.evaluate(() => document.querySelector("#list .grp-verify")?.scrollIntoView()); await p.waitForTimeout(100); await shot(p, `${tag}_04_unknown_status_section`);
  const reg = registry(); reg.fail = true;
  const q = await openPage(b, { reg, viewport: { width: w, height: h } }); await search(q, { cancer: "bowel" }); await wait(q); await shot(q, `${tag}_05_outage_partial`);
  const reg2 = registry(); reg2.fail = true; reg2.anzFail = true;
  const r = await openPage(b, { reg: reg2, viewport: { width: w, height: h } }); await search(r); await wait(r); await shot(r, `${tag}_06_outage_full`);
  await p.click('[data-save="DEMO-T06"]'); await p.evaluate(() => { location.hash = "#shortlist"; }); await p.waitForTimeout(200); await shot(p, `${tag}_07_shortlist`);
  await p.evaluate(() => { location.hash = "#support"; }); await p.waitForTimeout(200); await shot(p, `${tag}_08_support_preview`);
}
await b.close();
console.log("saved to", OUT);
