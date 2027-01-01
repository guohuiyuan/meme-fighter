import { arts } from '../src/arts.js'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir = 'reports/ranges'
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const [width, height] of [
    [1280, 720],
    [844, 390],
    [390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 1000,
      deviceScaleFactor: width < 1000 ? 2 : 1,
      hasTouch: true,
    })
    const errors = []
    page.setDefaultTimeout(7000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
    const zone = (k) =>
      page.waitForFunction(
        (k) => window.testArena?.app.zones.some((z) => z.key === k) && testArena.h.sync(),
        k,
      )
    const tap = async (k) => {
      await zone(k)
      const [x, y] = await page.evaluate((k) => {
        const { app, h } = testArena,
          z = app.zones.find((z) => z.key === k)
        return [(z.x * innerWidth) / h.w, (z.y * innerHeight) / h.h]
      }, k)
      await page.touchscreen.tap(x, y)
    }

    await zone('help')
    await page.evaluate(() => {
      const { h, app } = testArena
      Object.assign(h.store, { first: 0, owned: Array.from({ length: 20 }, (_, i) => i), mute: true })
      window.advance = app.update
      app.update = () => {}
    })
    const shot = async (key) => {
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      )
      await page.screenshot({ path: dir + '/' + width + '-' + key + '.png' })
    }
    await tap('help')
    await zone('demo-skill')
    await shot('list')
    await tap('demo-ult')
    await zone('demo-back')
    await page.evaluate(() => window.advance(0.31))
    await shot('tide')
    await page.evaluate(() => window.advance(0.18))
    await shot('crest')
    await tap('demo-back')
    await tap('resume')
    const samples =
      width === 1280
        ? arts.flatMap((entries, id) => entries.map((entry) => [id, entry.key]))
        : [
            [17, 'skill'],
            [2, 'slam'],
            [12, 'ult'],
            [4, 'skill'],
            [10, 'ult'],
            [8, 'ult'],
            [1, 'ult'],
            [3, 'ult'],
            [6, 'ult'],
            [11, 'skill'],
            [11, 'lift'],
            [11, 'ult'],
            [16, 'ult'],
            [18, 'ult'],
            [18, 'skill'],
            [6, 'lift'],
            [6, 'skill'],
            [4, 'slam'],
            [5, 'slam'],
            [6, 'slam'],
            [9, 'skill'],
            [14, 'ult'],
            [19, 'slam'],
          ]
    for (const [id, key] of samples) {
      await zone('start')
      await page.evaluate((id) => {
        testArena.h.store.first = id
      }, id)
      await tap('help')
      if (width === 1280) {
        await page.keyboard.press({ skill: 'y', slam: 'i', lift: 'u', ult: 'o' }[key])
      } else await tap('demo-' + key)
      await zone('demo-back')
      await page.evaluate(() => window.advance(0.45))
      await shot('hero' + id + '-' + key)
      await page.keyboard.press('Escape')
      await tap('resume')
    }
    await zone('start')
    await page.keyboard.press('z')
    await zone('help')
    await tap('help')
    const snap = () =>
      page.evaluate(() => {
        const g = testArena.h.store.battle
        return [g.tick, ...g.fighters.map((f) => [f.id, f.x, f.hp, f.mp])]
      })
    const before = await snap()
    await tap('demo-ult')
    await zone('demo-back')
    await page.evaluate(() => {
      for (let i = 0; i < 360; i++) window.advance(1 / 60)
    })
    await tap('demo-skill')
    await page.evaluate(() => {
      for (let i = 0; i < 175; i++) window.advance(1 / 60)
    })
    await tap('demo-back')
    await tap('resume')
    await zone('pause')
    assert.deepEqual(await snap(), before)
    assert.deepEqual(errors, [])
    console.log(width, samples.length, 'guide, preview, switch, replay, resume verified')
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
