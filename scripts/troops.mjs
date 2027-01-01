import sharp from 'sharp'
import assert from 'node:assert/strict'

// Bake four team palettes into one texture. Both hosts can draw it without
// WebGL, offscreen readbacks or per-frame colour filters.
const image = sharp('art/troops/atlas.png')
const { width, height, hasAlpha } = await image.metadata()
assert.ok(hasAlpha && width / 4 === height / 3)
const cell = 72,
  w = cell * 4,
  h = cell * 3
const raw = await image.resize(w, h).raw().toBuffer()
const palettes = [
  [20, 190, 98],
  [255, 54, 32],
  [255, 202, 12],
  [255, 248, 227],
]
const pixels = Buffer.alloc(raw.length * palettes.length)
for (let side = 0; side < palettes.length; side++) {
  for (let i = 0; i < raw.length; i += 4) {
    const y = Math.floor(i / 4 / w) / cell,
      x = ((i / 4) % cell) / cell
    const [r, g, b, a] = raw.subarray(i, i + 4)
    if (a < 20) continue
    const plume = y < 0.25 && r > g * 1.6 && r > b * 1.55
    const tack = y >= 1 && y < 2 && b > r * 1.18 && b > g * 1.06
    const hood = y >= 2 && g > b * 1.28 && g > r * 0.82 && !(y > 2.29 && y < 2.56 && x > 0.38 && x < 0.82)
    const offset =
      (Math.floor(i / (4 * w)) * 2 * w + ((i / 4) % w) + (side % 2) * w + Math.floor(side / 2) * 2 * w * h) *
      4
    if (plume || tack || hood) {
      const light = Math.min(1, Math.max(r, g, b) / 185)
      const rgb = palettes[side]
      for (let j = 0; j < 3; j++)
        pixels[offset + j] = Math.min(
          255,
          Math.round(rgb[j] * light + Math.max(0, Math.max(r, g, b) - 185) * 1.7),
        )
      pixels[offset + 3] = a
    } else raw.copy(pixels, offset, i, i + 4)
  }
}
await sharp(pixels, { raw: { width: w * 2, height: h * 2, channels: 4 } })
  .png({ palette: true, colours: 256, dither: 0.2, effort: 9 })
  .toFile('battle/troops.png')
