import test from "node:test";
import assert from "node:assert/strict";
import { launch, openPage } from "./harness.mjs";

test("Public search gives patients next steps without mixing in fictional studies", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"",hash:"",signedIn:false,viewport:{width:390,height:844}});
    await p.selectOption("#pick", "./breast-cancer-clinical-trials/");
    await p.locator("#quick-find button").click();
    await p.locator(".public-card").first().waitFor();
    assert.ok(await p.locator(".plain-summary").first().isVisible());
    assert.ok(await p.locator(".listing-meta time").first().getAttribute("datetime"));
    assert.equal(await p.locator("#information-from").isVisible(), false);
    assert.equal(await p.locator("#browse-results a[href*='my-trials']").count(), 0);
    await p.fill("#place", "NonexistentTestHospital");
    assert.ok(await p.locator(".no-trials").isVisible());
    assert.equal(await p.locator(".recovery a").getAttribute("href"), "https://www.anzctr.org.au/TrialSearch.aspx");
    assert.equal(await p.locator(".phone-link").getAttribute("href"), "tel:131120");
    await p.getByText("Remove search term",{exact:true}).click();
    assert.ok(await p.locator(".public-card").first().isVisible());
    await p.locator("footer a[href='./find-trials/']").click();
    await p.locator("#jump").waitFor()
    assert.equal(await p.locator("#cancer option:not(:first-child)").count(), 16);
    assert.deepEqual(p.errors, []);
  } finally { await browser.close(); }
});

test("Home search, trial risks and printable questions remain reachable on small screens", async () => {
  const browser = await launch();
  try {
    const p = await openPage(browser, {entry:"",hash:"",signedIn:false,viewport:{width:320,height:640}});
    await p.evaluate(() => document.fonts.ready);
    const button = p.getByRole("button",{name:"Search trials",exact:true});
    assert.ok(await button.isVisible());
    const box = await button.boundingBox();
    assert.ok(box.y + box.height < (await p.locator('.patient-nav').boundingBox()).y);
    assert.equal(await p.getByRole("link",{name:"Guided search",exact:true}).getAttribute('href'),'./find-trials/#guided');
    const risk = p.locator('#questions details').filter({hasText:'What are the risks?'});
    await risk.locator('summary').press('Enter');
    assert.ok(await risk.locator('p').isVisible());
    await p.locator('#visit-questions button').press('Enter');
    assert.equal(await p.evaluate(()=>window.__printed),1);
    await p.emulateMedia({media:'print'});
    assert.equal(await p.locator('#visit-questions li:visible').count(),4);
    assert.equal(await p.locator('#quick-find').isVisible(),false);
    assert.deepEqual(p.errors,[]);
  } finally { await browser.close(); }
});
