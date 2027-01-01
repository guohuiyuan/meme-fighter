// Run against the assembled Douyin module layout.
import { archive } from '../dist/douyin/archive.js'
import { redeem, locked } from '../dist/douyin/src/progress.js'
import assert from 'node:assert/strict'
const s = {}
let finish
const writes = []
const db = archive(s, {
  loadArchive: () => new Promise((r) => (finish = r)),
  saveArchive: async (v) => {
    writes.push(JSON.parse(v))
    return { ok: true }
  },
})
const opening = db.open()
s.points = 2
assert.equal(s.loadingProgress, true)
assert.equal(redeem(s, 1), false)
s.difficulty = 4
await db.save('difficulty')
assert.equal(writes.length, 0)
finish({
  ok: true,
  exist: true,
  archive: JSON.stringify({ v: 1, points: 23, difficulty: 1, mute: false, musicOff: true }),
})
await opening
assert.deepEqual(writes, [
  { v: 2, owned: [], claimed: [], points: 25, difficulty: 4, mute: false, musicOff: true },
])
s.points = 26
await db.save('points')
assert.ok(redeem(s, 0))
assert.ok(redeem(s, 1))
await db.save('owned')
assert.equal(writes.length, 1)
await new Promise((resolve) => setTimeout(resolve, 10100))
assert.deepEqual(
  writes.map((v) => v.points),
  [25, 2],
)
assert.deepEqual(writes[1].owned, [0, 1])
const reloaded = {}
const saved = archive(reloaded, {
  loadArchive: async () => ({ ok: true, exist: true, archive: JSON.stringify(writes[1]) }),
})
await saved.open()
assert.equal(locked(reloaded, 1), false)
assert.equal(reloaded.points, 2)
assert.deepEqual(reloaded.claimed, ['A'])
assert.equal(redeem(reloaded, 7), false)
saved.close()
db.close()
for (const bad of [
  { ok: false, code: 503 },
  { ok: true, exist: true, archive: '{' },
]) {
  const state = {}
  const invalid = archive(state, {
    loadArchive: async () => bad,
    saveArchive: async (v) => {
      writes.push(v)
    },
  })
  await invalid.open()
  await invalid.save('points')
  assert.equal(state.saveFailed, true)
  assert.equal(writes.length, 2)
  invalid.close()
}
console.log('Archive merge, rate limit, corrupt and unavailable saves passed')
