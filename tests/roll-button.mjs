import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const dir = 'reports/roll-button'
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
})
try {
  for (const [mode, width, height] of [
    ['portrait', 390, 844],
    ['wide', 844, 390],
    ['turned', 360, 740],
    ['desktop', 1280, 720],
  ]) {
    const mobile = mode !== 'desktop'
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 2 : 1,
    })
    const errors = []
    page.setDefaultTimeout(8000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
    const zone = (key) =>
      page.waitForFunction(
        (key) => window.testArena?.app.zones.some((z) => z.key === key) && testArena.h.sync(),
        key,
      )
    const point = (key, offset = 0) =>
      page.evaluate(
        ([key, offset]) => {
          const { h, app } = testArena
          const z = app.zones.find((z) => z.key === key)
          const x = (z.x + z.w * offset) / h.w,
            y = z.y / h.h
          return {
            x: (h.turned ? 1 - y : x) * innerWidth,
            y: (h.turned ? x : y) * innerHeight,
          }
        },
        [key, offset],
      )
    const tap = async (key) => {
      await zone(key)
      const p = await point(key)
      await page.touchscreen.tap(p.x, p.y)
    }
    await zone('start')
    await page.evaluate(() => {
      testArena.h.store.mute = true
      testArena.h.store.owned = [testArena.h.store.first, testArena.h.store.second]
      window.advance = testArena.app.update
      testArena.app.update = () => {}
    })
    const advance = (frames) =>
      page.evaluate((n) => {
        for (let i = 0; i < n; i++) window.advance(1 / 60)
        return testArena.h.store.battle.fighters.map(({ action, dir, sp, immune }) => ({
          action,
          dir,
          sp,
          immune,
        }))
      }, frames)
    if (!mobile) {
      await page.keyboard.press('z')
      await page.waitForFunction(() => testArena.h.store.battle?.local && testArena.h.sync())
      for (const key of ['a', 'h', 'ArrowRight', 'v']) await page.keyboard.down(key)
      const pair = await advance(2)
      assert.deepEqual(
        pair.map((f) => [f.action, f.dir]),
        [
          ['rollGround', -1],
          ['rollGround', 1],
        ],
      )
      assert.ok((await advance(26)).every((f) => f.action !== 'rollGround'))
    } else {
      await tap('start')
      await tap('fight')
      await zone('roll')
      if (mode === 'turned') {
        await tap('turn')
        await page.waitForFunction(
          () => testArena.h.turned && testArena.app.zones.some((z) => z.key === 'roll' && z.x > 720),
        )
      }
      const clear = await page.evaluate(() => {
        const { app, h } = testArena,
          r = app.zones.find((z) => z.key === 'roll')
        return (
          r.y + r.h / 2 <= h.box.bottom &&
          app.zones.every((z) => z === r || Math.hypot(r.x - z.x, r.y - z.y) >= (r.w + z.w) / 2)
        )
      })
      assert.ok(clear, mode + ' roll must be inside safe area and clear of other controls')
      await page.screenshot({ path: dir + '/' + mode + '.png', scale: 'css' })
      const cdp = await page.context().newCDPSession(page)
      const send = (type, points) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: points.map((p, id) => ({ ...p, id })),
        })
      const roll = await point('roll')
      await send('touchStart', [roll])
      const [first] = await advance(1)
      assert.equal(first.action, 'rollGround')
      assert.equal(first.dir, 1)
      assert.ok(first.immune > 0)
      assert.equal(first.sp, 264)
      assert.notEqual((await advance(26))[0].action, 'rollGround')
      await send('touchEnd', [])
      await advance(1)
      const left = await point('joy', -0.34)
      await send('touchStart', [left])
      await send('touchStart', [left, roll])
      await send('touchEnd', [])
      const [reverse] = await advance(1)
      assert.equal(reverse.action, 'rollGround')
      assert.equal(reverse.dir, -1)
      // Keep the original pointer captured while the backing canvas shrinks twice.
      await advance(26)
      await send('touchStart', [await point('joy', 0.36)])
      const check = await page.evaluate(() => {
        const { h, app } = testArena
        const box = JSON.stringify(h.box)
        const canvas = h.canvas
        const zones = JSON.stringify(app.zones)
        const tiers = new Set()
        // Inspect the input itself. A hit or wall can stop a fighter even when the stick is held.
        const pk = h.pk,
          g = h.store.battle
        let samples = 0
        h.pk = {
          next(input) {
            if (input.x > 0.9) samples++
            return null
          },
        }
        g.online = true
        for (let i = 0; i < 36; i++) {
          advance(1 / 30)
          tiers.add(h.quality ?? 0)
        }
        g.online = false
        h.pk = pk
        return { tiers: [...tiers], box, zones, width: canvas.width, css: canvas.clientWidth, samples }
      })
      await send('touchEnd', [])
      assert.deepEqual(check.tiers, [0, 1, 2])
      assert.equal(check.samples, 36, mode + ' joystick must remain held through quality changes')
      assert.equal(check.width, Math.floor(width * 1.2))
      assert.equal(check.css, width)
      await page.waitForFunction(() => testArena.h.floorKey?.tier === 2)
      assert.equal(await page.evaluate(() => JSON.stringify(testArena.h.box)), check.box)
      assert.equal(await page.evaluate(() => JSON.stringify(testArena.app.zones)), check.zones)
    }
    assert.deepEqual(errors, [])
    console.log(mode, 'passed')
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
