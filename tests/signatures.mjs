import assert from 'node:assert/strict'
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import { roster } from '../src/combat.js'

const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const dir = 'reports/signatures'
fs.mkdirSync(dir, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 576 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const plans = [
    [0, 145, { 0: 'U', 56: 'H' }, '怒潮'],
    [1, 265, { 0: 'I', 154: 'H' }, 'pages'],
    [2, 120, { 0: 'U' }, '终问'],
    [3, 105, { 0: 'U', 64: 'H' }, '梦碎'],
    [4, 126, { 0: 'U' }, 'spin'],
    [5, 110, { 0: 'U' }, '狐焰'],
    [6, 100, { 0: 'U', 50: 'I' }, '坠击'],
    [7, 265, { 0: 'H', 70: 'U' }, '盾撞'],
    [8, 265, { 0: 'H' }, '远月'],
    [9, 68, { 0: 'H' }, '爆拳'],
    [10, 265, { 0: 'H' }, '共鸣'],
    [11, 105, { 0: 'U', 64: 'O' }, '追星'],
    [12, 70, { 0: 'K', 12: 'H' }, '炸场'],
    [13, 108, { 0: 'U', 61: 'H' }, '下班'],
    [14, 120, { 0: 'K', 12: 'O' }, '雷降'],
    [15, 105, { 0: 'H' }, 'tea'],
    [16, 265, { 0: 'H' }, '速递'],
    [17, 145, { 0: 'U' }, '锋尖'],
    [18, 95, { 0: 'I', 46: 'H' }, '显影'],
    [19, 160, { 0: 'H' }, 'snow'],
  ]
  for (const [id, dist, inputs, expected] of plans) {
    await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
    await page.waitForFunction(() => window.testArena?.app.zones.length > 4 && testArena.h.sync())
    await page.evaluate((id) => {
      const { h, app } = testArena
      window.tick = app.update
      app.update = () => {}
      Object.assign(h.store, { owned: [id, 4], first: id, second: 4, mute: true })
      app.key('KeyZ', true)
      app.key('KeyZ', false)
    }, id)
    await page.waitForFunction(() => testArena.h.store.battle?.local && testArena.h.sync())
    const result = await page.evaluate(
      ({ id, dist, inputs, expected }) => {
        const { app, h } = testArena
        const g = h.store.battle
        const [a, b] = g.fighters
        app.key('KeyD', true)
        for (let i = 0; i < 135 && b.x - a.x > dist * 1.62; i++) window.tick(1 / 60)
        app.key('KeyD', false)
        const effects = new Set()
        let fired = -1
        for (let i = 0; i < 215; i++) {
          const k = id === 2 && a.finisher?.live && a.phaseTime === 5 ? 'J' : inputs[i]
          if (k) app.key('Key' + k, true)
          window.tick(1 / 60)
          if (k) app.key('Key' + k, false)
          for (const fx of g.fx) {
            if ((id === 1 && i < 165) || (id === 4 && i < 22)) continue
            const name = fx.finisher || fx.kind
            effects.add(name)
            if (name === expected && fired < 0) fired = i
          }
          if (fired >= 0 && i >= fired + 4) break
        }
        return { effects: [...effects], damage: a.damage, fired }
      },
      { id, dist, inputs, expected },
    )
    await page.waitForTimeout(70)
    await page.screenshot({ path: dir + '/' + id + '.png' })
    console.log(id, roster[id].name, result)
    assert.ok(result.fired >= 0, roster[id].name)
    if (id === 4) assert.equal(result.damage, 69)
    if (id === 12) assert.equal(result.damage, Math.round(210 * 4))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
