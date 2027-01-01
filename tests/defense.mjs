import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
const dir = 'reports/defense'
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const record = process.argv.includes('--record')
  let frame = 0
  async function start(first, second, key = 'KeyZ', difficulty = 2) {
    await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
    await page.waitForFunction(() => window.testArena?.app.zones.length > 4 && testArena.h.sync())
    await page.evaluate(
      ([first, second, key, difficulty]) => {
        const { app, h } = testArena
        window.tick = app.update
        app.update = () => {}
        Object.assign(h.store, { first, second, difficulty, owned: [first, second], mute: true })
        app.key(key, true)
        app.key(key, false)
        if (key === 'Enter') {
          app.key(key, true)
          app.key(key, false)
        }
      },
      [first, second, key, difficulty],
    )
    await page.waitForFunction(() => testArena.h.sync())
  }
  async function step(keys) {
    const result = await page.evaluate(
      ([keys, record]) => {
        const { app, h } = testArena
        for (const k of [
          'KeyD',
          'ArrowLeft',
          'KeyJ',
          'KeyZ',
          'KeyC',
          'KeyB',
          'KeyU',
          'KeyK',
          'KeyY',
          'KeyO',
          'KeyI',
          'Comma',
        ])
          app.key(k, keys.includes(k))
        window.tick(1 / 60)
        const {
          ctx,
          canvas,
          store: { battle: g },
        } = h
        let img
        if (record) {
          ctx.save()
          ctx.setTransform(canvas.width / h.w, 0, 0, canvas.height / h.h, 0, 0)
          app.draw()
          ctx.restore()
          img = canvas.toDataURL('image/jpeg', 0.95).split(',')[1]
        }
        const [a, b] = g.fighters
        return {
          img,
          counter: a.counter,
          zone: g.fields[0]?.kind,
          a: a.action,
          b: b.action,
          x: b.x - a.x,
          hits: b.followHits,
          punches: a.grabHits,
          height: a.y,
          protection: Math.round(b.immune * 60),
          mp: a.mp,
          shot: g.shots[0]?.y,
          reflected: g.shots.some((p) => p.owner === 0 && p.reflected),
          perfect: g.shots.some((p) => p.perfect),
          ready: a.finisher?.key,
          finisher: g.fx.find((e) => e.finisher)?.finisher,
          damage: b.max - b.hp,
          self: a.max - a.hp,
        }
      },
      [keys, record],
    )
    if (record)
      fs.writeFileSync(
        dir + '/' + String(frame++).padStart(4, '0') + '.jpg',
        Buffer.from(result.img, 'base64'),
      )
    delete result.img
    return result
  }
  async function closeIn() {
    await start(0, 1)
    for (let i = 0; i < 42; i++) await step(['KeyD', 'ArrowLeft'])
  }
  async function breakGuard() {
    await closeIn()
    for (let i = 0; i < 110; i++) if ((await step(['KeyJ', 'KeyC'])).b === 'breakGuard') return
    assert.fail('Guard failed to break')
  }
  let r
  await start(8, 4)
  for (let i = 0; i < 55; i++) {
    r = await step(['KeyD'])
    if (r.x < 245) break
  }
  for (let i = 0; i < 85; i++) {
    r = await step(i === 0 ? ['KeyI', 'KeyC'] : ['KeyC'])
    if (i === 25) {
      assert.equal(r.zone, 'moon')
      await page.screenshot({ path: 'reports/field.png' })
    }
    if (r.b === 'breakGuard') break
  }
  assert.equal(r.b, 'breakGuard')
  await start(19, 4)
  await step(['KeyY'])
  for (let i = 0; i < 96; i++) {
    r = await step(i < 77 ? ['ArrowLeft'] : ['ArrowLeft', 'KeyZ'])
    if (r.b === 'breakGuard') break
  }
  assert.ok(r.b === 'breakGuard' && !r.counter && !r.self)
  console.log('Lingering field and single-use counter broke guard')
  await breakGuard()
  for (let i = 1; i <= 90; i++) assert.equal((await step([])).b, 'breakGuard')
  assert.equal((await step([])).b, 'stand')
  await breakGuard()
  for (let i = 0; i < 74; i++) r = await step([])
  assert.equal(r.b, 'breakGuard')
  const beforeGrab = r.damage
  for (let i = 0; i < 16 && r.b !== 'grabbed'; i++) r = await step(['KeyD'])
  assert.equal(r.b, 'grabbed')
  assert.equal(r.damage, beforeGrab)
  console.log('91 frames to wake; delayed direct grab passed')
  await start(2, 1)
  for (let i = 0; i < 48; i++) {
    r = await step(i === 0 || i >= 39 ? ['KeyY'] : [])
    assert.equal(r.a, i < 47 ? 'skill' : 'stand')
  }
  for (let i = 0; i < 8; i++) r = await step(['KeyY'])
  assert.equal(r.a, 'stand')
  assert.ok(r.mp >= 550 && r.mp < 600)
  await step([])
  assert.equal((await step(['KeyY'])).a, 'skill')
  console.log('Qwen recovery, ignored repeat and fresh cast passed')
  await closeIn()
  const phases = []
  for (let i = 0; i < 145; i++) {
    r = await step(['KeyJ', 'KeyC'])
    if (phases.at(-1) !== r.b) phases.push(r.b)
    if (r.hits === 1) break
  }
  console.log(phases, r)
  assert.deepEqual(phases, ['guard', 'guardHit', 'breakGuard', 'breakJab'])
  for (let i = 0; i < 32 && r.a !== 'grabbing'; i++) r = await step(['KeyD', 'KeyC'])
  assert.equal(r.a, 'grabbing')
  for (let i = 0; i < 7; i++) await step([])
  for (let n = 1; n <= 2; n++) {
    await step(['KeyJ'])
    for (let i = 0; i < 15; i++) r = await step([])
    assert.equal(r.punches, n)
    assert.equal(r.b, 'grabbed')
  }
  console.log('two held hits', r)
  r = await step(['KeyU'])
  assert.equal(r.a, 'lift')
  for (let i = 0; i < 15; i++) r = await step([])
  console.log('lift', r)
  assert.equal(r.b, 'fall')
  for (let i = 0; i < 120 && r.b !== 'rise'; i++) r = await step([])
  assert.equal(r.b, 'rise')
  assert.equal(r.protection, 59)
  console.log('Human wake-up protection', r.protection)
  for (let i = 0; i < 12 && r.b !== 'stand'; i++) r = await step([])
  assert.equal(r.b, 'stand')
  assert.ok(r.protection > 0)
  r = await step(['KeyB'])
  assert.equal(r.b, 'skill')
  assert.equal(r.protection, 0)
  await closeIn()
  r = await step(['KeyU'])
  for (let i = 0; i < 170 && r.b !== 'lying'; i++) r = await step([])
  assert.equal(r.b, 'lying')
  r = await step(['ArrowLeft', 'KeyC'])
  assert.equal(r.b, 'rollGround')
  for (let i = 0; i < 30 && r.b !== 'stand'; i++) r = await step([])
  assert.equal(r.protection, 119)
  r = await step(['KeyB'])
  assert.equal(r.b, 'skill')
  assert.equal(r.protection, 0)
  console.log('Natural and rolling wake-up lose protection on the first cast frame')
  await start(6, 4)
  await step(['KeyK', 'KeyD'])
  for (let i = 0; i < 10; i++) await step(['KeyD'])
  r = await step(['KeyY'])
  assert.ok(r.height > 100 && r.a === 'skill')
  for (let i = 0; i < 7; i++) r = await step([])
  const y = r.shot
  for (let i = 0; i < 5; i++) r = await step([])
  assert.ok(r.shot < y)
  for (let i = 0; i < 35; i++) r = await step([])
  console.log('air ice', r)
  assert.ok(r.damage > 0 && r.height === 0)
  await start(4, 6)
  for (let i = 0; i < 28; i++) r = await step(i === 0 ? ['KeyB'] : i >= 21 ? ['KeyU'] : [])
  console.log('reflect', r)
  assert.ok(r.reflected)
  assert.ok(r.perfect)
  for (let i = 0; i < 42; i++) r = await step([])
  console.log('return hit', r)
  assert.ok(r.damage === 150 && r.self === 0)
  await start(4, 6)
  for (let i = 0; i < 11; i++) r = await step(i === 0 ? ['Comma'] : i === 4 ? ['KeyU'] : [])
  assert.ok(r.reflected && r.perfect)
  await page.screenshot({ path: dir + '/crescent-reflected.png' })
  for (let i = 0; i < 34; i++) r = await step([])
  assert.ok(r.damage > 0 && r.self === 0)
  console.log('reflected crescent landed', r.damage)
  await start(11, 6)
  for (let i = 0; i < 70; i++) {
    r = await step(['KeyD'])
    if (r.x <= 180 * 1.62) break
  }
  for (let i = 0; i < 30; i++) r = await step(i === 0 ? ['KeyB'] : i === 8 ? ['KeyU'] : [])
  assert.equal(r.finisher, '镜返')
  assert.equal(r.self, 0)
  assert.equal(r.damage, 288)
  console.log('Gemini reflected ice and countered', r.damage)
  await page.screenshot({ path: dir + '/gemini-claws.png' })
  await start(11, 4)
  for (let i = 0; i < 26; i++) r = await step(i === 0 ? ['KeyO', 'KeyC'] : ['KeyC'])
  assert.ok(r.x < 0 && r.damage === 172 && r.b === 'fall')
  console.log('Gemini crossed behind the guard', r.damage)
  await page.screenshot({ path: dir + '/gemini-swap.png' })
  for (const [id, key, title] of [
    [0, 'KeyO', '怒潮'],
    [11, 'KeyI', '追星'],
    [6, 'KeyO', '震心'],
  ]) {
    await start(id, 1)
    for (let i = 0; i < 42; i++) await step(['KeyD', 'ArrowLeft'])
    if (id !== 6) {
      await step(['KeyY'])
      for (let i = 0; i < 56; i++) r = await step([])
      assert.equal(r.ready, id === 0 ? 'ult' : 'slam')
      await page.screenshot({ path: dir + '/ready-' + id + '.png' })
    }
    await step(id === 6 ? ['KeyK', key] : [key])
    for (let i = 0; i < 90; i++) {
      r = await step([])
      if (r.finisher) break
    }
    assert.equal(r.finisher, title)
    console.log(title, r.damage)
    for (let i = 0; i < 5; i++) await step([])
    await page.screenshot({ path: dir + '/burst-' + id + '.png' })
  }
  for (const id of [11, 18]) {
    await start(id, 4, 'Enter', 4)
    let rolled = false
    for (let i = 0; i < 35; i++) {
      r = await step(i === 0 ? ['KeyO'] : [])
      if (r.b === 'rollGround') rolled = true
    }
    assert.ok(rolled && r.damage === 0)
    console.log('Expert evaded full sequence', id)
  }
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await start(6, 4, 'Enter')
    await page.waitForFunction(() => testArena.app.zones.some((z) => z.key === 'jump'))
    const buttons = await page.evaluate(() => {
      const { app, h } = testArena
      return ['jump', 'skill'].map((key, id) => {
        const zone = app.zones.find((z) => z.key === key)
        return { x: (zone.x * innerWidth) / h.w, y: (zone.y * innerHeight) / h.h, id }
      })
    })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: buttons })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(65)
    const result = await page.evaluate(() => {
      for (let n = 0; n < 12; n++) window.tick(1 / 60)
      const g = testArena.h.store.battle
      return [g.fighters[0].action, g.fighters[0].y, g.shots.length]
    })
    await cdp.detach()
    console.log('Touch jump + shot', width, result)
    assert.ok(result[0] === 'skill' && result[1] > 0 && result[2] === 1)
  }
  assert.deepEqual(errors, [])
  if (record)
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      '30',
      '-i',
      dir + '/%04d.jpg',
      '-frames:v',
      String(frame),
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '17',
      '-movflags',
      '+faststart',
      dir + '/defense.mp4',
    ])
} finally {
  await browser.close()
  server.close()
}
