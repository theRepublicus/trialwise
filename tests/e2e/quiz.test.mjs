import test from "node:test";
import assert from "node:assert/strict";
import {launch, openPage, BASE} from "./harness.mjs";
test("Pages homepage, all 16 trial quizzes and breast cancer dashboard", async () => {
 const browser = await launch();
 try {
 const p = await openPage(browser,{entry:"",hash:"",signedIn:false});
 const options = await p.locator("#pick option").evaluateAll(items=>items.filter(o=>o.value).map(o=>o.value));
 assert.equal(options.length,16);
 for (const link of options) {
   const url = new URL(link,BASE);
   assert.ok(url.href.startsWith(BASE));
   await p.goto(url.href);
   if (!url.pathname.endsWith("/my-trials/")) await p.locator(".cta").first().click();
   await p.getByRole("button",{name:/Myself/}).waitFor();
   assert.equal(await p.getByRole("button",{name:/not sure/i}).count(),0);
 }
 await p.goto(BASE+"my-trials/#breast-cancer");
 await p.reload();
 for(const name of [/Myself/,/40–59/,/NSW/,/not sure/i]) await p.getByRole("button",{name}).first().click();
 await p.getByRole("heading",{name:"Recommended"}).waitFor();
 assert.deepEqual(p.errors,[]);
 } finally {await browser.close()}
});