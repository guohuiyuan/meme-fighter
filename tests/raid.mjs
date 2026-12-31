import { pilot } from './pilot.js'
import { match, step } from '../src/combat.js'
for (let id = 0; id < 5; id++) {
  let times = [],
    wins = 0,
    round = 0,
    kills = 0,
    hp = 0
  for (let i = 0; i < 24; i++) {
    const g = match(id, (id + 1 + (i % 4)) % 5, false, i + 51, true)
    const player = g.fighters[0]
    while (!g.end) {
      step(g, 1 / 60, pilot(g))
    }
    times.push(80 - g.time)
    round += g.wave
    kills += player.kills
    hp += player.hp
    if (g.winner === 0) wins++
  }
  console.log({
    id,
    wins,
    round: round / 24,
    kills: kills / 24,
    health: hp / 24,
    min: Math.min(...times),
    mean: times.reduce((s, t) => s + t, 0) / 24,
  })
}
