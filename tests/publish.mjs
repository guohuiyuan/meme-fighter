import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { unzipSync } from 'fflate'
import { serve } from '../scripts/serve.mjs'

const host = process.argv[2] ?? 'bilibili'
assert.ok(['bilibili', 'xiaohongshu'].includes(host))
const folder = 'dist/' + host
const zip = unzipSync(fs.readFileSync(folder + '.zip'))
for (const [name, data] of Object.entries(zip))
  assert.ok(fs.readFileSync(folder + '/' + name).equals(data), name)
const server = serve(folder, 0)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const errors = []
const origin = 'http://127.0.0.1:' + server.address().port
fs.mkdirSync('reports/publish', { recursive: true })
try {
  for (const [width, height] of [
    [320, 320],
    [390, 422],
    [390, 844],
    [844, 390],
    [1280, 720],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: width !== 1280 })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(origin + '/')) errors.push(r.url())
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await p.goto(origin + '/')
    await p.waitForFunction(
      () => document.fonts.check('900 40px Arena') && document.querySelector('canvas')?.width > 10,
    )
    await p.waitForTimeout(540)
    const shot = async (stage) =>
      p.screenshot({ path: 'reports/publish/' + host + '-' + width + 'x' + height + '-' + stage + '.png' })
    const start = await shot('menu')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(220)
    assert.ok(!(await shot('plan')).equals(start))
    await p.keyboard.press('Escape')
    await p.waitForTimeout(260)
    const menu = await shot('return')
    assert.ok(Math.abs(start.length - menu.length) / start.length < 0.15)
    await p.keyboard.press('Enter')
    await p.waitForTimeout(170)
    await p.keyboard.press('Enter')
    await p.waitForFunction(
      () => {
        const c = document.querySelector('canvas'),
          w = c.width,
          // MiniTool's top system area can take up 22% of a square preview.
          h = Math.floor(c.height * 0.36)
        const data = c.getContext('2d').getImageData(0, 0, w, h).data
        let left = 0,
          right = 0
        for (let i = 0; i < data.length; i += 4)
          if (data[i] === 119 && data[i + 1] === 238 && data[i + 2] === 138) {
            if ((i / 4) % w < w / 2) left++
            else right++
          }
        return left > w * 0.05 && right > w * 0.05
      },
      null,
      { timeout: 5000 },
    )
    await shot('battle')
    await p.close()
    console.log(host, width, height, 'OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
