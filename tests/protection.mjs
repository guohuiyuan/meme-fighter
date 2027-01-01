// One paired seed per matchup. Count newly committed moves separately from
// projectiles that were already in flight before their owner was knocked down.
import assert from 'node:assert/strict'
import { match, roster, step } from '../src/combat.js'
import { engineWorld } from '../src/duel.js'
const player = process.argv.includes('--player')
const stats = {
  games: 0,
  cpuWins: 0,
  rollExits: 0,
  moves: 0,
  protectedStarts: 0,
  gamesWithProtectedStart: 0,
  protectedHits: 0,
}
for (let a = 0; a < roster.length; a++) {
  for (let b = a + 1; b < roster.length; b++) {
    for (const [left, right] of [
      [a, b],
      [b, a],
    ]) {
      const g = match(left, right, false, 23197 + a * 21 + b, false, false, 4)
      const w = engineWorld(g)
      const [p, q] = w.fighters
      if (!player) {
        p.human = false
        p.ai = new q.ai.constructor(p, 4)
      }
      const before = stats.protectedStarts
      for (const f of [p, q]) {
        const start = f.setAction
        f.setAction = function (key, options) {
          start.call(this, key, options)
          if ((!player || this === p) && ['attack', 'airAtk', 'special', 'grab'].includes(this.tag)) {
            stats.moves++
            if (this.invul) stats.protectedStarts++
          }
        }
        const take = f.takeHit
        f.takeHit = function (hit, src, world) {
          const hp = this.hp
          const landed = take.call(this, hit, src, world)
          if (
            landed &&
            hp > this.hp &&
            src.invul &&
            !hit.ranged &&
            src.copyOf == null &&
            (!player || src === p)
          )
            stats.protectedHits++
          return landed
        }
      }
      while (!g.end && g.tick < 36000) {
        if (!player) {
          step(g, 1 / 60)
          continue
        }
        // Use only normal controls. Roll out of every knockdown and press
        // a special (or jab if out of mana) on the first actionable tick.
        const x = Math.sign(q.x - p.x) || 1
        const z = Math.abs(q.z - p.z) > 6 ? Math.sign(q.z - p.z) : 0
        if (p.rollExit) stats.rollExits++
        const input =
          p.tag === 'lying'
            ? { x, guard: true }
            : p.tag === 'roll'
              ? {}
              : {
                  x,
                  z,
                  attack: true,
                  skill: (p.rollExit || g.tick % 90 === 0) && p.mp >= p.actions.skill.mp,
                  ult: !p.rollExit && g.tick % 123 === 0 && p.mp >= p.actions.ult.mp,
                }
        step(g, 1 / 60, input)
      }
      if (g.winner === 1) stats.cpuWins++
      assert.ok(g.end)
      stats.games++
      if (stats.protectedStarts > before) stats.gamesWithProtectedStart++
    }
  }
}
console.log(stats)
if (player) assert.ok(stats.rollExits > 0)
assert.equal(stats.protectedStarts, 0)
assert.equal(stats.protectedHits, 0)
