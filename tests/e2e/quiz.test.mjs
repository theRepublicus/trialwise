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
 assert.equal(await p.locator("article.study").count(),0);
 const demo="fixture account passphrase";
 await p.locator('[name=secret]').fill(demo);
 await p.locator('[name=repeat]').fill(demo);
 await p.locator('button[type=submit]').click();
 await p.locator("article.study").first().waitFor();
 await p.getByRole("button",{name:"Save",exact:true}).first().click();
 await p.getByRole("button",{name:"Sign out",exact:true}).click();
 await p.locator('[name=secret]').fill(demo);
 await p.locator('button[type=submit]').click();
 await p.getByText('Saved studies (1)',{exact:true}).waitFor();
 await p.goto(BASE+"skin-cancer-clinical-trials/");
 await p.locator(".cta").first().click();
 await p.locator('[name=secret]').fill(demo);
 await p.locator('button[type=submit]').click();
 for(const name of [/Someone I care for/,/Under 18/,/NSW/,/Merkel cell carcinoma/]) await p.getByRole("button",{name}).first().click();
 await p.getByText("Zero Childhood Cancer",{exact:true}).waitFor();
 assert.equal(await p.locator('a[href*="clinicaltrials.gov"]').count(),0);
 await p.getByRole('button',{name:'Profile',exact:true}).click();
 await p.getByRole('button',{name:/Age range/}).click();
 await p.getByRole('button',{name:/40–59/}).click();
 await p.getByRole('button',{name:/Cancer details/}).click();
 await p.getByRole('button',{name:/Cutaneous squamous/}).click();
 await p.getByRole('button',{name:'Recommended',exact:true}).click();
 await p.getByText("Interstate studies",{exact:true}).waitFor();
 await p.getByRole("heading",{name:"Recommended"}).waitFor();
 assert.deepEqual(p.errors,[]);
 } finally {await browser.close()}
});