// Production bundle and real packaged SDK. All requests, including Toy replies, stay in this test.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { unzipSync } from 'fflate'
const files = unzipSync(fs.readFileSync('dist/bilibili.zip'))
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = [],
    requests = []
  let follows = false
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.__TOY_META__ = { toy_id: 12345 }
  })
  const origin = 'https://www.bilibili.com'
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    const file = url.pathname.split('/').pop() || 'index.html'
    if (url.origin === origin && Object.hasOwn(files, file)) {
      const ext = file.split('.').pop()
      return route.fulfill({
        body: Buffer.from(files[file]),
        contentType: {
          html: 'text/html; charset=utf-8',
          js: 'application/javascript',
          ttf: 'font/ttf',
          mp3: 'audio/mpeg',
          png: 'image/png',
        }[ext],
      })
    }
    requests.push(url.pathname)
    if (url.pathname.endsWith('/sdk/author/relation'))
      return route.fulfill({
        headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
        json: { code: 0, data: { status: 'ok', data: { isFollowing: follows } } },
      })
    return route.abort()
  })
  await page.goto(origin + '/toy/meme-fighter/')
  await page.waitForSelector('canvas')
  await page.waitForTimeout(800)
  await page.keyboard.press('Digit4')
  await page.keyboard.press('f')
  await page.waitForFunction(() => !!window.toy?.getAuthorRelation, null, { timeout: 4000 })
  await page.waitForTimeout(400)
  assert.equal(requests.filter((p) => p.endsWith('/sdk/author/relation')).length, 1)
  follows = true
  await page.keyboard.press('f')
  await page.waitForTimeout(400)
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(650)
  await page.screenshot({ path: 'reports/toy-sdk.png' })
  assert.equal(requests.filter((p) => p.endsWith('/sdk/author/relation')).length, 2)
  assert.equal(
    requests.some((p) => p.endsWith('/sdk/video/actions')),
    false,
  )
  assert.deepEqual(errors, [])
  console.log('Bundled SDK loaded, follow checks only', requests)
} finally {
  await browser.close()
}
