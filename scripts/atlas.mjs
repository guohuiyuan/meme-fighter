// Pack complete ImageGen cels. Never split or transform body parts.
// Segment the foreground first; transparent gutters need not be perfectly regular.
import fs from 'node:fs'
import sharp from 'sharp'
import { codes } from '../src/catalog.js'
const colors = { palette: true, colours: 256, dither: 0.14 }
const map = []
const dir = 'art/keys'
const partial = process.argv.includes('--partial')
function segment(data, w, h, threshold) {
  const pixels = w * h
  const label = new Int32Array(pixels),
    stack = new Int32Array(pixels)
  const parts = []
  let count = 0
  for (let i = 0; i < pixels; i++) {
    if (label[i] || data[i * 4 + 3] < threshold) continue
    let x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0,
      n = 1
    stack[0] = i
    label[i] = ++count
    for (let j = 0; j < n; j++) {
      const k = stack[j],
        x = k % w,
        y = (k / w) | 0
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      for (const p of [k - 1, k + 1, k - w, k + w]) {
        if (!label[p] && data[p * 4 + 3] >= threshold && Math.abs((p % w) - x) < 2) {
          label[p] = count
          stack[n++] = p
        }
      }
    }
    if (n > pixels / 270) parts.push({ x0, x1, y0, y1, n, key: count, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 })
  }
  return { parts, label }
}
function byGrid(parts) {
  const a = [...parts].sort((a, b) => a.cy - b.cy)
  return Array.from({ length: 4 }, (_, i) => a.slice(i * 5, i * 5 + 5).sort((x, y) => x.cx - y.cx)).flat()
}
async function extract(code) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(dir + '/' + code + '.png')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let result
  for (const level of [72, 145, 195, 228, 248, 40]) {
    const r = segment(data, w, h, level)
    if (!result || Math.abs(r.parts.length - 20) < Math.abs(result.parts.length - 20)) result = r
    if (r.parts.length === 20) break
  }
  let { parts, label } = result
  if (parts.length !== 20) {
    console.log(
      code,
      'check count',
      parts.length,
      parts
        .filter((b) => b.x1 - b.x0 > w * 0.235 || b.y1 - b.y0 > h * 0.28)
        .map((b) => [b.x0, b.y0, b.x1, b.y1]),
    )
  }
  // Assign whole silhouettes by column and row. Keep faint boundary pixels adjacent to each component.
  let cells = byGrid(parts)
  if (parts.length !== 20) {
    const assigned = Array(20)
    for (const part of parts) {
      const i = Math.floor((part.cx / w) * 5) + 5 * Math.floor((part.cy / h) * 4)
      if (!assigned[i] || part.n > assigned[i].n) assigned[i] = part
    }
    cells = assigned
  }
  let frames = []
  for (let i = 0; i < 20; i++) {
    const b = cells[i]
    if (!b || b.x1 - b.x0 > w * 0.28 || b.y1 - b.y0 > h * 0.31) {
      frames.push(null)
      continue
    }
    const x0 = Math.max(0, b.x0 - 2),
      x1 = Math.min(w - 1, b.x1 + 2),
      y0 = Math.max(0, b.y0 - 2),
      y1 = Math.min(h - 1, b.y1 + 2)
    const width = x1 - x0 + 1,
      height = y1 - y0 + 1
    const buf = Buffer.alloc(width * height * 4)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const p = x + y * w
        if (
          label[p] === b.key ||
          (!label[p] &&
            data[p * 4 + 3] &&
            [p - w, p + w, p - 1, p + 1, p - 2, p + 2, p - w * 2, p + w * 2].some((k) => label[k] === b.key))
        ) {
          buf.writeUInt32LE(data.readUInt32LE(4 * p), 4 * ((y - y0) * width + x - x0))
        }
      }
    frames.push({ buf, width, height })
  }
  return frames
}
// Offsets measured from the planted foot / hip, in fractions of the sprite's width.
const anchors = [
  0.52, 0.53, 0.54, 0.47, 0.5, 0.54, 0.52, 0.53, 0.52, 0.54, 0.51, 0.46, 0.51, 0.46, 0.48, 0.48, 0.51, 0.51,
  0.54, 0.46,
]
const lengths = [
  1, 0.95, 0.77, 0.94, 0.31, 0.79, 0.78, 0.84, 0.78, 0.8, 0.91, 0.91, 0.94, 0.83, 0.84, 0.66, 1.04, 0.84,
  0.83, 0.97,
]
function arrange(images, height, atlasW) {
  let x = 0,
    y = 0,
    line = 0
  const tiles = images
    .map(({ width: w, height: h }, i) => {
      const byHeight = (height * lengths[i]) / h
      const scale = i === 4 ? (height * 1.07) / w : Math.min(byHeight, (height * 1.3) / w)
      return { i, w: Math.round(w * scale), h: Math.round(h * scale) }
    })
    .sort((a, b) => b.h - a.h)
  let used = 0
  for (const t of tiles) {
    if (x + t.w + 2 > atlasW) {
      y += line
      line = x = 0
    }
    t.x = x + 1
    t.y = y + 1
    x += t.w + 2
    line = Math.max(line, t.h + 2)
    used = Math.max(x, used)
  }
  return { width: used, height: y + line, tiles: tiles.sort((a, b) => a.i - b.i) }
}
fs.mkdirSync('.probe/atlas', { recursive: true })
for (const [id, code] of codes.entries()) {
  const input = dir + '/' + code + '.png'
  if (!fs.existsSync(input)) {
    if (!partial) throw Error('missing ' + input)
    continue
  }
  const file = 'battle/pose' + id + '.png',
    cache = '.probe/atlas/' + code + '.json'
  if (
    partial &&
    fs.existsSync(file) &&
    fs.existsSync(cache) &&
    fs.statSync(file).mtimeMs > Math.max(fs.statSync(input).mtimeMs, fs.statSync('scripts/atlas.mjs').mtimeMs)
  ) {
    map[id] = JSON.parse(fs.readFileSync(cache))
    continue
  }
  const images = await extract(code)
  if (images.some((x) => !x)) {
    console.log(
      'missing',
      code,
      images.flatMap((v, i) => (v ? [] : [i])),
    )
    if (partial) continue
    throw Error(code)
  }
  let sheet
  for (let height = 171; height >= 92; height -= 2) {
    const options = Array.from({ length: 33 }, (_, j) => arrange(images, height, 512 + j * 16))
      .filter((v) => v.height <= 1024)
      .sort((a, b) => a.width * a.height - b.width * b.height)
    sheet = options[0]
    if (sheet && sheet.width * sheet.height <= 328000) break
  }
  const { width, height, tiles } = sheet
  const parts = []
  map[id] = []
  for (const t of tiles) {
    const { buf, width: w, height: h } = images[t.i]
    const input = await sharp(buf, { raw: { width: w, height: h, channels: 4 } })
      .resize(t.w, t.h, { fit: 'fill' })
      .png()
      .toBuffer()
    parts.push({ input, left: t.x, top: t.y })
    let scale = lengths[t.i]
    if (['12', '13', '14'].includes(code))
      scale = [
        1, 0.96, 0.85, 0.93, 0, 0.89, 0.89, 0.93, 0.89, 0.89, 0.96, 0.95, 0.97, 0.93, 0.91, 0.76, 1.03, 0.9,
        0.88, 0.99,
      ][t.i]
    if (code === '04') scale = t.i === 4 ? 0.92 : 0.99
    if (['07', '08', '10', '15', '16', '17', '18', '19', '20'].includes(code) && t.i === 2) scale = 0.91
    map[id].push([
      t.x,
      t.y,
      t.w,
      t.h,
      Math.round(t.w * (code === '04' ? 0.5 : anchors[t.i])),
      Math.round(t.i === 4 && code !== '04' ? (176 / t.w) * 1000 : ((165 * scale) / t.h) * 1000),
    ])
  }
  await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
    .composite(parts)
    .png(colors)
    .toFile(file)
  console.log(code, width, height)
  fs.writeFileSync(cache, JSON.stringify(map[id]))
}
fs.writeFileSync(
  'src/atlas.js',
  '// Generated by scripts/atlas.mjs. x, y, width, height, foot anchor, draw scale x1000.\nexport const frames = ' +
    JSON.stringify(map) +
    '\\n'.replaceAll('\\n', '\n'),
)
