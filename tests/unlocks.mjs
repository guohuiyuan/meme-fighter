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
  await tap('id3')
  await tap('check')
  assert.match(await page.evaluate(() => testArena.h.store.notice), /登录/)
  await page.evaluate(() => {
    window.follows = false
    window.toy = { getAuthorRelation: async () => ({ status: 'ok', data: { isFollowing: window.follows } }) }
  })
  await tap('check')
  await snap('locked')
  assert.deepEqual(
    await page.evaluate(() => {
      const s = testArena.h.store
      return [s.first, s.locked, s.difficulty]
    }),
    [16, 3, 4],
  )
  assert.match(await page.evaluate(() => testArena.h.store.notice), /还需关注/)
  await page.evaluate(() => {
    window.follows = true
  })
  await tap('check')
  await tap('next')
  await tap('next')
  for (const id of [12, 13]) {
    await tap('id' + id)
    assert.equal(await page.evaluate(() => testArena.h.store.first), id)
  }
  await snap('verified')
  assert.deepEqual(
    await page.evaluate(() => {
      const { points, owned, claimed } = testArena.h.store
      return [points, owned, claimed]
    }),
    [0, [], []],
  )
  await tap('next')
  await tap('id19')
  await tap('start')
  await tap('fight')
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
    await tap('fight')
    await ready('pause')
    if (i) await page.keyboard.press('j')
    await page.evaluate(() => {
      for (let n = 0; n < 36000 && !testArena.h.store.battle.end; n++) testArena.app.update(1 / 60)
    })
    await ready('home')
    assert.deepEqual(await page.evaluate(() => [testArena.h.store.points, track.paused]), [i, true])
    if (i === 2) await snap('reward')
    await tap('home')
  }
  await page.reload()
  await tap('id3')
  await tap('back')
  await tap('next')
  await tap('id5')
  await ready('claim')
  await tap('back')
  await tap('next')
  await tap('next')
  await tap('id19')
  await snap('unlocked')
  assert.deepEqual(
    await page.evaluate(() => {
      const s = testArena.h.store
      return [s.first, s.points, s.difficulty, s.musicOff]
    }),
    [19, 2, 4, false],
  )
  await tap('start')
  await tap('fight')
  await ready('pause')
  await page.waitForFunction(() => window.track?.currentTime > 0.1)
  assert.equal(await page.evaluate(() => testArena.h.store.battle.fighters[0].id), 19)
  await page.reload()
  await tap('cpu')
  await tap('id3')
  await tap('next')
  await tap('next')
  await tap('next')
  await tap('id16')
  await ready('check')
  await tap('back')
  await page.keyboard.press('z')
  await ready('check')
  assert.deepEqual(
    await page.evaluate(() => {
      const s = testArena.h.store
      return [s.first, s.second, s.locked, !!s.battle]
    }),
    [16, 3, 3, false],
  )
  await page.evaluate(() => {
    window.toy = { getAuthorRelation: async () => ({ status: 'ok', data: { isFollowing: true } }) }
  })
  await tap('check')
  await ready('pause')
  assert.deepEqual(
    await page.evaluate(() => {
      const g = testArena.h.store.battle
      return [g.local, ...g.fighters.map((f) => f.id)]
    }),
    [true, 16, 3],
  )
  assert.deepEqual(errors, [])
  console.log(
    'Passed difficulty, lock, music playback, real loop, pause/resume, abort, settlement, reload, mocked Toy follow and free play.',
  )
} finally {
  await browser.close()
  server.close()
}
