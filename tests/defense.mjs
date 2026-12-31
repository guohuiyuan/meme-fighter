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
  const record = process.argv.includes('--record')
  let frame = 0
  async function start(first, second) {
    await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
    await page.waitForFunction(() => window.testArena?.app.zones.length > 4 && testArena.h.sync())
    await page.evaluate(
      ([first, second]) => {
        const { app, h } = testArena
        window.tick = app.update
        app.update = () => {}
        Object.assign(h.store, { first, second, mute: true })
        app.key('KeyZ', true)
        app.key('KeyZ', false)
      },
      [first, second],
    )
    await page.waitForFunction(() => testArena.h.sync())
  }
  async function step(keys) {
    const result = await page.evaluate(
      ([keys, record]) => {
        const { app, h } = testArena
        for (const k of ['KeyD', 'ArrowLeft', 'KeyJ', 'KeyC', 'KeyB', 'KeyR']) app.key(k, keys.includes(k))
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
          a: a.action,
          b: b.action,
          x: b.x - a.x,
          hits: b.followHits,
          reflected: g.shots.some((p) => p.owner === 0 && p.reflected),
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
  await start(0, 1)
  for (let i = 0; i < 42; i++) await step(['KeyD', 'ArrowLeft'])
  let r
  const phases = []
  for (let i = 0; i < 145; i++) {
    r = await step(['KeyJ', 'KeyC'])
    if (phases.at(-1) !== r.b) phases.push(r.b)
    if (r.hits === 2) break
  }
  console.log(phases, r)
  assert.deepEqual(phases, ['guard', 'guardHit', 'breakGuard', 'breakJab', 'breakGrab'])
  for (let i = 0; i < 32 && r.a !== 'grabbing'; i++) r = await step(['KeyD', 'KeyC'])
  assert.equal(r.a, 'grabbing')
  for (let i = 0; i < 12; i++) await step([])
  r = await step(['KeyD', 'KeyJ'])
  console.log('throw', r)
  assert.equal(r.a, 'throw')
  for (let i = 0; i < 33; i++) await step([])
  await start(4, 6)
  for (let i = 0; i < 28; i++) r = await step(i === 0 ? ['KeyB'] : i >= 21 ? ['KeyR'] : [])
  console.log('reflect', r)
  assert.ok(r.reflected)
  for (let i = 0; i < 42; i++) r = await step([])
  console.log('return hit', r)
  assert.ok(r.damage > 0 && r.self === 0)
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
