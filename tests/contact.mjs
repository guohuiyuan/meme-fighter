import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const dir = 'reports/contact'
fs.mkdirSync(dir, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await page.waitForFunction(() => window.testArena?.app.zones.length > 4 && testArena.h.sync())
  await page.evaluate(() => {
    const { app, h } = testArena
    const update = app.update
    app.update = () => {}
    h.store.mute = true
    h.store.owned = [h.store.second]
    app.key('KeyZ', true)
    const [a, b] = h.store.battle.fighters
    window.advance = (n) => {
      for (let i = 0; i < n; i++) update(1 / 60)
    }
    app.key('KeyD', true)
    for (let i = 0; i < 140 && b.x - a.x > 91; i++) window.advance(1)
    app.key('KeyD', false)
    app.key('KeyJ', true)
  })
  for (const n of [1, 3, 3, 9, 4, 12, 6, 12, 10, 20, 25]) {
    const [tick, action, pose, hp] = await page.evaluate((n) => {
      window.advance(n)
      const g = testArena.h.store.battle
      return [g.tick, g.fighters[0].action, g.fighters[0].sprite, g.fighters[1].hp]
    }, n)
    await page.waitForTimeout(38)
    await page.screenshot({ path: dir + '/' + tick + '.png' })
    console.log(tick, action, pose, hp)
  }
  assert.deepEqual(errors, [])
  assert.ok(await page.evaluate(() => testArena.h.store.battle.fighters[0].damage > 0))
} finally {
  await browser.close()
  server.close()
}
