import { pilot } from './pilot.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { match, roster, step } from '../src/combat.js'
function run(g, frames, keys) {
  for (let i = 0; i < frames; i++) step(g, 1 / 60, keys)
}
test('三波推进，队友免伤，选定对手担任首领，玩家倒地失败', () => {
  const g = match(0, 3, false, 97, true),
    [me, ally] = g.fighters
  ally.x = me.x + 85
  ally.z = 0
  run(g, 12, { attack: true })
  assert.equal(ally.hp, ally.max)
  while (!g.end && g.elapsed < 81) {
    step(g, 1 / 60, pilot(g))
  }
  assert.equal(g.wave, 3)
  assert.equal(g.fighters.at(-1).role, 'boss')
  assert.equal(g.fighters.at(-1).id, 3)
  assert.ok(g.cam > 1000)
  assert.equal(g.winner, 0)
  assert.ok(g.elapsed >= 30 && g.elapsed <= 80.1)
  const defeat = match(0, 1, false, 3, true)
  defeat.fighters[0].hp = 0
  run(defeat, 1, {})
  assert.ok(defeat.end && defeat.winner !== 0)
})
