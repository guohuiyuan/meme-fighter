import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const dir = 'reports/signals'
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const errors = []
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  for (const id of [11, 0, 9, 12, 18, 8, 1]) {
    await page.setViewportSize(
      id === 1 || id === 9 ? { width: 390, height: 844 } : { width: 844, height: 390 },
    )
    await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
    await page.waitForFunction(() => window.testArena?.app.zones.length > 4 && testArena.h.sync())
    await page.evaluate((id) => {
      const { app, h } = testArena
      window.stepGame = app.update
      app.update = () => {}
      Object.assign(h.store, { first: id, second: 4, owned: [id, 4], mute: true })
      app.key('KeyZ', true)
      app.key('KeyZ', false)
    }, id)
    await page.waitForFunction(() => testArena.h.store.battle?.local && testArena.h.sync())
    const capture = async (label) => {
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      await page.screenshot({ path: dir + '/' + label + '.png', scale: 'css' })
    }
    const state = await page.evaluate((id) => {
      const { app, h } = testArena
      const g = h.store.battle
      const [a, b] = g.fighters
      const dist = id === 9 ? 110 : id === 11 ? 265 : 186
      app.key('KeyD', true)
      for (let i = 0; i < 135 && b.x - a.x > dist * 1.62; i++) stepGame(1 / 60)
      app.key('KeyD', false)
      for (let i = 0; i < 8; i++) stepGame(1 / 60)
      app.key('KeyO', true)
      for (let i = 0; i < 9; i++) stepGame(1 / 60)
      app.key('KeyO', false)
      return { targets: [...g.threatened], charge: g.cues[0]?.charge }
    }, id)
    assert.deepEqual(state.targets, [1], String(id))
    assert.ok(state.charge > 0 && state.charge < 1)
    await capture('ult-' + id)
    // Freeze the exact wind-up frame and inspect it at the lowest render tier too.
    await page.evaluate(() => {
      const { h } = testArena
      h.quality = 2
      h.resizeSurface()
    })
    await capture('ult-low-' + id)
    assert.deepEqual(await page.evaluate(() => [...testArena.h.store.battle.threatened]), [1])
    if (id === 11 || id === 1) {
      const frame = async (ticks, roll = false) =>
        page.evaluate(
          ([n, roll]) => {
            const { app, h } = testArena
            const g = h.store.battle
            if (roll) app.key('KeyV', true)
            for (let i = 0; i < n; i++) stepGame(1 / 60)
            if (roll) app.key('KeyV', false)
            const f = g.fighters[1]
            return { safe: f.immune, span: f.immuneSpan, targets: [...g.threatened], hp: f.hp }
          },
          [ticks, roll],
        )
      const start = await frame(3, true)
      assert.ok(start.safe > 0 && start.safe < start.span)
      assert.deepEqual(start.targets, [])
      await capture('immune-' + id)
      assert.equal(await page.evaluate(() => testArena.h.floorKey?.tier), 2)
      const late = await frame(12)
      assert.equal(late.hp, start.hp)
      assert.ok(late.safe > 0 && late.safe < start.safe && late.span === start.span)
      await capture('late-' + id)
      const end = await frame(6)
      assert.equal(end.span, 0)
      assert.equal(end.safe, 0)
      await capture('end-' + id)
    }
    console.log(id, 'passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
