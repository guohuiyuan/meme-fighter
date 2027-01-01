// Drive the same controls and renderer with a fixed clock. Capture local sound triggers alongside frames.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { serve } from '../scripts/serve.mjs'
import { mixer } from '../src/audio.js'
const dir = '.probe/frames'
fs.mkdirSync(dir, { recursive: true })
fs.mkdirSync('reports', { recursive: true })
execFileSync(process.execPath, ['scripts/build.mjs', '--test'])
const server = serve('.probe/test/bilibili', 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const errors = []
const rate = 24000,
  fps = 30
const effects = {}
for (const name of fs.readdirSync('sounds')) {
  const raw = execFileSync(
    'ffmpeg',
    ['-loglevel', 'error', '-i', 'sounds/' + name, '-f', 'f32le', '-ac', '1', '-ar', String(rate), 'pipe:1'],
    { maxBuffer: 8 * 1024 * 1024 },
  )
  effects[name.split('.')[0]] = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4)
}
const mix = new Float32Array(rate * 42)
for (let i = 0; i < mix.length; i++) mix[i] = effects.midnight[i] * 0.28
let frame = 0
const mixFrame = mixer((id, gain) => {
  const clip = effects[id]
  for (let j = 0; j < clip.length; j++) mix[Math.round((rate * frame) / fps) + j] += clip[j] * gain
})
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 540 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await page.waitForFunction(() => window.testArena?.app.zones.length > 4)
  for (const id of [0, 4, 7, 17, 2]) {
    await page.evaluate((id) => {
      const { app, h } = testArena
      window.fixedUpdate ??= app.update.bind(app)
      const update = window.fixedUpdate
      app.update = () => {}
      h.store.mute = true
      h.store.battle = null
      h.store.first = id
      h.store.second = { 0: 1, 4: 2, 7: 6, 17: 16, 2: 4 }[id]
      h.store.owned = [id, h.store.second]
      const random = Math.random
      Math.random = () => 138.5 / 2147483646
      app.key(id === 2 ? 'Enter' : 'KeyZ', true)
      if (id === 2) {
        app.key('Enter', false)
        app.key('Enter', true)
      }
      Math.random = random
      const g = h.store.battle,
        f = g.fighters[0]
      let captured = []
      const arr = g.sounds
      arr.push = function (...args) {
        captured.push(...args)
        return Array.prototype.push.apply(this, args)
      }
      const btn = (key, val) => app.key(key, val)
      let hold = 0
      window.tick = (n, render) => {
        captured = []
        const v = g.fighters[1],
          dx = v.x - f.x,
          d = Math.abs(dx)
        const grip = f.action === 'grabbing'
        if (grip) hold++
        const forward = d > 64 || f.dir !== Math.sign(dx) || v.action === 'dizzy' || (grip && hold > 6)
        btn('KeyD', forward && dx > 0)
        btn('KeyA', forward && dx < 0)
        btn('ArrowLeft', n < 26)
        btn('KeyJ', grip ? hold > 6 : n >= 18 && d < 112 && n < 102)
        btn('KeyU', id === 2 ? [2, 29, 55, 82].includes(n) : id === 4 ? n === 22 || n === 76 : n === 108)
        btn('KeyI', id === 4 ? n === 118 : id === 0 ? n === 144 : false)
        btn('KeyO', id === 4 && n === 159)

        btn('KeyH', id === 2 ? n === 140 : id !== 4 && n === 177)
        update(1 / 30)
        if (!render) return g.wave
        const { ctx, canvas } = h
        ctx.save()
        ctx.setTransform(canvas.width / h.w, 0, 0, canvas.height / h.h, 0, 0)
        app.draw()
        ctx.restore()
        return {
          jpg: canvas.toDataURL('image/jpeg', 0.935).split(',')[1],
          sfx: [...new Set(captured)],
          wave: g.wave,
          kills: f.kills,
          action: f.move?.name,
          damage: f.damage,
        }
      }
    }, id)
    await page.waitForFunction(() => testArena.h.sync())
    for (let i = 0; i < 210; i++) {
      const { jpg, sfx, action, damage } = await page.evaluate((i) => window.tick(i, true), i)
      fs.writeFileSync(dir + '/' + String(frame).padStart(4, '0') + '.jpg', Buffer.from(jpg, 'base64'))
      if (sfx.length) console.log(id, i, action, damage, sfx.join(','))
      mixFrame(sfx, frame / fps)
      frame++
    }
  }
} finally {
  await browser.close()
  server.close()
}
if (errors.length) throw Error(errors[0])
fs.writeFileSync(dir + '/mix.raw', Buffer.from(mix.buffer))
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-framerate',
  '30',
  '-i',
  dir + '/%04d.jpg',
  '-f',
  'f32le',
  '-ac',
  '1',
  '-ar',
  String(rate),
  '-i',
  dir + '/mix.raw',
  '-t',
  String(frame / fps),
  '-af',
  'alimiter=limit=0.94:level=false:latency=true',
  '-c:v',
  'libx264',
  '-crf',
  '17',
  '-pix_fmt',
  'yuv420p',
  '-c:a',
  'aac',
  '-movflags',
  '+faststart',
  'reports/arena-x.mp4',
])
