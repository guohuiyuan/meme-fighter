import { chromium } from 'playwright-core'
import { serve } from '../scripts/serve.mjs'
const server = serve('dist/bilibili', 0)
const browser = await chromium.launch({ channel: 'msedge' })
for (const [width, height] of [
  [1280, 720],
  [390, 844],
  [844, 390],
  [360, 640],
]) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: width !== 1280,
    hasTouch: true,
  })
  page.on('pageerror', (e) => console.error(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await page.waitForTimeout(650)
  await page.screenshot({ path: '.probe/m' + width + '.png' })
  await page.keyboard.press('Enter')
  await page.waitForTimeout(260)
  await page.screenshot({ path: '.probe/plan' + width + '.png' })
  await page.keyboard.press('e')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(550)
  await page.screenshot({ path: '.probe/f' + width + '.png' })
  await page.close()
}
await browser.close()
server.close()
