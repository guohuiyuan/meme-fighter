import { rank } from '../src/models.js'
const tier = (id) => ['B', 'A', 'S', 'SS'].indexOf(rank(id))
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { match, step, roster } from '../src/combat.js'
import { engineWorld } from '../src/duel.js'
if (!isMainThread) {
  const results = []
  for (const [a, b, seed, level, other] of workerData) {
    const g = match(a, b, false, seed, false, false, level)
    const [f, c] = engineWorld(g).fighters
    if (other) {
      f.human = false
      f.ai = new c.ai.constructor(f, other)
    }
    while (!g.end)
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
    results.push([a, b, g.winner, g.tick / 60, level, other])
  }
  parentPort.postMessage(results)
} else {
  const jobs = []
  const mode = process.argv[2] || 'rank'
  const repeats = Number(process.argv[3] || 4)
  for (let i = 0; i < repeats; i++) {
    for (let a = 0; a < 20; a++) {
      if (mode === 'cpu') {
        const b = (a + 1 + ((7 * i) % 19)) % 20
        for (const level of [1, 2, 3, 4])
          for (const other of [0, 2]) jobs.push([a, b, i * 20 + a + 1, level, other])
      } else
        for (let b = a + 1; b < 20; b++) {
          const seed = 23197 + i * 1001 + a * 21 + b
          jobs.push([a, b, seed, 2, 2], [b, a, seed, 2, 2])
        }
    }
  }
  const n = Math.min(10, availableParallelism())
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
  if (mode === 'cpu') {
    for (const other of [0, 2])
      for (const l of [1, 2, 3, 4])
        report(
          'CPU ' + l + ' vs ' + (other ? 'normal' : 'held'),
          rows.filter((r) => r[4] === l && r[5] === other),
          (r) => r[2] === 1,
        )
  } else {
    for (let i = 0; i < 20; i++)
      report(
        i + ' ' + roster[i].name,
        rows.filter((r) => r[0] === i || r[1] === i),
        (r) => r[2] >= 0 && r[r[2]] === i,
      )
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++)
        report(
          j + ' vs ' + i,
          rows.filter(([a, b]) => Math.min(tier(a), tier(b)) === i && Math.max(tier(a), tier(b)) === j),
          (r) => r[2] >= 0 && tier(r[r[2]]) === j,
        )
  }
}
