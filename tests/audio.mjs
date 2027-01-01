import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { mixer } from '../src/audio.js'
import { match, step } from '../src/combat.js'

const rate = 48000
const samples = {}
function decode(file) {
  const data = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', file, '-f', 'f32le', '-ar', String(rate), '-ac', '1', 'pipe:1'],
    { maxBuffer: 16000000 },
  )
  return new Float32Array(data.buffer, data.byteOffset, data.length / 4)
}
function peak(x) {
  let m = 0
  for (const n of x) m = Math.max(m, Math.abs(n))
  return m
}
for (const f of fs.readdirSync('sounds').filter((s) => s.endsWith('.mp3'))) {
  const data = decode('sounds/' + f)
  assert.ok(peak(data) < (f === 'midnight.mp3' ? 1 : 0.8) && peak(data) > 0.1, f)
  samples[f.slice(0, -4)] = data
}
function render(label, seconds, events, music) {
  const pcm = new Float32Array(rate * seconds)
  if (music) for (let i = 0; i < pcm.length; i++) pcm[i] = samples.midnight[i] * 0.28
  const active = new Map(),
    used = new Set()
  let frame
  const mix = mixer((id, gain) => {
    const clip = samples[id],
      at = (frame * rate) / 60
    assert.ok(clip && gain > 0 && gain <= 1, id)
    assert.ok((active.get(id) || 0) <= at, 'cut ' + id)
    active.set(id, at + clip.length)
    used.add(id)
    for (let i = 0; i < clip.length && at + i < pcm.length; i++) pcm[at + i] += clip[i] * gain
  })
  for (frame = 0; frame < seconds * 60; frame++) mix(events(frame), frame / 60)
  const p = peak(pcm)
  console.log(label, (20 * Math.log10(p)).toFixed(2), 'dBFS', Array.from(used).join(','))
  assert.ok(p > 0.1 && p < 0.95)
  return pcm
}
for (const seed of [1, 12, 91]) {
  const g = match(0, 1, false, seed, false, false, 4, {
    seconds: 30,
    teams: [
      [2, 2, 2],
      [2, 2, 2],
    ],
  })
  render(
    '14 fighters ' + seed,
    30,
    (frame) => {
      step(g, 1 / 60, {
        attack: true,
        x: Math.sign(g.fighters[1].x - g.fighters[0].x),
        skill: frame % 100 === 0,
      })
      return g.sounds.splice(0)
    },
    true,
  )
}
render(
  'overlap',
  6,
  (i) =>
    [
      ['hit', 'swish', 'block', 'ult'],
      ['impact', 'land', 'shatter'],
      ['reflect', 'skill', 'hit'],
    ][i % 3],
  true,
)
const example = {
  0: ['swish'],
  6: ['hit'],
  19: ['swish'],
  24: ['hit'],
  42: ['impact'],
  67: ['land'],
  112: ['swish'],
  118: ['block'],
  141: ['block'],
  166: ['shatter'],
  199: ['hit'],
  215: ['hit'],
  233: ['skill'],
  244: ['impact'],
  274: ['land'],
  312: ['reflect'],
}
const pcm = render('preview', 6, (i) => example[i] || [], false)
fs.mkdirSync('reports', { recursive: true })
const wav = 'reports/arena-hits.wav',
  mp3 = 'reports/arena-hits.mp3'
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-v',
    'error',
    '-ar',
    String(rate),
    '-ac',
    '1',
    '-f',
    'f32le',
    '-i',
    'pipe:0',
    '-c:a',
    'pcm_s24le',
    wav,
  ],
  { input: Buffer.from(pcm.buffer) },
)
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-q:a', '2', mp3])
const out = decode(mp3)
assert.equal(out.length, pcm.length)
assert.ok(peak(out) < 0.95)
