import assert from 'node:assert/strict'
import test from 'node:test'
import { adaptiveQuality, pixelRatio } from '../src/quality.js'

const crowd = { fighters: Array(44).fill({ hp: 100 }) }
const duel = { fighters: Array(2) }

function setup(mobile = true) {
  const changes = []
  const h = {
    mobile,
    quality: 0,
    resizeSurface() {
      changes.push(h.quality)
    },
  }
  const tune = adaptiveQuality(h)
  function play(game, fps, seconds) {
    for (let i = 0; i < fps * seconds; i++) tune(game, 1 / fps)
  }
  return { h, tune, play, changes }
}

test('mobile starts crowded battles lighter and restores full resolution outside battle', () => {
  const { tune, play, changes } = setup()
  tune(crowd, 0)
  play(crowd, 30, 1)
  play(crowd, 60, 3)
  assert.deepEqual(changes, [1, 2])
  play(crowd, 60, 4)
  assert.deepEqual(changes, [1, 2, 1])
  tune(null, 0)
  tune(null, 1)
  assert.deepEqual(changes, [1, 2, 1, 0])
})

test('ignore scene stalls, jitter and desktop, reduce on sustained pressure and restore in steps', () => {
  const { tune, play, changes } = setup()
  play(duel, 60, 1)
  tune(duel, 1)
  tune(duel, 0.08)
  play(duel, 60, 1)
  play(duel, 52, 2)
  assert.deepEqual(changes, [])
  play(duel, 24, 2)
  play(duel, 60, 12)
  assert.deepEqual(changes, [1, 2, 1, 0])
  const desktop = setup(false)
  desktop.play(crowd, 20, 2)
  assert.deepEqual(desktop.changes, [])
})

test('resolution budget never upscales low-DPR screens or depends on orientation', () => {
  for (const tier of [0, 1, 2]) {
    const ratio = pixelRatio(390, 844, 3, 2600000, tier)
    assert.equal(ratio, [2, 1.6, 1.2][tier])
    assert.equal(pixelRatio(844, 390, 3, 2600000, tier), ratio)
    assert.equal(pixelRatio(390, 844, 1, 2400000, tier), 1)
    assert.ok(pixelRatio(1600, 1000, 3, 2400000, tier) ** 2 * 1600000 <= 2400001)
  }
})

test('do not raise resolution during the first full wave, then recover when stable', () => {
  const { play, changes } = setup()
  play(crowd, 60, 9)
  assert.deepEqual(changes, [1])
  play(crowd, 60, 2)
  assert.deepEqual(changes, [1, 0])
})
