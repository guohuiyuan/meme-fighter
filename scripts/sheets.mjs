// Portrait and HUD crops from the original expression panels. No generated art here.
import sharp from 'sharp'
import { codes } from '../src/catalog.js'
const faces = []
async function cut(src, left, top, width, height, out) {
  const file = sharp(src)
  const k = (await file.metadata()).width / out
  const size = { left, top, width, height }
  for (const key in size) size[key] = Math.round(size[key] * k)
  // Only the exterior connected to the white sheet is transparent.
  const { data, info } = await file
    .extract(size)
    .resize({ height: 860 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const todo = []
  function add(i) {
    if (!data[4 * i + 3] || Math.min(...data.subarray(4 * i, 4 * i + 3)) < 244) return
    data[i * 4 + 3] = 0
    todo.push(i)
  }
  for (let i = 0; i < w; i++) {
    add(i)
    add(w * (h - 1) + i)
  }
  for (let i = 0; i < h; i++) {
    add(i * w)
    add(i * w + w - 1)
  }
  while (todo.length) {
    const i = todo.pop()
    add(i + 1)
    add(i - 1)
    add(i + w)
    add(i - w)
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } })
}

const side = 118
const settings = [
  [14, 73, 55],
  [13, 71, 57],
  [14, 84, 57],
  [14, 81, 55],
  [14, 81, 56],
  [14, 83, 54],
  [14, 69, 51],
  [14, 81, 58],
  [14, 81, 60],
  [14, 79, 57],
  [14, 81, 55],
  [13, 65, 59],
  [15, 79, 65],
  [15, 79, 62],
  [13, 70, 57],
  [13, 70, 57],
  [13, 70, 56],
  [13, 68, 63],
  [13, 68, 57],
  [15, 74, 58],
]
for (const [id, code] of codes.entries()) {
  const source = '.cache/chans/' + code + '-02.png'
  const [top, height, head] = settings[Number(code) - 1]
  const unit = code === '20' ? 320 : 640
  const k = (await sharp(source).metadata()).width / unit
  const origin = code === '20' ? 12 : top
  const first = id < 5
  for (const [row, col] of [6, 2, 5].entries()) {
    const X = 40 + (col % (unit / 80)) * 79.7
    const Y = origin + (code === '20' && col > 3 ? 84 : 0)
    const input = await sharp(source)
      .extract({
        left: Math.round((X - head / 2) * k),
        top: Math.round(Y * k),
        width: Math.round(head * k),
        height: Math.round(head * k),
      })
      .resize(side)
      .ensureAlpha()
      .composite([
        {
          input: Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" width="118" height="118"><circle cx="59" cy="59" r="59" fill="white"/></svg>',
          ),
          blend: 'dest-in',
        },
      ])
      .png()
      .toBuffer()
    const slot = 3 * id + row
    faces.push({ input, left: (slot % 8) * side, top: Math.floor(slot / 8) * side })
  }
  if (!first || process.argv.includes('--all')) {
    const img = await cut(source, 5.6, origin, 68.7, height, unit)
    await img
      .resize({ width: 320 })
      .png({ palette: true, colours: 216, dither: 0.16 })
      .toFile('assets/' + id + '.png')
  }
}
await sharp({ create: { width: side * 8, height: side * 8, channels: 4, background: '#00000000' } })
  .composite(faces)
  .png({ palette: true, colours: 256, dither: 0.24 })
  .toFile('battle/heads.png')
