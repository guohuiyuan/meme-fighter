import assert from 'node:assert/strict'
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'

const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const dir = 'reports/progress'
fs.mkdirSync(dir, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const wait = (k) =>
    page.waitForFunction(
      (k) => window.testArena?.app.zones.some((z) => z.key === k) && testArena.h.sync(),
      k,
      { timeout: 6000 },
    )
  async function tap(key) {
    await wait(key)
    const [x, y] = await page.evaluate((k) => {
      const { app, h } = testArena
      const z = app.zones.find((z) => z.key === k)
      return [(z.x * innerWidth) / h.w, (z.y * innerHeight) / h.h]
    }, key)
    await page.touchscreen.tap(x, y)
    await page.waitForTimeout(85)
  }
  const wallet = () =>
    page.evaluate(() => {
      const { owned, claimed, points } = testArena.h.store
      return [owned, claimed, points]
    })
  const snap = (file) => page.screenshot({ path: dir + '/' + file + '.png' })
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await wait('start')
  await snap('starter')
  await tap('id1')
  await wait('earn')
  await snap('short')
  await tap('earn')
  await wait('fight')
  await tap('back')
  assert.deepEqual(await wallet(), [[], [], 0])
  await page.evaluate(() =>
    localStorage.setItem(
      'meme-fighter.progress.v1',
      JSON.stringify({ v: 1, points: 30, difficulty: 2, mute: true, musicOff: false }),
    ),
  )
  await page.reload()
  await tap('id3')
  await wait('claim')
  await snap('free-a')
  await tap('back')
  assert.deepEqual(await wallet(), [[], [], 30])
  await tap('id3')
  await tap('claim')
  await tap('next')
  await tap('id5')
  await tap('claim')
  assert.deepEqual(await wallet(), [[3, 5], ['A', 'S'], 30])
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForFunction(() => testArena.h.w > testArena.h.h)
  await tap('prev')
  await tap('id1')
  await wait('redeem')
  await snap('buy-ss')
  await tap('redeem')
  assert.equal(await page.evaluate(() => testArena.h.store.first), 1)
  await tap('id1')
  assert.deepEqual(await wallet(), [[3, 5, 1], ['A', 'S'], 6])
  await page.reload()
  await tap('id1')
  await wait('start')
  await tap('next')
  await tap('id7')
  await wait('redeem')
  await page.keyboard.press('Enter')
  await wait('start')
  assert.deepEqual(await wallet(), [[3, 5, 1, 7], ['A', 'S'], 0])
  await page.reload()
  await tap('id2')
  await wait('earn')
  await tap('back')
  await tap('next')
  await tap('id7')
  await tap('start')
  await tap('fight')
  await wait('pause')
  assert.equal(await page.evaluate(() => testArena.h.store.battle.fighters[0].id), 7)
  assert.deepEqual(errors, [])
  console.log(
    'Free A/S, cancel, insufficient balance, legacy upgrade, SS and A redemption, reload and play passed.',
  )
} finally {
  await browser.close()
  server.close()
}
