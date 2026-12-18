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
