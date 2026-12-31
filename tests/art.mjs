import fs from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { unzipSync } from 'fflate'
import { createHash } from 'node:crypto'
import { frames } from '../src/atlas.js'
import { codes } from '../src/catalog.js'
import { roster } from '../src/combat.js'
import { arts } from '../src/arts.js'
const source = JSON.parse(fs.readFileSync('art.json'))
const mapping = []
assert.equal(source.files.length, 46)
assert.equal(codes.length, 20)
assert.equal(arts.flat().length, 64)
assert.equal(new Set(codes).size, 20)
const toy = unzipSync(fs.readFileSync('dist/bilibili.zip'))
for (const [name, data] of Object.entries(toy))
  assert.deepEqual(Buffer.from(data), fs.readFileSync('dist/bilibili/' + name))
for (const prefix of ['', 'landscape-']) {
  const pack = JSON.parse(fs.readFileSync('reports/' + prefix + 'pack.json'))
  const bytes = fs.readFileSync('dist/' + (prefix ? 'landscape/' : '') + 'douyin.zip')
  assert.equal(createHash('sha256').update(bytes).digest('hex'), pack.sha256)
}
for (const [i, code] of codes.entries()) {
  const refs = source.files.filter((f) => f.path.startsWith('设定图/' + code + '_'))
  assert.ok(refs.length >= 2)
  const file = 'art/keys/' + code
  assert.ok(fs.statSync(file + '.txt').size > 100)
  const raw = fs.readFileSync(file + '.png')
  const image = 'battle/pose' + i + '.png'
  const { width, height } = await sharp(image).metadata()
  assert.ok(width <= 1024 && height <= 1024)
  assert.equal(frames[i].length, 20)
  for (const [x, y, w, h, anchor, scale] of frames[i]) {
    assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height && anchor > 0 && anchor < w && scale > 0)
    const stats = await sharp(
      await sharp(image).extract({ left: x, top: y, width: w, height: h }).png().toBuffer(),
    ).stats()
    assert.ok(stats.channels[3].max > 200 && stats.channels[3].min === 0)
  }
  mapping.push({
    code,
    name: roster[i].name,
    refs: refs.map((x) => x.path),
    prompt: file + '.txt',
    generated: file + '.png',
    sha256: createHash('sha256').update(raw).digest('hex'),
    portrait: 'assets/' + i + '.png',
    battle: image,
  })
}
fs.writeFileSync('art/map.json', JSON.stringify(mapping, null, 2) + '\n')
console.log(
  'Checked all 400 cel bounds and alpha channels, 20 source mappings, ' +
    Object.keys(toy).length +
    ' Toy files and both Douyin archive hashes.',
)
