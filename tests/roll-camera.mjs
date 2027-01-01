// Exercise actual inputs, not injected fighter positions. Capture equal camera centres at two distances.
import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
const dir = 'reports/roll'
fs.mkdirSync(dir, { recursive: true })
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await page.waitForFunction(() => window.testArena?.app.zones.length > 4 && testArena.h.sync())
  await page.evaluate(() => {
    const { app, h } = testArena
    const update = app.update
    app.update = () => {}
    h.store.mute = true
    h.store.owned = [h.store.second]
    app.key('KeyZ', true)
    app.key('KeyZ', false)
    window.capture = (n, keys) => {
      for (const k of ['KeyL', 'KeyC', 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowRight', 'ArrowLeft', 'KeyJ'])
        app.key(k, keys.includes(k))
      for (let i = 0; i < n; i++) update(1 / 60)
      const { ctx, canvas } = h
      ctx.save()
      ctx.setTransform(canvas.width / h.w, 0, 0, canvas.height / h.h, 0, 0)
      app.draw()
      ctx.restore()
      const g = h.store.battle
      return {
        img: canvas.toDataURL('image/png').split(',')[1],
        f: g.fighters.map((v) => [v.action, v.x, v.z, v.phaseTime]),
        cam: g.cam,
      }
    }
  })
  const record = process.argv.includes('--record')
  let frame = 0,
    rolls = 0,
    portrait = false
  async function advance(ticks, keys = [], name = '') {
    let result
    for (let n = ticks; n > 0;) {
      const step = record ? Math.min(n, 2) : n
      result = await page.evaluate(([step, keys]) => window.capture(step, keys), [step, keys])
      if (record && result.img && !portrait)
        fs.writeFileSync(
          dir + '/' + String(frame++).padStart(4, '0') + '.png',
          Buffer.from(result.img, 'base64'),
        )
      n -= step
    }
    if (name) {
      fs.writeFileSync(dir + '/' + name + '.png', Buffer.from(result.img, 'base64'))
      console.log(name, result.f)
    }
    return result
  }
  await advance(36, ['KeyD', 'ArrowLeft'])
  const near = await advance(36, [], 'near')
  const away = ['KeyA', 'ArrowRight']
  await advance(2, away)
  await advance(2)
  await advance(2, away)
  await advance(10, ['KeyL', 'KeyA', 'KeyC', 'ArrowRight'], 'roll')
  await advance(11, away)
  await advance(4, [...away, 'KeyL', 'KeyC'])
  await advance(23, away)
  const far = await advance(44, [], 'far')
  assert.ok(Math.abs(near.cam - far.cam) < 26)
  assert.ok(far.f[1][1] - far.f[0][1] > 800)
  // Gateposts are fixed landmarks. The far view must pull them inwards on both sides.
  const crop = async (buf) =>
    sharp(Buffer.from(buf, 'base64'))
      .extract({ left: 0, top: 348, width: 1280, height: 270 })
      .removeAlpha()
      .raw()
      .toBuffer()
  const a = await crop(near.img),
    b = await crop(far.img)
  const delta = a.reduce((d, v, i) => d + (Math.abs(v - b[i]) > 16 ? 1 : 0), 0) / a.length
  assert.ok(delta > 0.1, 'Floor did not zoom: ' + delta)
  await advance(2, ['KeyD'])
  await advance(2)
  await advance(2, ['KeyD'])
  for (let i = 0; i < 10; i++) {
    const right = i % 4 < 2
    const keys = ['KeyL', right ? 'KeyD' : 'KeyA', i % 2 ? 'KeyS' : 'KeyW']
    const shot = await advance(10, keys, i === 1 ? 'diagonal' : '')
    if (shot.f[0][0] === 'rollGround') rolls++
    await advance(14, keys.slice(1))
  }
  assert.equal(rolls, 10)
  await advance(28, [], 'released')
  portrait = true
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => testArena.h.w < testArena.h.h)
  await advance(90, ['KeyA', 'ArrowRight'])
  await advance(48, [], 'vertical')
  if (record)
    execFileSync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-framerate',
      '30',
      '-i',
      dir + '/%04d.png',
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
      dir + '/roll.mp4',
    ])
  // A real multi-touch session must use the stick and guard to roll and steer.
  await page.reload()
  await page.waitForFunction(() => window.testArena?.app.zones.length > 4 && testArena.h.sync())
  const point = (key) =>
    page.evaluate((k) => {
      const { h, app } = testArena,
        z = app.zones.find((v) => v.key === k)
      return { x: (z.x / h.w) * innerWidth, y: (z.y / h.h) * innerHeight }
    }, key)
  await page.evaluate(() => {
    window.advanceTouch = testArena.app.update
    testArena.app.update = () => {}
    testArena.h.store.mute = true
  })
  const start = await point('start')
  await page.touchscreen.tap(start.x, start.y)
  await page.waitForFunction(() => testArena.app.zones.some((z) => z.key === 'fight'))
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => testArena.app.zones.some((z) => z.key === 'guard') && testArena.h.sync())
  const cdp = await page.context().newCDPSession(page)
  const joy = await point('joy'),
    guard = await point('guard')
  const send = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) })
  const advanceTouch = (n) =>
    page.evaluate((n) => {
      for (let i = 0; i < n; i++) window.advanceTouch(1 / 60)
      const v = testArena.h.store.battle.fighters[0]
      return [v.action, v.z, v.dir]
    }, n)
  const left = { x: joy.x - 30, y: joy.y - 30 },
    right = { x: joy.x + 30, y: joy.y + 30 }
  await send('touchStart', [left])
  await advanceTouch(2)
  await send('touchEnd', [])
  await advanceTouch(2)
  await send('touchStart', [left])
  assert.equal((await advanceTouch(2))[0], 'run')
  await send('touchStart', [left, guard])
  const [first, z, dir1] = await advanceTouch(12)
  assert.ok(first === 'rollGround' && dir1 === -1 && z < 0)
  await send('touchEnd', [])
  await send('touchStart', [right])
  await advanceTouch(8)
  await send('touchStart', [right, guard])
  const [follow, newZ, dir2] = await advanceTouch(8)
  assert.ok(follow === 'rollGround' && dir2 === 1 && newZ > z)
  await send('touchEnd', [])
  const [after] = await advanceTouch(22)
  assert.notEqual(after, 'rollGround')
  console.log('Touch double push and guard, depth steering, reversal and release passed')
  assert.deepEqual(errors, [])
  console.log('10 chained rolls, both players, rotation and floor zoom passed', delta)
} finally {
  await browser.close()
  server.close()
}
