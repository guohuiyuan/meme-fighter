import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'

const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 440, height: 716 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  let attempts = 0
  await page.route('**/troops.*.png', (route) =>
    ++attempts < 3 ? route.fulfill({ status: 404, body: '' }) : route.continue(),
  )
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await page.waitForFunction(() => window.testArena?.h.sync() && testArena.app.zones.length > 4)
  await page.evaluate(() => {
    Object.assign(testArena.h.store, { first: 15, second: 1, mute: true, musicOff: true })
  })
  await page.keyboard.press('Enter')
  await page.evaluate(() => {
    const plan = testArena.h.store.draft
    plan.map = 3
    plan.teams[1] = [10, 4, 10]
  })
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => testArena.h.store.battle.tick >= 8, null, { timeout: 5000 })
  assert.equal(attempts, 2)
  await page.screenshot({ path: 'reports/missing-army.png' })
  await page.keyboard.down('d')
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].x > 300)
  await page.keyboard.up('d')
  await page.waitForFunction(() => performance.getEntriesByType('resource')
    .some((r) => r.name.includes('/troops.') && r.decodedBodySize > 10000))
  await page.waitForFunction(() => testArena.h.store.battle.tick > 135)
  await page.screenshot({ path: 'reports/recovered-army.png' })
  assert.equal(attempts, 3)
  assert.deepEqual(errors, [])
  console.log('Two failed sprite requests, movement with fallback, third request restored soldiers in battle.')
} finally {
  await browser.close()
  server.close()
}
