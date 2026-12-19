import test from "node:test";
import assert from "node:assert/strict";
import { launch, openPage, BASE } from "./harness.mjs";

test("Priority public discovery routes fit mobile and declare canonical URLs", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "", hash: "", signedIn: false, viewport: { width: 360, height: 800 } });
    for (const slug of ["melanoma-clinical-trials", "recurrent-glioblastoma-trials", "interstate-cancer-trials",
      "melanoma-or-skin-cancer-trials", "leukaemia-clinical-trials", "lymphoma-clinical-trials", "concierge"]) {
      await p.goto(BASE + slug + "/");
      assert.equal(await p.locator("h1").count(), 1, slug);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), slug);
      assert.equal(await p.locator("link[rel=canonical]").getAttribute("href"), "https://trialwise.com.au/" + slug + "/");
    }
    assert.match(await p.locator("main").innerText(), /Trialwise Australia’s cancer trial Concierge is coming soon/);
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});
