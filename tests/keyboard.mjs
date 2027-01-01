import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import { defaults } from '../src/keymap.js'
import assert from 'node:assert/strict'

const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.setDefaultTimeout(9000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const press = (code) => page.keyboard.press(code)
  const wait = (key) =>
    page.waitForFunction(
      (key) => window.testArena?.app.zones.some((z) => z.key === key) && testArena.h.sync(),
      key,
    )
  const click = async (key) => {
    await wait(key)
    const [x, y] = await page.evaluate((key) => {
      const { app, h } = testArena
      const z = app.zones.find((v) => v.key === key)
      return [(z.x / h.w) * innerWidth, (z.y / h.h) * innerHeight]
    }, key)
    await page.mouse.click(x, y)
  }
  const bindings = () => page.evaluate(() => testArena.h.bindings)
  const frame = () =>
    page.evaluate(() => {
      window.advance(1 / 60)
      return testArena.h.store.battle.fighters.map((f) => f.action)
    })
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await wait('settings')
  assert.deepEqual(await bindings(), defaults)
  await click('settings')
  await wait('bind-7')
  await page.screenshot({ path: '.probe/keyboard-wide.png' })
  await click('bind-7')
  await press('p') // Reserved. This must not open the move list or end capture.
  await press('v')
  await click('bind-11')
  await press('g')
  await click('bind-26')
  await wait('start')
  await page.reload()
  await wait('start')
  const saved = await bindings()
  assert.equal(saved[0].roll, 'KeyV')
  assert.equal(saved[1].roll, 'KeyH')
  assert.equal(saved[0].ult, 'KeyG')
  await press('Tab')
  await wait('bind-7')
  await page.setViewportSize({ width: 540, height: 850 })
  await page.waitForFunction(() => testArena.h.w < testArena.h.h)
  await page.screenshot({ path: '.probe/keyboard-narrow.png' })
  await click('bind-25')
  await press('Escape')
  await wait('start')
  assert.deepEqual(await bindings(), saved)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.evaluate(() => {
    const { h, app } = testArena
    Object.assign(h.store, { mute: true, first: 4, second: 1, owned: [4, 1] })
    window.advance = app.update
    app.update = () => {}
  })
  await press('p')
  await wait('demo-ult')
  await press('g')
  await wait('demo-back')
  await press('Escape')
  await press('p')
  await wait('start')
  await press('z')
  await wait('pause')
  await press('v')
  await press('h')
  assert.deepEqual(await frame(), ['rollGround', 'rollGround'])
  await press('Escape')
  await wait('settings')
  const tick = await page.evaluate(() => testArena.h.store.battle.tick)
  await click('settings')
  await click('bind-25')
  await press('Tab')
  await press('Enter')
  await wait('resume')
  assert.deepEqual(await bindings(), defaults)
  await frame()
  assert.equal(await page.evaluate(() => testArena.h.store.battle.tick), tick)
  await click('home')
  await wait('start')
  for (const [key, action] of [
    ['h', 'rollGround'],
    ['y', 'skill'],
    ['u', 'lift'],
    ['i', 'slam'],
    ['o', 'ult'],
  ]) {
    await press('z')
    await wait('pause')
    await press(key)
    assert.equal((await frame())[0], action)
    await press('Escape')
    await click('home')
    await wait('start')
  }
  await press('Tab')
  await wait('bind-0')
  await press('Enter')
  await press('r')
  await press('Tab')
  await press('Enter')
  await wait('start')
  assert.equal((await bindings())[0].up, 'KeyR')
  await page.reload()
  await wait('start')
  assert.equal((await bindings())[0].up, 'KeyR')
  assert.deepEqual(errors, [])
  console.log('Keyboard settings, reload, pause, simultaneous rolls, move previews and H/Y/U/I/O passed')
} finally {
  await browser.close()
  server.close()
}
