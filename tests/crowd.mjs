import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir = 'reports/crowd'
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

    for (const key of ['start', 'count', 'map', 'map', 'army', 'squad', 'squad']) await tap(key)
    await page.evaluate(() => {
      const { h, app } = testArena
      Object.assign(h.store, { first: 8, second: 10, owned: [8] })
      h.store.draft.captains = [8, 10, 19, 1]
      Math.random = () => 6.5 / 2147483646
      const update = app.update
      let next = 5
      app.update = (dt) => {
        const g = h.store.battle
        if (g && g.tick >= next) {
          app.key('KeyI', true)
          app.key('KeyI', false)
          next += 75
        }
        update(dt)
      }
    })
    await tap('fight')
    await zone('attack')
    const stats = await page.evaluate(async () => {
      const { app, h } = testArena,
        g = h.store.battle
      const start = g.tick
      let fields = 0
      const data = { update: [], draw: [], frame: [] }
      for (const k of ['update', 'draw']) {
        const fn = app[k]
        app[k] = (...args) => {
          const t = performance.now()
          fn(...args)
          data[k].push(performance.now() - t)
        }
      }
      let prev = 0,
        peak = 0,
        first = 0
      await new Promise((done) =>
        requestAnimationFrame(function measure(t) {
          if (prev) data.frame.push(t - prev)
          else first = t
          prev = t
          fields = Math.max(fields, g.fields.length)
          peak = Math.max(peak, g.fx.length)
          if (t - first < 6500) requestAnimationFrame(measure)
          else done()
        }),
      )
      const summary = {
        actors: g.fighters.length,
        peakEffects: peak,
        fields,
        cached: !!h.skyKey && !h.noLayer,
        ticks: g.tick - start,
        frames: data.frame.length,
      }
      for (const k in data) {
        const a = data[k].sort((a, b) => a - b)
        summary[k] = [0.5, 0.95, 0.99].map((n) => Number(a[Math.floor(n * a.length)].toFixed(2)))
      }
      return summary
    })
    console.log(width, 'ms p50/p95/p99', stats)
    await page.screenshot({ path: dir + '/battle' + width + '.png' })
    assert.ok(stats.actors >= 44 && stats.ticks > 350 && stats.frames > 210)
    assert.ok(stats.fields > 0 && stats.cached)
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
