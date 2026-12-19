import test from 'node:test'
import assert from 'node:assert/strict'
import {launch, openPage} from './harness.mjs'

test('Guide logo and tools menu fit desktop and small phones', async () => {
  const browser = await launch()
  try {
    const p = await openPage(browser, {entry:'',hash:'',signedIn:false})
    const tools = p.locator('.tools-toggle')
    const panel = p.locator('#patient-tools')
    await p.waitForFunction(() => document.querySelector('header .brand img')?.naturalWidth > 0)
    for (const width of [320, 390, 1440]) {
      await p.setViewportSize({width,height:820})
      assert.equal(await panel.isVisible(), false)
      await tools.press('Enter')
      assert.equal(await panel.locator('a:visible').count(), 8)
      const box = await panel.boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1)
      await p.keyboard.press('Escape')
      assert.equal(await tools.getAttribute('aria-expanded'), 'false')
      assert.equal(await panel.isVisible(), false)
    }
    assert.deepEqual(p.errors, [])
  } finally {await browser.close()}
})
