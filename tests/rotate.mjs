import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'

const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const portrait = { width: 390, height: 844 },
    landscape = { width: 844, height: 390 }
  const page = await browser.newPage({ viewport: portrait, hasTouch: true, isMobile: true })
  page.setDefaultTimeout(5500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  async function point(key, shift = 0) {
    await page.waitForFunction(
      (k) => window.testArena?.app.zones.some((z) => z.key === k) && testArena.h.sync(),
      key,
    )
    return page.evaluate(
      ([key, shift]) => {
        const { app, h } = testArena
        const z = app.zones.find((z) => z.key === key)
        const u = (z.x + shift) / h.w,
          v = z.y / h.h
        return h.turned ? [(1 - v) * innerWidth, u * innerHeight] : [u * innerWidth, v * innerHeight]
      },
      [key, shift],
    )
  }
  const tap = async (key) => page.touchscreen.tap(...(await point(key)))
  await tap('start')
  await tap('fight')
  await point('joy')
  await page.evaluate(() => {
    window.originalBattle = testArena.h.store.battle
  })
  const check = async (wide, rotated) => {
    await page.waitForFunction(
      ([wide, rotated]) => {
        const { app, h } = testArena
        const joystick = app.zones.find((z) => z.key === 'joy')
        const attack = app.zones.find((z) => z.key === 'attack')
        return (
          !!attack &&
          !!joystick &&
          h.w > h.h === wide &&
          h.turned === rotated &&
          attack.x < h.box.right &&
          attack.x > h.w / 2 &&
          joystick.x < h.w / 2 &&
          Math.abs(joystick.y - h.box.bottom) < 210
        )
      },
      [wide, rotated],
    )
    assert.ok(await page.evaluate(() => testArena.h.store.battle === window.originalBattle))
  }
  await check(false, false)
  await page.screenshot({ path: 'reports/rotate-portrait.png' })
  await tap('turn')
  await check(true, true)
  await page.screenshot({ path: 'reports/rotate-locked.png' })
  const cdp = await page.context().newCDPSession(page)
  const drag = async (type, offset = 0) => {
    const [x, y] = await point('joy', offset)
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ id: 1, x, y }],
    })
  }
  const x0 = await page.evaluate(() => originalBattle.fighters[0].x)
  await drag('touchStart')
  await drag('touchMove', 55)
  await page.waitForFunction((x) => originalBattle.fighters[0].x > x + 10, x0)
  await drag('touchEnd')
  await tap('skill')
  await page.waitForFunction(() => originalBattle.fighters[0].mp < originalBattle.fighters[0].maxmp)
  await tap('pause')
  await point('resume')
  const tick = await page.evaluate(() => originalBattle.tick)
  await tap('turn')
  await page.waitForFunction(() => !testArena.h.turned)
  assert.equal(await page.evaluate(() => originalBattle.tick), tick)
  await tap('resume')
  await check(false, false)
  await page.setViewportSize(landscape)
  await check(true, false)
  await page.screenshot({ path: 'reports/rotate-landscape.png' })
  await tap('help')
  await tap('resume')
  await page.setViewportSize(portrait)
  await check(false, false)
  assert.ok(await page.evaluate((t) => originalBattle.tick > t, tick))
  assert.deepEqual(errors, [])
  console.log(
    'Mobile portrait, locked portrait with sideways controls, landscape and return kept the same fight',
  )
} finally {
  await browser.close()
  server.close()
}
