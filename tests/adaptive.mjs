import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir = 'reports/adaptive-fps'
let reference
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const rate of [Number(process.env.SLOWDOWN || 6)])
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ])
      for (const adaptive of [false, true]) {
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
        await page.evaluate((adaptive) => {
          if (!adaptive) testArena.h.mobile = false
          const { h, app } = testArena
          Object.assign(h.store, { first: 8, second: 10, owned: [8] })
          h.store.draft.captains = [8, 10, 19, 1]
          Math.random = () => 6.5 / 2147483646
          const update = app.update
          // Trigger O at identical simulation ticks even if one display frame spans several ticks.
          app.update = function start(dt) {
            const g = h.store.battle
            if (g) {
              let tick = g.tick
              Object.defineProperty(g, 'tick', {
                get: () => tick,
                set(n) {
                  tick = n
                  if (n % 75 === 6) {
                    app.key('KeyI', true)
                    app.key('KeyI', false)
                  }
                  if (n === 481) window.snapshot480 = g.fighters.map((f) => [f.x, f.z, f.hp, f.mp, f.action])
                },
              })
              app.update = update
            }
            update(dt)
          }
        }, adaptive)
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Emulation.setCPUThrottlingRate', { rate })
        await tap('fight')
        await zone('attack')
        const stats = await page.evaluate(async () => {
          const { app, h } = testArena,
            g = h.store.battle
          let start = g.tick
          let fields = 0
          const tiers = [],
            sizes = []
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
              else {
                first = t
                start = g.tick
              }
              prev = t
              const tier = h.quality || 0
              if (tiers.at(-1) !== tier) {
                tiers.push(tier)
                sizes.push(h.canvas.width)
              }
              fields = Math.max(fields, g.fields.length)
              peak = Math.max(peak, g.fx.length)
              if (t - first < 9000) requestAnimationFrame(measure)
              else done()
            }),
          )
          const summary = {
            tiers,
            sizes,
            padCached: !!h.padCache?.key,
            fps: Math.round((1000 * data.frame.length) / (prev - first)),
            seconds: (prev - first) / 1000,
            long25: data.frame.filter((t) => t > 25).length,
            long33: data.frame.filter((t) => t > 33.34).length,
            long50: data.frame.filter((t) => t > 50).length,
            maxMs: Math.round(Math.max(...data.frame)),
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
        console.log(JSON.stringify({ width, height, rate, adaptive, ...stats, errors }))
        const snapshot = await page.evaluate(() => window.snapshot480)
        assert.ok(snapshot?.length >= 44)
        reference ??= snapshot
        assert.deepEqual(snapshot, reference)
        await page.screenshot({
          path: dir + '/battle' + width + '-' + rate + '-' + Number(adaptive) + '.png',
        })
        assert.ok(stats.actors >= 44 && stats.ticks > stats.seconds * 57)
        if (adaptive) {
          assert.ok(stats.padCached)
          assert.equal(stats.tiers[0], 1)
        }
        assert.ok(stats.cached)
        assert.ok(Number.isFinite(stats.ticks / stats.seconds))
        assert.deepEqual(errors, [])
        await page.close()
      }
} finally {
  await browser.close()
  server.close()
}
