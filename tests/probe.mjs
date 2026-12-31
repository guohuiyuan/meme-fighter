import fs from 'node:fs'
import { zipSync } from 'fflate'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
const app = `const ready=globalThis.dy?.deferFeedReady();
new Phaser.Game({type:Phaser.CANVAS,width:360,height:640,audio:{noAudio:true},scene:{create(){
const hero=this.add.rectangle(68,400,76,120,0x00ffff);
this.add.rectangle(290,400,76,120,0xff5577);
this.input.on('pointerdown',()=>hero.x=209);
ready?.()
}}})`
const bin = fs.readFileSync('node_modules/phaser/dist/phaser.min.js')
for (const platform of ['bili', 'dy']) {
  const root = '.probe/' + platform
  fs.mkdirSync(root, { recursive: true })
  const files = {
    'phaser.min.js': bin,
    'app.js': Buffer.from(app),
    'index.html': Buffer.from(
      '<!doctype html><meta name="openplay-orientation" content="portrait">' +
        (platform === 'dy' ? '<script src="./douyin-interact-bridge-sdk.js"></script>' : '') +
        '<script src="./phaser.min.js"></script><script src="./app.js"></script>',
    ),
  }
  if (platform === 'dy')
    files['douyin-interact-bridge-sdk.js'] = fs.readFileSync(
      process.argv[2] + '/douyin-interact-bridge-sdk.js',
    )
  for (const [file, data] of Object.entries(files)) fs.writeFileSync(root + '/' + file, data)
  if (platform === 'dy') continue
  fs.writeFileSync('.probe/toy.zip', zipSync(files))
  const server = createServer((req, res) => res.end(files[req.url.split('/').pop() || 'index.html'])).listen(
    0,
    '127.0.0.1',
  )
  const browser = await chromium.launch({ channel: 'msedge' })
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.goto('http://127.0.0.1:' + server.address().port + '/toy/meme-fighter/')
  await page.waitForSelector('canvas')
  await page.mouse.click(80, 400)
  await page.waitForFunction(
    () => document.querySelector('canvas').getContext('2d').getImageData(209, 400, 1, 1).data[1] === 255,
  )
  console.log('Phaser rendered and moved on tap')
  await browser.close()
  server.close()
}
