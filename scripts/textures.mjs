// Import CC0 models as indexed game textures. Key only connected white
// backdrop, preserving light clothes, eyes and the interior of each figure.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
const works = JSON.parse(fs.readFileSync('art.json'))
fs.mkdirSync('.cache', { recursive: true })
for (const [i, w] of works.entries()) {
  if (w.license.type !== 'cc0' || w.attribution.name !== '@MX1951') throw Error('Check art license')
  const file = '.cache/' + w.id
  if (!fs.existsSync(file)) execFileSync('curl', ['-fsSL', w.image.originalUrl, '-o', file])
  if (createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== w.image.sha256)
    throw Error('Source mismatch')
  const {
    data,
    info: { width, height },
  } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const stack = []
  function push(n) {
    const k = n * 4
    if (data[k + 3] && Math.min(data[k], data[k + 1], data[k + 2]) > 236) {
      data[k + 3] = 0
      stack.push(n)
    }
  }
  for (let j = 0; j < width * height; j++)
    if (j < width || j >= width * (height - 1) || j % width === 0 || j % width === width - 1) push(j)
  while (stack.length) {
    let n = stack.pop()
    push(n + 1)
    push(n - 1)
    push(n + width)
    push(n - width)
  }
  const sprite = sharp(data, { raw: { width, height, channels: 4 } }).trim({
    threshold: 5,
    background: '#00000000',
  })
  const png = await sprite.png().toBuffer()
  const info = await sharp(png)
    .resize({ height: 960, width: 880, fit: 'inside' })
    .png({ palette: true, colours: 256, dither: 0.32 })
    .toFile('assets/' + i + '.png')
  console.log(w.name, info.width, info.height, info.size)
}
