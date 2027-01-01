import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir = 'reports/formation'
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
    await tap('army')
    await tap('+00')
    await tap('+12')
    assert.deepEqual((await plan()).teams, [
      [1, 0, 0],
      [0, 0, 1],
    ])
    await tap('mirror')
    assert.deepEqual((await plan()).teams, [
      [1, 0, 0],
      [1, 0, 0],
    ])
    await tap('solo')
    assert.equal((await plan()).seconds, 0)
    await shot('unlimited')
    for (const seconds of [30, 60, 90, 0]) {
      await tap('clock')
      assert.equal((await plan()).seconds, seconds)
    }
    await tap('difficulty')
    await tap('squad')
    assert.equal((await plan()).difficulty, 3)
    if (width === 1280) {
      await page.keyboard.press('1')
      assert.equal((await plan()).teams[0][0], 2)
      await page.keyboard.press('Shift+1')
    }
    assert.deepEqual((await plan()).teams, [
      [1, 1, 1],
      [1, 1, 1],
    ])
    await page.waitForTimeout(120)
    await shot('plan')
    await tap('fight')
    await zone('attack')
    assert.equal(await page.evaluate(() => testArena.h.store.battle.time), null)
    const army = await page.evaluate(() => testArena.h.store.battle.fighters.map((f) => f.team))
    assert.deepEqual(army, [0, 1, 0, 0, 0, 1, 1, 1])
    assert.equal(await page.evaluate(() => testArena.app.zones.some((z) => z.key === 'dash')), false)
    if (width === 1280) {
      await page.keyboard.press('p')
      await zone('resume')
      assert.equal(await page.evaluate(() => testArena.h.store.help), true)
      await page.keyboard.press('p')
      await zone('attack')
      await page.keyboard.press('Escape')
      await zone('resume')
      await page.keyboard.press('Escape')
      await zone('attack')
    }
    await page.waitForTimeout(370)
    await shot('army')
    await page.waitForFunction(() => testArena.h.store.battle.shots.some((s) => s.art === 'arrow'))
    await page.waitForFunction(() =>
      testArena.h.store.battle.fighters.some((f) => f.unit != null && f.damage > 0),
    )
    await page.waitForTimeout(350)
    assert.deepEqual(errors, [])
    console.log(width, 'both teams configured, arrows rendered, troops dealt damage')
    for (let map = 1; map < 4; map++) {
      await tap('pause')
      await tap('home')
      await tap('start')
      if (map === 1) {
        await tap('count')
        await tap('change-2')
        await tap('pick-7')
        await tap('army')
        await tap('+20')
        await tap('mirror')
        await tap('pair')
        assert.deepEqual((await plan()).teams, Array(4).fill([2, 1, 1]))
      }
      if (map > 1) await tap('army')
      if (map === 2) {
        await tap('squad')
        await tap('squad')
        assert.deepEqual((await plan()).teams, Array(4).fill([10, 4, 10]))
      }
      if (map === 3) await tap('squad')
      await tap('map')
      assert.equal((await plan()).map, map)
      await shot('teams' + map + '-')
      await tap('fight')
      await zone('attack')
      await page.waitForTimeout(360)
      await shot('map' + map + '-')
      const status = await page.evaluate(() => {
        const g = testArena.h.store.battle
        return [g.width, g.captains, g.fighters.length]
      })
      assert.deepEqual(status, [[0, 680, 1330, 1700][map], 4, [0, 20, 44, 16][map]])
      if (map === 2) {
        await page.waitForFunction(() => testArena.h.store.battle.tick > 85)
        console.log(width, '44 combatants in the ice harbor')
      }
    }
    assert.deepEqual(errors, [])
    if (width === 1280) {
      for (const [hotkey, move] of [
        ['y', 'skill'],
        ['u', 'lift'],
        ['i', 'slam'],
        ['o', 'ult'],
      ]) {
        await page.reload()
        await zone('start')
        await page.evaluate(() => {
          testArena.h.store.owned = [4]
        })
        await page.keyboard.press('Digit5')
        await page.keyboard.press('Enter')
        await zone('fight')
        await page.keyboard.press('Enter')
        await zone('attack')
        assert.equal(await page.evaluate(() => testArena.h.store.battle.fighters[0].id), 4)
        await page.keyboard.press(hotkey)
        await page.waitForFunction((k) => testArena.h.store.battle.fighters[0].move?.kind === k, move)
        console.log(hotkey, move)
      }
      assert.deepEqual(errors, [])
    }
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
