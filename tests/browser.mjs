import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { unzipSync } from 'fflate'
import { serve } from '../scripts/serve.mjs'
const testRoot = '.probe/test/bilibili'
execFileSync(process.execPath, ['scripts/build.mjs', '--test'])
const server = serve(testRoot, 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const errors = []
const dir = 'reports/browser'
fs.mkdirSync(dir, { recursive: true })
const errorsOn = (p) => {
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url())
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:'))
      errors.push('external request ' + r.url())
  })
}
const url = 'http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/'
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  })
  errorsOn(page)
  page.setDefaultTimeout(6500)
  await page.addInitScript(() => {
    window.impacts = []
    const Original = window.Audio
    window.Audio = function (url) {
      const element = new Original(url)
      element.addEventListener('playing', () => {
        if (/\/(hit|jab|impact|block|shatter)\./.test(element.src)) {
          window.impacts.push({ volume: element.volume, duration: element.duration })
        }
      })
      return element
    }
  })
  await page.goto(url)
  await page.waitForFunction(() => window.testArena?.app.zones.length > 4)
  const wait = (key) =>
    page.waitForFunction((k) => testArena.app.zones.some((z) => z.key === k), key, { timeout: 3500 })
  async function xy(key) {
    await wait(key)
    return page.evaluate((key) => {
      const { app, h } = testArena,
        z = app.zones.find((o) => o.key === key)
      return { x: (z.x / h.w) * innerWidth, y: (z.y / h.h) * innerHeight }
    }, key)
  }
  async function tap(key) {
    const { x, y } = await xy(key)
    await page.touchscreen.tap(x, y)
    await page.waitForTimeout(110)
  }
  await tap('help')
  await page.screenshot({ path: dir + '/guide.png' })
  await tap('resume')
  await tap('sound')
  assert.ok(await page.evaluate(() => testArena.h.store.mute))
  await tap('sound')
  // Spend a fixture balance via the same confirmation as a returning player.
  await page.evaluate(() => {
    testArena.h.store.points = 72
  })
  for (const id of [0, 1, 4, 2]) {
    await tap('id' + id)
    await tap(id === 0 || id === 2 ? 'claim' : 'redeem')
    assert.equal(await page.evaluate(() => testArena.h.store.first), id)
  }
  // Seed before World creation. Once constructed, each world has its own random stream.
  await page.evaluate(() => {
    window.beforeFightRandom = Math.random
    Math.random = () => 10.5 / 2147483646
  })
  await tap('start')
  await tap('fight')
  await wait('joy')
  await page.evaluate(() => {
    Math.random = window.beforeFightRandom
  })
  assert.equal(await page.evaluate(() => testArena.h.store.battle.engine), 'arena-x')
  const cdp = await page.context().newCDPSession(page)
  const joy = await xy('joy'),
    attack = await xy('attack')
  async function touch(type, pts) {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((pt, id) => ({ ...pt, id })) })
  }
  await touch('touchStart', [joy])
  await touch('touchMove', [{ x: joy.x + 36, y: joy.y }])
  await page.waitForFunction(() => {
    const [hero, rival] = testArena.h.store.battle.fighters
    return hero.x > 290 && Math.abs(rival.x - hero.x) < 115
  })
  await touch('touchStart', [{ x: joy.x + 36, y: joy.y }, attack])
  await touch('touchMove', [{ x: joy.x + 36, y: joy.y }, attack])
  await page
    .waitForFunction(() => testArena.h.store.battle.fighters[0].damage > 0, null, { timeout: 5500 })
    .catch(async (e) => {
      console.log(
        await page.evaluate(() =>
          testArena.h.store.battle.fighters.map((f) => [f.x, f.action, f.damage, f.hp, f.dir]),
        ),
        errors,
      )
      await page.screenshot({ path: dir + '/failure.png' })
      throw e
    })
  await touch('touchEnd', [])
  const first = () => page.evaluate(() => testArena.h.store.battle.fighters[0])
  await page.waitForFunction(() =>
    window.impacts.some((v) => v.volume > 0 && v.volume <= 0.8 && v.duration > 0),
  )
  const f = await first()
  assert.ok(f.x > 250 && f.damage > 0, JSON.stringify(f))
  const skill = await xy('skill')
  // The opponent can interrupt the jab. A held touch during hitstun does
  // not count as a new skill press when the player recovers.
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].action === 'stand')
  await touch('touchStart', [skill])
  await page
    .waitForFunction(() => testArena.h.store.battle.fighters[0].mp < 600, null, { timeout: 3000 })
    .catch(async (e) => {
      console.log(await first(), errors.slice(0, 2))
      await page.screenshot({ path: dir + '/failure.png' })
      throw e
    })
  await touch('touchEnd', [])
  assert.ok((await first()).mp < 600)
  await tap('pause')
  const time = () => page.evaluate(() => testArena.h.store.battle.elapsed)
  const paused = await time()
  await page.waitForTimeout(240)
  assert.equal(await time(), paused)
  await tap('resume')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(370)
  await page.waitForFunction(() => testArena.h.w > testArena.h.h)
  await page.screenshot({ path: dir + '/landscape.png' })
  await page.evaluate(() => {
    const { app, h } = testArena
    app.key('KeyJ', true)
    app.key('KeyD', true)
    for (let i = 0; i < 550 && h.store.battle.fighters[0].energy < 100; i++) app.update(0.05)
    app.cancel()
  })
  assert.equal((await first()).energy, 100)
  // Mana can fill during hitstun or recovery. Wait for a legal input window.
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].action === 'stand')
  await page.keyboard.down('h')
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].move?.kind === 'ult')
  await page.keyboard.up('h')
  assert.ok((await first()).energy < 100)
  await page.evaluate(() => {
    for (let i = 0; i < 12000 && !testArena.h.store.battle.end; i++) testArena.app.update(0.05)
  })
  await wait('home')
  await tap('resume')
  await wait('attack')
  assert.equal(await page.evaluate(() => testArena.h.store.battle.time), null)
  await tap('pause')
  await tap('home')
  await tap('auto')
  await page.waitForFunction(() => testArena.h.sync())
  assert.equal(await page.evaluate(() => testArena.h.store.battle.fighters.length), 4)
  await page.evaluate(() => {
    for (let i = 0; i < 12000 && !testArena.h.store.battle.end; i++) testArena.app.update(0.05)
  })
  await wait('home')
  await tap('home')
  await wait('start')
  await tap('id4')
  await page.screenshot({ path: dir + '/grok-menu.png' })
  await page.keyboard.press('z')
  await wait('pause')
  assert.ok(await page.evaluate(() => testArena.h.store.battle.local))
  await page.evaluate(() => {
    const { app, h } = testArena
    for (let i = 0; i < 2000; i++) app.update(0.05)
    if (h.store.battle.elapsed < 95 || h.store.battle.end || h.store.battle.time !== null)
      throw new Error('Local battle must stay playable past 90 seconds')
  })
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => testArena.h.store.battle.fighters[1].x > 708)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('F2')
  await page.keyboard.press('F3')
  const frame = () => page.evaluate(() => testArena.h.store.battle.tick)
  const frozen = await frame()
  await page.waitForTimeout(80)
  assert.equal(await frame(), frozen)
  await page.keyboard.press('j')
  for (let i = 1; i <= 7; i++) {
    await page.keyboard.press('F4')
    await page.waitForFunction((k) => testArena.h.store.battle.tick === k, frozen + i, { timeout: 2000 })
  }
  // Seven completed ticks, next frame shown one-based. Fighter.update counts the entry tick.
  const stepped = await first()
  assert.equal(stepped.move.frame, 8)
  assert.equal(stepped.action, 'attack1')
  assert.ok(stepped.boxes.attack)
  await page.screenshot({ path: dir + '/boxes.png' })
  await page.keyboard.press('F2')
  await page.keyboard.press('p')
  await wait('resume')
  await page.keyboard.press('p')
  await wait('pause')
  await tap('pause')
  await tap('home')
  await tap('start')
  await tap('fight')
  await wait('attack')
  await page.screenshot({ path: dir + '/grok.png' })
  await tap('help')
  await page.screenshot({ path: dir + '/guide-wide.png' })
  await tap('resume')
  await wait('attack')
  assert.ok(
    await page.evaluate(() =>
      ['skill', 'ult', 'lift', 'slam'].every((key) => testArena.app.zones.some((z) => z.key === key)),
    ),
  )
  const guard = await xy('guard'),
    up = await xy('joy'),
    atk = await xy('attack')
  const pushed = { x: up.x, y: up.y - 45 }
  await touch('touchStart', [guard])
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].guard)
  await touch('touchStart', [guard, up])
  await touch('touchMove', [guard, pushed])
  await touch('touchStart', [guard, pushed, atk])
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].move?.kind === 'lift', null, {
    timeout: 2200,
  })
  await touch('touchEnd', [])
  await tap('pause')
  await tap('home')
  await tap('id0')
  await tap('start')
  await tap('fight')
  const pad = await xy('joy')
  await touch('touchStart', [pad])
  await touch('touchMove', [{ x: pad.x, y: pad.y - 42 }])
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].z < -40)
  await touch('touchEnd', [])
  await page.keyboard.down('a')
  await page.waitForTimeout(40)
  await page.keyboard.up('a')
  await page.waitForTimeout(40)
  await page.keyboard.down('a')
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].action === 'run')
  await tap('guard')
  assert.ok((await first()).immune > 0)
  await page.keyboard.up('a')
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].action !== 'rollGround')
  const jump = await xy('jump')
  await touch('touchStart', [jump])
  await page.waitForFunction(() => testArena.h.store.battle.fighters[0].y > 0)
  await touch('touchEnd', [])
  assert.ok((await first()).y > 0)
  await page.close()
  const prod = unzipSync(fs.readFileSync('dist/bilibili.zip'))
  for (const [file, buf] of Object.entries(prod)) fs.writeFileSync(testRoot + '/' + file, buf)
  for (const [width, height] of [
    [390, 844],
    [360, 640],
    [844, 390],
    [1280, 720],
    [768, 1024],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: width !== 1280, hasTouch: true })
    errorsOn(p)
    await p.goto(url)
    await p.waitForFunction(
      () => document.fonts.check('900 40px Arena') && document.querySelector('canvas')?.width > 10,
    )
    await p.waitForTimeout(640)
    assert.equal(await p.evaluate(() => typeof window.testArena), 'undefined')
    await p.screenshot({ path: dir + '/select-' + width + '.png' })
    await p.touchscreen.tap(width * (width > height ? 0.34 : 0.26), height * (width > height ? 0.865 : 0.875))
    await p.waitForTimeout(350)
    await p.screenshot({ path: dir + '/plan-' + width + '.png' })
    await p.keyboard.press('Enter')
    await p.waitForTimeout(500)
    await p.screenshot({ path: dir + '/fight-' + width + '.png' })
    // Both health bars have a green foreground. Look for a horizontal run on each side.
    const meters = await p.evaluate(() => {
      const c = document.querySelector('canvas'),
        w = c.width,
        h = Math.floor(c.height * 0.22)
      const data = c.getContext('2d').getImageData(0, 0, w, h).data
      let best = [0, 0]
      for (let y = 0; y < h; y++) {
        let run = 0
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4,
            side = Number(x >= w / 2)
          run =
            Math.abs(data[i] - 119) < 10 &&
            Math.abs(data[i + 1] - 238) < 10 &&
            Math.abs(data[i + 2] - 138) < 10
              ? run + 1
              : 0
          best[side] = Math.max(best[side], run)
        }
      }
      return best.map((v) => v / w)
    })
    assert.ok(
      meters.every((v) => v > 0.04),
      'Missing HP bars at ' + width + ' ' + meters,
    )
    console.log('ZIP /toy/meme-fighter/', width, height, 'passed')
    await p.close()
  }
  assert.deepEqual(errors, [])
  console.log(
    'Multi-touch, skill, pause, rotation, ultimate, replay, 4-AI, depth, dodge, jump, frame advance and 1v1 passed.',
  )
} finally {
  await browser.close()
  server.close()
}
