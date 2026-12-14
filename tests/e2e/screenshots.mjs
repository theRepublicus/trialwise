// Captures the "after" screenshots in docs/screenshots/after/ using fixture data only.
// Run: cd tests/e2e && npm run screenshots
import { launch, openPage, search, BASE } from "./harness.mjs";
import { ctStudy } from "./fixtures.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/screenshots/after");
await mkdir(out, { recursive: true });
const shot = (p, name, full = true) => p.screenshot({ path: path.join(out, name + ".png"), fullPage: full });
const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(150); };

const b = await launch();
const p = await openPage(b);
await p.waitForTimeout(300); await shot(p, "01_home");
await search(p, { spread: "distant", treated: "past" }); await p.waitForSelector("#list .tcard"); await p.waitForTimeout(200);
await shot(p, "02_results_default");
for (const id of ["#incSoon", "#incVerify", "#otherStates"]) await p.check(id);
await p.locator('.tcard[data-id="DEMO-T06"] summary').click();
await p.click('[data-save="DEMO-T06"]'); await p.click('[data-save="DEMO-T09"]');
await p.waitForTimeout(200); await shot(p, "03_results_groups_details_saved");
p.reg.overrides["DEMO-T06"] = ctStudy({ id: "DEMO-T06", title: "DEMO T06 early breast cancer surgery study", status: "RECRUITING",
  locations: [{ facility: "Example Hospital North", city: "Sydney", state: "New South Wales", country: "Australia", status: "COMPLETED" }] });
await go(p, "#shortlist"); await p.click("#recheckBtn"); await p.waitForSelector(".tcard .notice.warn"); await p.waitForTimeout(200);
await shot(p, "04_shortlist_site_change");
await p.click("#printBtn"); await p.emulateMedia({ media: "print" }); await shot(p, "05_print_sheet"); await p.emulateMedia({ media: "screen" });
for (const [i, v] of [[6, "account"], [7, "dashboard"], [8, "profile"], [9, "updates"], [10, "preferences"], [11, "support"], [12, "research"]]) {
  await go(p, "#" + v); await shot(p, `${String(i).padStart(2, "0")}_${v}`);
}
await go(p, "#preferences"); await p.check("#dPrU"); await p.check("#dPrSE"); await p.click('[data-d="savePrefs"]');
await go(p, "#updates"); await p.click('[data-d="openReferral"]'); await shot(p, "13_updates_sponsored_invitation");

const reg = { fail: true, anzFail: true, xss: false, delay: {}, overrides: {}, calls: [], external: [] };
const e = await openPage(b, { reg }); await search(e); await e.waitForSelector("#list .empty"); await shot(e, "14_registry_error");

const m = await openPage(b, { viewport: { width: 390, height: 844 } });
await m.waitForTimeout(300); await shot(m, "15_mobile_home");
await search(m); await m.waitForSelector("#list .tcard"); await shot(m, "16_mobile_results");
await go(m, "#support"); await shot(m, "17_mobile_support");
await b.close();
console.log("Saved to", out);
