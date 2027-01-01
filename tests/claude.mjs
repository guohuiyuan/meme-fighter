import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'

const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true })
    page.setDefaultTimeout(7000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
    const tap = async (key) => {
      await page.waitForFunction(
        (k) => window.testArena?.app.zones.some((z) => z.key === k) && testArena.h.sync(),
        key,
      )
      const [x, y] = await page.evaluate((k) => {
        const { app, h } = testArena,
          z = app.zones.find((z) => z.key === k)
        return [(z.x * innerWidth) / h.w, (z.y * innerHeight) / h.h]
      }, key)
      await page.touchscreen.tap(x, y)
    }
    await page.waitForFunction(() => window.testArena?.h.sync())
    await page.evaluate(() => {
      testArena.h.store.owned = [1]
    })
    await tap('id1')
    await tap('help')
    await page.waitForFunction(() => testArena.app.zones.some((z) => z.key === 'resume'))
    await page.screenshot({ path: 'reports/claude-guide-' + width + '.png' })
    await tap('resume')
    if (width > 900) {
      await page.keyboard.press('z')
      await page.waitForFunction(() => testArena.h.store.battle?.local && testArena.h.sync())
      await page.keyboard.press('i')
      await page.waitForFunction(
        () =>
          testArena.h.store.battle.fighters[0].copyCount === 1 &&
          testArena.h.store.battle.fighters[0].action === 'stand',
      )
      await page.keyboard.press('i')
    } else {
      await tap('start')
      for (let i = 0; i < 3; i++) await tap('map')
      await tap('fight')
      await tap('lift')
      await page.waitForFunction(
        () =>
          testArena.h.store.battle.fighters[0].copyCount === 1 &&
          testArena.h.store.battle.fighters[0].action === 'stand',
      )
      await tap('lift')
    }
    await page.waitForFunction(() => testArena.h.store.battle.fighters[0].copyCount === 2)
    await page.waitForFunction(() => testArena.h.store.battle.fighters[0].action === 'stand')
    await page.screenshot({ path: 'reports/claude-copies-' + width + '.png' })
    await page.waitForFunction(() =>
      testArena.h.store.battle.fighters.some((f) => f.copyOf === 0 && f.mp < f.maxmp),
    )
    assert.deepEqual(errors, [])
    console.log(width, 'two copies cast autonomously')
    if (width === 1280) {
      await page.reload()
      await page.waitForFunction(
        () => window.testArena?.app.zones.some((z) => z.key === 'start') && testArena.h.sync(),
      )
      await page.evaluate(() => {
        const { app, h } = testArena
        Object.assign(h.store, { first: 7, second: 1, owned: [7], mute: true })
        const random = Math.random
        Math.random = () => 5.5 / 2147483646
        try {
          for (let i = 0; i < 2; i++) {
            app.key('Enter', true)
            app.key('Enter', false)
          }
        } finally {
          Math.random = random
        }
      })
      await page.waitForFunction(() => testArena.h.store.battle && testArena.h.sync())
      const cpu = await page.evaluate(() => {
        const { app, h } = testArena
        const g = h.store.battle
        const enemy = g.fighters[1]
        let started = 0
        while (!g.end && g.tick < 3000 && !enemy.copyCount) {
          app.update(1 / 60)
          if (!started && enemy.action === 'lift') started = g.tick
        }
        return [enemy.id, g.difficulty, started, g.tick, enemy.copyCount, g.fighters[2]?.copyOf]
      })
      assert.ok(cpu[2] > 0)
      assert.deepEqual(cpu, [1, 2, cpu[2], cpu[2] + 15, 1, 1])
      await page.screenshot({ path: 'reports/claude-cpu.png' })
      console.log('Unassisted normal CPU summon', cpu)
      assert.deepEqual(errors, [])
    }
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
