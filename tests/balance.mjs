import { engineWorld } from '../src/duel.js'
import { match, step } from '../src/combat.js'
for (const mode of ['auto', 'duel', 'held']) {
  let t = 0,
    min = Infinity,
    wins = Array(20).fill(0),
    playerWins = 0,
    short = 0
  for (let i = 0; i < 200; i++) {
    let g = match(i % 20, (i + 1 + ((Math.floor(i / 20) * 7) % 19)) % 20, mode === 'auto', i + 1)
    if (mode === 'duel') {
      const world = engineWorld(g)
      const f = world.fighters[0]
      f.human = false
      f.ai = new world.fighters[1].ai.constructor(f, 2)
    }
    while (!g.end && g.tick < 36000)
      step(
        g,
        1 / 60,
        mode === 'held'
          ? {
              attack: true,
              x: Math.sign(g.fighters[1].x - g.fighters[0].x),
              skill: g.tick % 90 === 0 && g.fighters[0].mp >= 80,
              ult: g.tick % 123 === 0 && g.fighters[0].mp >= 400,
            }
          : {},
      )
    if (!g.end) throw new Error('No knockout after 10 minutes, mode ' + mode + ', seed ' + (i + 1))
    t += g.elapsed
    min = Math.min(min, g.elapsed)
    if (g.elapsed < 30) short++
    if (g.winner === 0) playerWins++
    if (g.winner >= 0) wins[g.fighters[g.winner].id]++
  }
  console.log({ mode, mean: t / 200, min, wins, short, playerWins })
}
