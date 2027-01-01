import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir = 'reports/challenge'
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const [width, height] of [
    [390, 844],
    [1280, 720],
    [844, 390],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 1000,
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
    const plan = () => page.evaluate(() => testArena.h.store.draft)
    const shot = async (name) => page.screenshot({ path: dir + '/' + name + width + '.png' })
    await tap('start')
    await zone('fight')

    await shot('default-')
    await tap('remove-1')
    await tap('fight')
    assert.deepEqual((await plan()).sides, [0])
    await tap('add-seat')
    for (let i = 0; i < 6; i++) {
      if (width === 1280) await page.keyboard.press('r')
      else await tap('add')
    }
    for (const [slot, id] of [
      [1, 11],
      [2, 6],
      [3, 4],
    ]) {
      await tap('change-' + slot)
      await tap('pick-' + id)
      await zone('fight')
    }
    assert.deepEqual((await plan()).captains.slice(1, 4), [11, 6, 4])
    await tap('team-1')
    await tap('team-1')
    await tap('team-1')
    assert.deepEqual((await plan()).sides, [0, 0, 1, 1, 1, 1, 1, 1])
    await shot('lineup-')
    await tap('team-1')
    await tap('army')
    await tap('squad')
    await shot('battle-plan-')
    await tap('fight')
    await zone('attack')
    const snapshot = () =>
      page.evaluate(() => {
        const g = testArena.h.store.battle
        return { teams: g.fighters.map((f) => f.team), ids: g.fighters.slice(0, g.captains).map((f) => f.id) }
      })
    const before = await snapshot()
    assert.deepEqual(before.ids.slice(1, 4), [11, 6, 4])
    assert.deepEqual(before.teams, [0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1])
    await page.waitForFunction(() => testArena.h.store.battle.tick > 40)
    await page.waitForFunction(() => {
      const { ctx, canvas } = testArena.h
      const pixels = ctx.getImageData(0, Math.floor(canvas.height / 2), canvas.width, 1).data
      return new Set(pixels).size > 32
    })
    await shot('fight-')
    await page.evaluate(() => {
      const { app, h } = testArena
      for (let i = 0; i < 1600 && !h.store.battle.end; i++) app.update(0.1)
    })
    await zone('resume')
    assert.equal(await page.evaluate(() => testArena.h.store.battle.winner), 1)
    await tap('resume')
    await zone('attack')
    assert.deepEqual(await snapshot(), before)
    await tap('pause')
    await tap('home')
    await tap('start')
    await tap('reset')
    await tap('army')
    await tap('solo')
    await tap('fight')
    await zone('attack')
    assert.deepEqual((await snapshot()).teams, [0, 1])
    await tap('pause')
    await tap('home')
    await tap('start')
    await tap('team-0')
    await tap('fight')
    assert.deepEqual((await plan()).sides, [1, 1])
    await tap('add')
    await tap('add')
    await tap('fight')
    await zone('attack')
    assert.deepEqual((await snapshot()).teams, [1, 1, 2, 2])
    await tap('pause')
    await tap('home')
    await tap('start')
    for (let i = 4; i < 12; i++) await tap('add')
    await shot('full-')
    await tap('fight')
    await zone('attack')
    assert.equal((await snapshot()).ids.length, 12)
    await page.waitForFunction(() => testArena.h.store.battle.tick > 40)
    await shot('full-fight-')
    assert.deepEqual(errors, [])
    console.log(width, '1v7 selections, mixed troops, full round, rematch, back to duel passed')
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
