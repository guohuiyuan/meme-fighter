import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import { frames } from '../src/atlas.js'
import { codes } from '../src/catalog.js'
import { match } from '../src/combat.js'
import { rank } from '../src/models.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const dir = 'reports/gallery'
  fs.mkdirSync(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await page.waitForFunction(() => window.testArena?.app.zones.length > 4)
  await page.evaluate(() => {
    testArena.h.store.owned = Array.from({ length: 20 }, (_, i) => i)
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (String(text).includes('  ·  生命 ')) window.gradeText = text
      return original.call(this, text, ...args)
    }
  })
  const wait = async (key) =>
    page.waitForFunction((k) => testArena.app.zones.some((z) => z.key === k) && testArena.h.sync(), key, {
      timeout: 3000,
    })
  async function press(key) {
    await wait(key)
    const { x, y } = await page.evaluate((k) => testArena.app.zones.find((z) => z.key === k), key)
    await page.touchscreen.tap(x, y)
  }
  const snap = async (name) => {
    await page.waitForTimeout(72)
    await page.screenshot({ path: dir + '/' + name + '.png' })
  }
  for (let id = 0; id < 20; id++) {
    if (id % 5 === 0 && id) await press('next')
    if (!frames[id] && process.argv.includes('--partial')) continue
    assert.equal(frames[id].length, 20)
    await press('player')
    await press('id' + id)
    let other = Math.floor(id / 5) * 5 + ((id + 1) % 5)
    if (!frames[other]) other = 0
    if (other !== 0 || id < 5) {
      await press('cpu')
      await press('id' + other)
    }
    await press('player')
    await wait('start')
    assert.equal(await page.evaluate(() => testArena.h.store.first), id)
    if (id % 5 === 0) await snap('menu' + id)
    await page.evaluate(() => {
      window.gradeText = ''
    })
    await press('help')
    await page.waitForFunction(() => window.gradeText, null, { timeout: 3000 })
    const badge = await page.evaluate(() => window.gradeText)
    assert.ok(badge.startsWith(rank(id) + '  ·  生命 1500  ·  MP 600'), badge)
    await press('resume')
    await wait('start')
    await page.keyboard.press('z')
    await wait('pause')
    const actual = await page.evaluate(() => testArena.h.store.battle.fighters.map((f) => [f.id, f.max]))
    const expected = match(id, other).fighters.map((f) => [f.id, f.max])
    assert.deepEqual(actual, expected, 'packaged hero HP differs from simulation')
    await snap(codes[id])
    await page.keyboard.press('d')
    await page.keyboard.press('y')
    await page.waitForFunction(() => testArena.h.store.battle.fighters[0].action === 'skill', null, {
      timeout: 1800,
    })
    await press('pause')
    await press('home')
  }
  assert.deepEqual(errors, [])
  console.log('All available portraits, grades, common stats, local duels and signature actions passed')
} finally {
  await browser.close()
  server.close()
}
