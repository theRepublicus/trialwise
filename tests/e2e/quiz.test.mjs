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
   await p.goto(BASE+"my-trials/#"+link.split("/")[1].replace("-clinical-trials",""));
   await p.getByRole("button",{name:/Myself/}).waitFor();
   assert.equal(await p.getByRole("button",{name:/not sure/i}).count(),0);
 }
 await p.goto(BASE+"my-trials/#breast-cancer");
 await p.reload();
 for(const name of [/Myself/,/40–59/,/NSW/,/not sure/i]) await p.getByRole("button",{name}).first().click();
 assert.equal(await p.locator('[name=secret]').count(),0);
 await p.locator("article.study").first().waitFor();
 await p.getByRole("button",{name:"Save",exact:true}).first().click();
 const demo="fixture account passphrase";
 await p.locator('[name=secret]').fill(demo);
 await p.locator('[name=repeat]').fill(demo);
 await p.locator('button[type=submit]').click();
 await p.locator('.account-menu summary').click();
 await p.getByRole("button",{name:"Sign out",exact:true}).click();
 await p.locator('[name=secret]').fill(demo);
 await p.locator('button[type=submit]').click();
 await p.getByText('Saved studies (1)',{exact:true}).waitFor();
 await p.goto(BASE+"skin-cancer-clinical-trials/");
 await p.goto(BASE+"my-trials/#skin-cancer");
 await p.locator('[name=secret]').fill(demo);
 await p.locator('button[type=submit]').click();
 for(const name of [/Someone I care for/,/Under 18/,/NSW/,/Merkel cell carcinoma/]) await p.getByRole("button",{name}).first().click();
 await p.getByText("Zero Childhood Cancer",{exact:true}).waitFor();
 assert.equal(await p.locator('a[href*="clinicaltrials.gov"]').count(),0);
 await p.locator('.account-menu summary').click();
 await p.getByRole('button',{name:'Profile',exact:true}).click();
 await p.getByRole('button',{name:/Age range/}).click();
 await p.getByRole('button',{name:/40–59/}).click();
 await p.getByRole('button',{name:/Cancer details/}).click();
 await p.getByRole('button',{name:/Cutaneous squamous/}).click();
 await p.getByRole('button',{name:/Location/}).click();
 await p.getByRole('button',{name:/^NT/}).click();
 await p.getByRole('button',{name:'Studies',exact:true}).click();
 await p.getByText("Interstate studies",{exact:true}).waitFor();
 await p.getByRole('button',{name:'View study',exact:true}).first().click();
 for(const name of ['What are they testing?','Who can take part?','Who do I contact?'])await p.getByRole('heading',{name,exact:true}).waitFor();
 assert.equal(await p.locator('.studyPage .statusbar').count(),1);
 await p.locator('.studyPage .locations summary').click();
 await p.locator('.siteRow').first().waitFor();
 await p.locator('.account-menu summary').click();
 await p.getByRole('button',{name:'Profile',exact:true}).click();
 await p.getByRole('button',{name:/Cancer type/}).click();
 await p.locator('#cancerChoice').selectOption('breast-cancer');
 await p.getByRole('button',{name:'Update profile'}).click();
 await p.getByText('Saved studies (1)',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Studies',exact:true}).click();
 await p.getByRole('heading',{name:'Studies'}).waitFor();
 await p.locator('header a[href="../"]').first().waitFor();
 await p.locator('.account-menu summary').click();
 await p.getByRole('button',{name:'Sign out',exact:true}).click();
 await p.getByRole('button',{name:'Start again',exact:true}).click();
 await p.locator('#cancerChoice').selectOption('lung-cancer');
 await p.getByRole('button',{name:/Start quiz/}).click();
 for (const name of [/Myself/,/40–59/,/NSW/,/not sure/i]) await p.getByRole("button",{name}).first().click();
 await p.locator('.account-menu summary').click();await p.getByText('Save progress',{exact:true}).click();
 await p.locator('[name=secret]').fill(demo+'2');
 await p.locator('[name=repeat]').fill(demo+'2');
 await p.locator('button[type=submit]').click();
 await p.getByText('Saved studies (0)',{exact:true}).waitFor();
 await p.locator('.account-menu summary').click();
 await p.getByRole('button',{name:'Sign out',exact:true}).click();
 await p.locator('#accounts').selectOption({label:'Account 1'});
 await p.locator('[name=secret]').fill(demo);
 await p.locator('button[type=submit]').click();
 await p.locator('.account-menu summary').click();
 await p.getByRole('button',{name:'Profile',exact:true}).click();
 await p.getByRole('button',{name:/Cancer type/}).click();
 await p.locator('#cancerChoice').selectOption('breast-cancer');
 await p.getByRole('button',{name:'Update profile'}).click();
 await p.getByText('Saved studies (1)',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Studies',exact:true}).click();
 await p.getByRole("heading",{name:"Studies"}).waitFor();
 assert.deepEqual(p.errors,[]);
 } finally {await browser.close()}
});
test("Concierge preview, isolated test login and eligibility labels",async()=>{
 const browser=await launch();
 try{
 const p=await openPage(browser,{entry:"",hash:"",signedIn:false});
 await p.locator('header nav').getByText('Concierge',{exact:true}).click();
 await p.locator('#email').fill('sample@example.com');
 await p.locator('#wait button').click();
 await p.locator('#thanks').waitFor();
 await p.locator('#undo').click();
 await p.locator('footer').getByText('Saved trials',{exact:true}).click();
 assert.equal(await p.locator('.demoPassword').count(),0);
 await p.getByRole('button',{name:'Try demo'}).click();
 await p.getByRole('button',{name:'View study',exact:true}).first().click();
 await p.getByRole('heading',{name:'Could I qualify?',exact:true}).waitFor();
 assert.equal(await p.locator('.criterion').count(),3);
 assert.equal(await p.locator('#size').count(),0);
 assert.equal(await p.evaluate(()=>localStorage.getItem('tw.account.v1')),null);
 assert.deepEqual(p.errors,[]);
 }finally{await browser.close()}
});
test("All 16 cancer guides work on mobile and open the correct quiz",async()=>{
 const browser=await launch();
 try{
  const p=await openPage(browser,{entry:'',hash:'',signedIn:false,viewport:{width:390,height:844}});
  for (const slug of ["brain-cancer","breast-cancer","lung-cancer","melanoma","prostate-cancer","bowel-cancer","cervical-cancer","kidney-cancer","leukaemia","liver-cancer","lymphoma","multiple-myeloma","ovarian-cancer","pancreatic-cancer","skin-cancer","stomach-cancer"]){
   await p.goto(BASE+slug+'-clinical-trials/');
   assert.equal(await p.locator('.exampleTrial').count(),2);
   assert.equal(await p.locator('.paper').count(),2);
   assert.equal(await p.locator('.marker').count(),2);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),slug);
   await p.locator('[data-finder]').click();
   await p.getByRole('button',{name:'Show studies'}).click();
   const expected=await p.evaluate(async slug=>(await (await fetch('../study-index.json')).json()).studies.filter(r=>r.slug===slug).map(r=>r.sourceURL),slug);
   assert.equal(expected.length,2);
   assert.deepEqual(await p.locator('.tw-finder article a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),expected);
   assert.ok(await p.locator('.tw-finder').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   await p.keyboard.press('Escape');
  }
  assert.deepEqual(p.errors,[]);
 }finally{await browser.close()}
});

test("Cancer resume link, shortlist and appointment summary on mobile",async()=>{
 const browser=await launch();
 try{
  const p=await openPage(browser,{entry:'',hash:'',signedIn:false,viewport:{width:390,height:844}});
  await p.goto(BASE+'my-trials/#brain-cancer:resume');
  await p.getByRole('heading',{name:'Saved studies'}).waitFor();
  await p.getByRole('button',{name:'Try demo'}).click();
  await p.getByRole('button',{name:'Save',exact:true}).first().click();
  await p.getByRole('button',{name:/Prepare for a visit/}).click();
  await p.locator('dialog[open] #brief section').waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.locator('#brief input').uncheck();
  assert.ok(await p.locator('#printSelected').isDisabled());
  await p.locator('#brief input').check();
  await p.emulateMedia({media:'print'});
  assert.ok(await p.locator('#brief').isVisible());
  assert.deepEqual(p.errors,[]);
 }finally{await browser.close()}
});

test("Mobile public search, history, state map and browser-only saves",async()=>{
 const browser=await launch();
 try{
  const p=await openPage(browser,{entry:'',hash:'',signedIn:false,viewport:{width:360,height:800}});
  await p.selectOption('#pick','./kidney-cancer-clinical-trials/');
  await p.locator('#quick-find button').click();
  await p.locator('.public-card').first().waitFor();
  assert.equal(await p.locator('.public-card').count(),2);
  await p.fill('#place','NoSuchHospital');
  assert.equal(await p.locator('.public-card').count(),0);
  await p.fill('#place','NCT07489495');
  assert.equal(await p.locator('.public-card').count(),1);
  await p.click('#map-toggle');
  await p.click('[data-code="VIC"]');
  assert.equal(await p.inputValue('#region'),'VIC');
  await p.getByText('View study',{exact:true}).click();
  await p.goBack();
  assert.equal(await p.locator('.study-body').isVisible(),false);
  await p.goForward();
  await p.locator('.study-body').waitFor();
  assert.equal(p.url(),BASE);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.locator('.row-actions .secondary').click();
  const frame=p.frameLocator('#save-public iframe');
  for(const field of ['secret','repeat'])await frame.locator('[name='+field+']').fill('synthetic bookmark test');
  await frame.locator('button[type=submit]').click();
  await p.locator('#save-public').waitFor({state:'hidden'});
  assert.ok(!await p.evaluate(()=>JSON.stringify(localStorage).includes('NCT07489495')));
  await p.goto(BASE+'my-trials/#resume');
  await p.fill('[name=secret]','synthetic bookmark test');
  await p.click('button[type=submit]');
  await p.locator('.publicSaved').waitFor();
  assert.match(await p.innerText('.publicSaved'),/NCT07489495/);
  assert.deepEqual(p.errors,[]);
 }finally{await browser.close()}
});

test("Report sample has a mobile list and accessible city controls",async()=>{
 const browser=await launch();
 try{
  const p=await openPage(browser,{entry:'australian-clinical-trials-report/',hash:'#map',signedIn:false,viewport:{width:360,height:800}});
  assert.match(await p.innerText('#count'),/26 studies/);
  assert.equal(await p.locator('#results details').count(),6);
  await p.click('#more');
  assert.equal(await p.locator('#results details').count(),26);
  await p.click('#map-toggle');
  await p.click('#city-buttons [data-area="Sydney"]');
  assert.match(await p.innerText('#count'),/Sydney/);
  await p.click('#reset');
  await p.fill('#query','Westmead');
  assert.match(await p.innerText('#results'),/Westmead/i);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.setViewportSize({width:1366,height:920});
  await p.locator('#pins [data-area="Sydney"]').waitFor();
  assert.deepEqual(p.errors,[]);
 }finally{await browser.close()}
});
