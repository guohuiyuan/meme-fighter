import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import { comboReplay } from '../src/training.js'
import { measurements } from '../src/measurements.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
for (const [id, data] of measurements.entries())
  for (const [index, route] of data.routes.entries()) {
    const replay = comboReplay(id, id === 2 ? 1 : 2, index)
    for (let i = 0; i < replay.game.demo.route.duration; i++) replay.update(1 / 39)
    const target = replay.game.fighters[1]
    assert.equal(target.max - target.hp, route.damage, id + ' / ' + index)
    replay.update(1)
    assert.equal(replay.game.tick, 1)
  }
console.log('All 40 replay totals and loops match')
const dir = 'reports/guide'
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1280, 720],
    [360, 640],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 1000,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
    page.setDefaultTimeout(7000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const wait = (key) =>
      page.waitForFunction(
        (k) => window.testArena?.app.zones.some((z) => z.key === k) && testArena.h.sync(),
        key,
      )
    const tap = async (key) => {
      await wait(key)
      const [x, y] = await page.evaluate((key) => {
        const { app, h } = testArena
        const z = app.zones.find((z) => z.key === key)
        return [(z.x / h.w) * innerWidth, (z.y / h.h) * innerHeight]
      }, key)
      await page.touchscreen.tap(x, y)
    }
    const shot = async (label) => {
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      await page.screenshot({ path: dir + '/' + label + '-' + width + '.png', scale: 'css' })
    }
    await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
    await wait('help')
    await page.evaluate(() => {
      const { h, app } = testArena
      Object.assign(h.store, { first: 11, second: 1, owned: [11, 1], mute: true })
      window.advance = app.update
      app.update = () => {}
    })
    await tap('help')
    await wait('guide-stats')
    await shot('list')
    await tap('guide-stats')
    await tap('guide-tab-1')
    await wait('demo-ult')
    await shot('stats')
    await tap('demo-ult')
    await tap('demo-back')
    await wait('guide-combo')
    assert.equal(await page.evaluate(() => testArena.h.store.guideIndex), 1)
    await tap('guide-combo')
    await wait('guide-play')
    await tap('guide-tab-1')
    await page.waitForFunction(
      () => testArena.h.store.guide === 'combo' && testArena.h.store.guideIndex === 1,
    )
    await shot('combo')
    await tap('guide-play')
    await wait('demo-back')
    await page.evaluate(() => {
      for (let i = 0; i < 75; i++) advance(1 / 39)
    })
    await shot('play')
    await tap('demo-back')
    await tap('guide-list')
    await tap('resume')
    await wait('start')
    await page.keyboard.press('z')
    await wait('pause')
    const snapshot = () =>
      page.evaluate(() => {
        const g = testArena.h.store.battle
        return [g.tick, ...g.fighters.map((f) => [f.hp, f.mp, f.x, f.z])]
      })
    const before = await snapshot()
    for (const key of ['p', '2', 'ArrowRight', 'Enter']) await page.keyboard.press(key)
    await wait('demo-back')
    await page.evaluate(() => {
      for (let i = 0; i < 360; i++) advance(1 / 60)
    })
    await page.keyboard.press('Escape')
    await wait('guide-play')
    await page.keyboard.press('Escape')
    await wait('guide-stats')
    await page.keyboard.press('p')
    await wait('pause')
    assert.deepEqual(await snapshot(), before)
    assert.deepEqual(errors, [])
    await page.close()
    console.log(width, 'touch, keyboard, preview and frozen match passed')
  }
} finally {
  await browser.close()
  server.close()
}
