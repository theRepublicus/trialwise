import test from 'node:test'
import assert from 'node:assert/strict'
import {launch, openPage, BASE} from './harness.mjs'

test('Guide logo, finder, primary navigation and footer tools fit small phones and desktops', async () => {
  const browser = await launch()
  try {
    const p = await openPage(browser, {entry:'',hash:'',signedIn:false})
    await p.waitForFunction(() => document.querySelector('header .brand img')?.naturalWidth > 0)
    for (const width of [320, 390, 1440]) {
      await p.setViewportSize({width,height:820})
      assert.deepEqual(await p.locator('header nav a').allTextContents(),['Home','Research','Concierge'])
      assert.equal(await p.locator('footer .site-columns h2').count(),4)
      assert.ok(await p.evaluate(()=> document.documentElement.scrollWidth<=innerWidth+1))
      assert.equal(await p.locator('.patient-nav a:visible').count(),width<=740?4:0)
      for (const a of await p.locator('header a:visible,footer a,.patient-nav a:visible').all()) {
        const box=await a.boundingBox()
        assert.ok(box && box.x>=0 && box.x+box.width<=width+1)
      }
    }
    await p.locator('header .quiz-link').click()
    assert.equal(p.url(), BASE+'find-trials/#guided')
    await p.locator("#guide-next").waitFor()
    assert.ok(await p.locator('#results').isHidden())
    assert.ok(await p.locator('#cancer').isVisible())
    await p.locator('#guide-skip').press('Enter')
    await p.locator("#jump").waitFor()
    assert.equal(await p.locator('#cancer option:not(:first-child)').count(),16)
    assert.deepEqual(p.errors, [])
  } finally {await browser.close()}
})
