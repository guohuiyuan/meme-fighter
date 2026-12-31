import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir = 'reports/progress'
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    const Original = window.Audio
    window.Audio = class extends Original {
      constructor(src) {
        super(src)
        if (src?.includes('midnight')) window.track = this
      }
    }
  })
  const ready = (k) =>
    page.waitForFunction(
      (k) => window.testArena?.app.zones.some((z) => z.key === k) && testArena.h.sync(),
      k,
      { timeout: 5000 },
    )
  const tap = async (k) => {
    await ready(k)
    const [x, y] = await page.evaluate((k) => {
      const { app, h } = testArena,
        z = app.zones.find((z) => z.key === k)
      return [(z.x * innerWidth) / h.w, (z.y * innerHeight) / h.h]
    }, k)
    await page.touchscreen.tap(x, y)
    await page.waitForTimeout(110)
  }
  const snap = (name) => page.screenshot({ path: dir + '/' + name + '.png' })
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await tap('level')
  await tap('level')
  await tap('prev')
  await tap('id19')
  await snap('locked')
  assert.deepEqual(
    await page.evaluate(() => {
      const s = testArena.h.store
      return [s.first, s.locked, s.difficulty]
    }),
    [0, 19, 4],
  )
  await tap('start')
  await ready('pause')
  await page.waitForFunction(() => window.track?.loop && !track.paused && track.currentTime > 0.12)
  assert.equal(await page.evaluate(() => testArena.h.store.battle.difficulty), 4)
  await page.evaluate(() => {
    track.currentTime = track.duration - 0.3
  })
  await page.waitForFunction(() => track.currentTime < 1 && !track.paused, null, { timeout: 2000 })
  await tap('pause')
  assert.ok(await page.evaluate(() => track.paused))
  await tap('music')
  await tap('resume')
  assert.ok(await page.evaluate(() => track.paused))
  await page.keyboard.press('m')
  await page.waitForFunction(() => !track.paused)
  await tap('pause')
  await tap('home')
  assert.deepEqual(await page.evaluate(() => [track.paused, testArena.h.store.points]), [true, 0])
  for (let i = 0; i <= 2; i++) {
    await tap('start')
    await ready('pause')
    if (i) await page.keyboard.press('j')
    await page.evaluate(() => {
      for (let n = 0; n <= 3601; n++) testArena.app.update(1 / 60)
    })
    await ready('home')
    assert.deepEqual(await page.evaluate(() => [testArena.h.store.points, track.paused]), [i, true])
    if (i === 2) await snap('reward')
    await tap('home')
  }
  await page.reload()
  await tap('next')
  await tap('id5')
  await snap('unlocked')
  assert.deepEqual(
    await page.evaluate(() => {
      const s = testArena.h.store
      return [s.first, s.points, s.difficulty, s.musicOff]
    }),
    [5, 2, 4, false],
  )
  await tap('start')
  await ready('pause')
  await page.waitForFunction(() => window.track?.currentTime > 0.1)
  assert.equal(await page.evaluate(() => testArena.h.store.battle.fighters[0].id), 5)
  assert.deepEqual(errors, [])
  console.log(
    'Passed difficulty, lock, music playback, real loop, pause/resume, abort, settlement, reload and unlocked play.',
  )
} finally {
  await browser.close()
  server.close()
}
