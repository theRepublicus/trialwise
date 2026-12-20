import test from "node:test";
import assert from "node:assert/strict";
import {launch, openPage, BASE} from "./harness.mjs";
test("The finder uses published studies, filters sites locally and recovers from an empty search",async()=>{
 const browser=await launch();
 try {
  const p=await openPage(browser,{entry:'find-trials/',hash:'',signedIn:false});
  await p.waitForSelector('#jump');
  const rows=await p.evaluate(async()=>(await (await fetch('../study-index.json')).json()).studies);
  const requests=[];
  p.on('request',r=>requests.push(r.url()));
  for(const type of new Set(rows.map(row=>row.cancer))){
   await p.selectOption('#cancer', {label:type});
   const urls=await p.locator('article .actions a:nth-child(2)').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
   assert.deepEqual(urls,rows.filter(row=>row.cancer===type).map(row=>row.sourceURL));
  }
  await p.selectOption('#cancer',{label:'Breast cancer'});
  await p.selectOption('#state','NSW');
  assert.match(await p.innerText('article'),/Is radiation needed after breast surgery/);
  assert.match(await p.textContent('article'),/ROSALIE/);
  assert.doesNotMatch(await p.innerText('.places'),/VIC/);
  await p.check('#recruiting');
  await p.waitForSelector('.registry');
  await p.click('article button');
  assert.equal(await p.innerText('#count'),'1 study');
  await p.click('[type=reset]');
  assert.equal(await p.innerText('#count'),rows.length+' studies');
  assert.equal(p.url(),BASE+'find-trials/');
  assert.deepEqual(requests,[]);
  assert.deepEqual(await p.evaluate(()=>window.__storageWrites),[]);
  assert.deepEqual(p.errors,[]);
 } finally {await browser.close()}
});
test("Legacy quiz links redirect without a cancer selection and the finder can retry a failed load",async()=>{
 const browser=await launch();
 try{
  const p=await openPage(browser,{entry:'',hash:'',signedIn:false});
  await p.route('**/study-index.json',route=>route.fulfill({status:503}),{times:1});
  await p.goto(BASE+'demo/');
  await p.click('#retry');
  await p.waitForSelector('#jump');
  await p.goto(BASE+'my-trials/#lung-cancer');
  await p.waitForSelector('#jump');
  assert.equal(p.url(),BASE+'find-trials/');
  assert.equal(await p.inputValue('#cancer'),'');
  assert.deepEqual(p.errors,[]);
 }finally{await browser.close()}
});
test("Concierge and the empty saved list lead back to the finder",async()=>{
 const browser=await launch();
 try{
 const p=await openPage(browser,{entry:"",hash:"",signedIn:false});
 await p.locator('header nav').getByText('Concierge',{exact:true}).click();
 assert.equal(await p.locator('main form,main input').count(),0);
 assert.match(await p.innerText('main'),/Sign-ups and personal alerts are not available/);
 await p.getByText('Find trials now',{exact:false}).click();
 await p.waitForSelector('#jump');
 await p.locator('footer').getByText('Saved trials',{exact:true}).click();
 assert.equal(await p.locator('.demoPassword').count(),0);
 await p.click('#screen .resume');
 await p.waitForSelector('#jump');
 assert.equal(await p.evaluate(()=>localStorage.getItem('tw.account.v1')),null);
 assert.deepEqual(p.errors,[]);
 }finally{await browser.close()}
});
test("All 16 cancer guides work on mobile and open the correct study finder",async()=>{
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
   assert.deepEqual(await p.locator('.exampleTrial h3').allTextContents(),
    await p.locator('.tw-finder article > strong').allTextContents());
   assert.equal(await p.locator('.exampleTrial .brief-points li').count(),4);
   assert.equal(await p.locator('.exampleTrial .study-reference:not([open])').count(),2);
   assert.deepEqual(await p.locator('.tw-finder article a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),expected);
   assert.ok(await p.locator('.tw-finder').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
   await p.keyboard.press('Escape');
  }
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
  assert.match(await p.innerText('.reading h1'),/Saved studies .1./);
  await p.press('.visit-plan button','Enter');
  assert.equal(await p.evaluate(()=>window.__printed),1);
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
