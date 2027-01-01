import assert from 'node:assert/strict'
import { rank } from '../src/models.js'
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { match, step, roster } from '../src/combat.js'
import { engineWorld } from '../src/duel.js'
const tiers = ['B', 'A', 'S', 'SS']
// Observe real skill activations and newly spawned fighters, including reused slots.
// Changing availability is confined to the paired, no-summon control.
function watchClaude(world, side, disabled) {
  const owner = world.fighters[side]
  assert.equal(owner.def.id, 1)
  assert.ok(owner.ai && !owner.human)
  const action = owner.actions.lift
  assert.equal(action.effect, 'copy')
  const stats = { disabled, casts: 0, copies: 0, peak: 0, first: null }
  if (disabled) action.available = () => false
  const start = action.onStart
  action.onStart = function (...args) {
    stats.casts++
    return start.apply(this, args)
  }
  const summon = world.summon
  world.summon = function (f) {
    const before = new Set(f.copies)
    summon(f)
    const live = (f.copies || []).filter((c) => !c.ko)
    if (!live.some((c) => !before.has(c))) return
    assert.equal(f, owner)
    assert.ok(live.length <= 2 && live.every((c) => c.ai && c.copyOf === side))
    stats.copies++
    stats.peak = Math.max(stats.peak, live.length)
    stats.first ??= world.time
  }
  return stats
}
if (!isMainThread) {
  const results = []
  for (const [a, b, seed, level, other, disabled] of workerData) {
    const g = match(a, b, false, seed, false, false, level)
    const [f, c] = engineWorld(g).fighters
    if (other) {
      f.human = false
      f.ai = new c.ai.constructor(f, other)
      assert.ok(!f.human && !c.human && f.ai.level === other && c.ai.level === level)
    }
    const stats = disabled === undefined ? null : watchClaude(engineWorld(g), a === 1 ? 0 : 1, disabled)
    while (!g.end && g.tick < 36000)
      step(
        g,
        1 / 60,
        other
          ? {}
          : {
              attack: true,
              x: Math.sign(c.x - f.x),
              skill: g.tick % 90 === 0 && f.mp >= 80,
              ult: g.tick % 123 === 0 && f.mp >= 400,
            },
      )
    assert.ok(g.end, 'No knockout after 10 minutes for ' + [a, b, seed, level, other])
    results.push([a, b, g.winner, g.tick / 60, level, other, stats])
  }
  parentPort.postMessage(results)
} else {
  const jobs = []
  const mode = process.argv[2] || 'rank'
  const claudeCases = [
    [4, false],
    [4, true],
  ]
  if (process.argv.includes('--all-levels')) claudeCases.push([1, false], [2, false], [3, false])
  const repeats = Number(process.argv[3] || 4)
  const offset = Number(process.argv[4] ?? 0)
  assert.ok(['rank', 'cpu', 'claude'].includes(mode) && Number.isInteger(repeats) && repeats > 0)
  assert.ok(Number.isSafeInteger(offset) && offset >= 0)
  const count = roster.length
  for (let i = offset; i < offset + repeats; i++) {
    for (let a = 0; a < count; a++) {
      if (mode === 'cpu') {
        const b = (a + 1 + ((7 * i) % (count - 1))) % count
        for (const level of [1, 2, 3, 4])
          for (const other of [0, 2]) jobs.push([a, b, i * count + a + 1, level, other])
      } else
        for (let b = a + 1; b < count; b++) {
          const seed = 23197 + i * 1001 + a * 21 + b
          if (mode === 'claude') {
            if (a !== 1 && b !== 1) continue
            for (const [level, disabled] of claudeCases) {
              jobs.push([a, b, seed, level, level, disabled], [b, a, seed, level, level, disabled])
            }
            continue
          }
          jobs.push([a, b, seed, 4, 4], [b, a, seed, 4, 4])
        }
    }
  }
  const n = Math.min(14, availableParallelism())
  const rows = (
    await Promise.all(
      Array.from(
        { length: n },
        (_, j) =>
          new Promise((res, rej) => {
            new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === j) })
              .once('message', res)
              .once('error', rej)
          }),
      ),
    )
  ).flat()
  function report(name, items, wins) {
    const pct = (100 * items.filter(wins).length) / items.length
    console.log(
      name,
      items.length,
      pct.toFixed(1) + '%',
      (items.reduce((s, v) => s + v[3], 0) / items.length).toFixed(2) + 's',
      Math.min(...items.map((v) => v[3])).toFixed(2),
    )
    return pct
  }
  if (mode === 'claude') {
    const nGames = (count - 1) * 2 * repeats
    const wins = (r) => r[2] >= 0 && r[r[2]] === 1
    for (const [level, disabled] of claudeCases) {
      const games = rows.filter((r) => r[4] === level && r[6].disabled === disabled)
      assert.equal(games.length, nGames)
      const stats = games.map((r) => r[6])
      const spawned = stats.filter((s) => s.copies > 0)
      const times = spawned.map((s) => s.first / 60).sort((a, b) => a - b)
      const rate = +((100 * games.filter(wins).length) / nGames).toFixed(1)
      const left = games.filter((r) => r[0] === 1)
      console.log(
        JSON.stringify({
          level,
          disabled,
          nGames,
          rate,
          wins: games.filter(wins).length,
          castGames: stats.filter((s) => s.casts).length,
          casts: stats.reduce((sum, s) => sum + s.casts, 0),
          spawnedGames: spawned.length,
          copies: stats.reduce((sum, s) => sum + s.copies, 0),
          twoAliveGames: stats.filter((s) => s.peak === 2).length,
          firstMedianSec: times[Math.floor(times.length / 2)]?.toFixed(2),
          leftWins: left.filter(wins).length,
          rightWins: games.filter((r) => r[1] === 1 && wins(r)).length,
        }),
      )
      assert.ok(stats.every((s) => s.casts >= s.copies))
      if (disabled) assert.ok(stats.every((s) => !s.copies && !s.casts))
    }
  } else if (mode === 'cpu') {
    for (const other of [0, 2])
      for (const l of [1, 2, 3, 4])
        report(
          'CPU ' + l + ' vs ' + (other ? 'normal' : 'held'),
          rows.filter((r) => r[4] === l && r[5] === other),
          (r) => r[2] === 1,
        )
  } else {
    const scores = roster.map((_, i) =>
      report(
        i + ' ' + roster[i].name,
        rows.filter((r) => r[0] === i || r[1] === i),
        (r) => r[2] >= 0 && r[r[2]] === i,
      ),
    )
    // Summarize by stable unlock grade for diagnostics only.
    const tier = (id) => tiers.indexOf(rank(id))
    tiers.forEach((label, t) => {
      const group = scores.filter((_, i) => tier(i) === t)
      const mean = group.reduce((sum, v) => sum + v, 0) / group.length
      console.log(label, 'vs field', mean.toFixed(1) + '%')
    })
    for (let i = 0; i < tiers.length; i++)
      for (let j = i + 1; j < tiers.length; j++) {
        const label = tiers[j] + ' vs ' + tiers[i]
        report(
          label,
          rows.filter(([a, b]) => Math.min(tier(a), tier(b)) === i && Math.max(tier(a), tier(b)) === j),
          (r) => r[2] >= 0 && tier(r[r[2]]) === j,
        )
      }
    assert.equal(rows.length, count * (count - 1) * repeats)
    assert.ok(scores.every(Number.isFinite))
    tiers.forEach((label, t) => {
      const group = scores.filter((_, i) => tier(i) === t)
      const min = Math.min(...group),
        max = Math.max(...group)
      console.log(label, 'range', min.toFixed(1), max.toFixed(1))
    })
  }
}
