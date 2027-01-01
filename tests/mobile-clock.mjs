import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'

const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
})
try {
  const errors = []
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    deviceScaleFactor: 2,
    hasTouch: true,
  })
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await page.waitForFunction(() => window.testArena?.h.sync())
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => testArena.app.zones.some((z) => z.key === 'fight'))
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => testArena.h.store.battle?.tick > 4 && testArena.h.sync())
  const results = await page.evaluate(() => {
    const { loop, app, h } = testArena
    const g = h.store.battle
    loop.sleep()
    const advance = (fps, seconds) => {
      const start = g.tick,
        t = loop.lastTime
      for (let n = 1; n <= fps * seconds; n++) loop.step(t + (n * 1000) / fps)
      return g.tick - start
    }
    // Drive Phaser itself with known frame timestamps, including the focus warm-up.
    loop.focus()
    const start30 = advance(30, 3)
    loop.blur()
    const visible30 = advance(30, 3)
    loop.focus()
    const normal = advance(60, 3)
    const low = advance(15, 3)
    const high = advance(120, 1)
    app.key('Escape', true)
    app.key('Escape', false)
    const paused = advance(20, 1)
    app.key('Escape', true)
    app.key('Escape', false)
    const resumed = advance(30, 1)
    const stall = advance(1, 1)
    return { start30, visible30, normal, low, high, paused, resumed, stall }
  })
  console.log(results)
  for (const key of ['start30', 'visible30', 'normal', 'low'])
    assert.ok(Math.abs(results[key] - 180) <= 1, key + ' ticks ' + results[key])
  for (const key of ['high', 'resumed']) assert.ok(Math.abs(results[key] - 60) <= 1, key)
  assert.equal(results.paused, 0)
  assert.ok(results.stall <= 9)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
