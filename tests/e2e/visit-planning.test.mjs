import test from "node:test";
import assert from "node:assert/strict";
import { launch, openPage, BASE } from "./harness.mjs";

test("Visit planning links reach the public report on narrow screens", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, { entry: "interstate-cancer-trials/", hash: "",
      signedIn: false, viewport: { width: 320, height: 800 } });
    for (const width of [320, 390]) {
      await p.setViewportSize({ width, height: 800 });
      for (const slug of ["interstate-cancer-trials", "cancer-clinical-trial-costs"]) {
        for (const section of ["travel", "checklist"]) {
          await p.goto(BASE + slug + "/");
          assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          const link = p.locator(`#plan-visit a[href$="#${section}"]`);
          assert.equal(await link.count(), 1);
          await link.focus();
          await p.keyboard.press("Enter");
          await p.waitForURL(BASE + "australian-clinical-trials-report/#" + section);
          assert.ok(await p.locator("#" + section).isVisible());
        }
      }
    }
    assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});
