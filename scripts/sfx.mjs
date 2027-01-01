// Legacy synthesis for comparison only. Never overwrite the mastered combat clips.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
fs.mkdirSync('.cache/legacy-sfx', { recursive: true })
let seed = 1
for (const [id, length, start, end, noise] of [
  ['pick', 0.105, 930, 425, 0.05],
  ['hit', 0.17, 253, 65, 0.42],
  ['land', 0.32, 127, 38, 0.67],
  ['block', 0.21, 680, 330, 0.47],
  ['swish', 0.165, 500, 65, 0.8],
  ['skill', 0.36, 100, 740, 0.32],
  ['ult', 0.68, 230, 25, 0.72],
  ['impact', 0.31, 260, 27, 0.46],
  ['ko', 0.54, 120, 32, 0.55],
  ['shatter', 0.45, 340, 51, 0.6],
  ['reflect', 0.28, 620, 1940, 0.13],
]) {
  const samples = Buffer.alloc(2 * Math.round(length * 44100))
  let phase = 0,
    lp = 0
  for (let i = 0; i < samples.length / 2; i++) {
    const u = (2 * i) / samples.length
    seed = (seed * 16807) % 2147483647
    lp += (seed / 1073741824 - 1 - lp) * (0.52 - 0.43 * u)
    phase += ((2 * Math.PI) / 44100) * (end + (start - end) * (1 - u) ** 3)
    const env = id === 'swish' ? Math.sin(Math.PI * u) ** 2 : Math.min(u * 100, 1) * (1 - u) ** 2
    if (id === 'shatter' || id === 'reflect') {
      const t = i / 44100,
        shatter = id === 'shatter'
      const metal = [890, 1325, 2140, 3180].reduce((sum, hz, n) => {
        const dt = Math.max(0, t - (shatter ? n * 0.024 : n * 0.003))
        return sum + Math.sin(2 * Math.PI * hz * dt) * Math.exp(-dt * (16 + n * 4))
      }, 0)
      const snap = lp * 3 * Math.exp(-t * 75)
      const signal = shatter
        ? snap + metal * 0.45 + Math.sin(phase) * Math.exp(-t * 14) + lp * 1.5 * Math.exp(-t * 9)
        : snap + metal * 0.26 + Math.sin(phase) * Math.exp(-t * 15)
      samples.writeInt16LE(Math.round(29700 * Math.tanh(signal) * Math.min(1, 10 * (1 - u))), 2 * i)
      continue
    }
    // Transient snap, rapidly descending drum body, then the reflected thump.
    if (['hit', 'impact', 'land', 'block'].includes(id)) {
      const t = i / 44100
      const hard = id === 'impact' || id === 'land'
      const ring = id === 'block'
      const base = hard ? 58 : 96
      const boom = Math.sin(Math.PI * 2 * (t * base + 3.5 * (1 - Math.exp(-t * 96))))
      const click = lp * 6 * Math.exp(-t * (hard ? 89 : 162))
      const echo = Math.max(0, t - 0.048)
      const tone = ring
        ? (Math.sin(t * 6150) + Math.sin(t * 9120) * 0.72) * 0.5
        : boom + 0.38 * Math.sin(t * 2 * Math.PI * (base * 2.5))
      const thud = hard ? (0.58 * Math.sin(echo * 548) + lp) * Math.exp(-echo * 23) : 0
      const sample = click + tone * Math.exp(-t * (hard ? 17 : 24)) + thud
      samples.writeInt16LE(Math.round(30600 * Math.tanh(sample * 1.65) * Math.min(1, 12 * (1 - u))), 2 * i)
      continue
    }
    samples.writeInt16LE(
      Math.round(29000 * env * Math.tanh((1 - noise) * Math.sin(phase) + noise * lp * 3)),
      2 * i,
    )
  }
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-ar',
      '44100',
      '-ac',
      '1',
      '-f',
      's16le',
      '-i',
      'pipe:0',
      '-b:a',
      '96k',
      '.cache/legacy-sfx/' + id + '.mp3',
    ],
    { input: samples },
  )
}
