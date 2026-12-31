import { verify } from '../platform/bilibili/access.js'
import { models } from '../src/models.js'
import { initProgress, settle, snapshot, restore } from '../src/progress.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { match, step } from '../src/combat.js'
import { engineWorld } from '../src/duel.js'
import { arts, mana } from '../src/arts.js'
import { safeBox, isPointInteractive } from '../platform/douyin/safe-layout.js'
import { select } from '../src/play.js'
const run = (g, n, keys = {}) => {
  for (let i = 0; i < n; i++) step(g, 1 / 60, keys)
}
const duel = (id = 0) => match(id, (id + 1) % 5, false, 32, false, true)
const near = (g) => {
  let [a, b] = engineWorld(g).fighters
  b.x = a.x + 48
  return [a, b]
}
test('Arena World drives both humans and AI', () => {
  for (const g of [duel(), match(), match(1, 4, true)]) {
    const w = engineWorld(g)
    assert.equal(w.constructor.name, 'World')
    const f = w.fighters[0]
    assert.equal(typeof f.takeHit, 'function')
    assert.equal(typeof f.pad.match, 'function')
    run(g, 12, { x: 1 })
    assert.equal(w.time, 12)
    assert.equal(f.pad.frame, 12)
    assert.equal(g.fighters[0].x, f.x * 1.62)
    if (!g.local) assert.ok(w.fighters[1].ai)
  }
})
test('independent worlds, identical inputs and seeds replay deterministically', () => {
  const a = match(0, 1, true, 36),
    b = match(0, 1, true, 36)
  assert.notEqual(engineWorld(a), engineWorld(b))
  for (let i = 0; i < 480; i++) {
    run(a, 1)
    run(b, 1)
  }
  assert.deepEqual(a.fighters, b.fighters)
})
test('all roster skills have frames, independent cost, mirror-safe direct binding and hits', () => {
  assert.equal(arts.length, 20)
  for (const list of arts) assert.ok(list.length >= 2 && list.length <= 4)
  for (let i = 0; i < arts.length; i++)
    for (const art of arts[i]) {
      const g = duel(i),
        [a] = near(g)
      assert.equal(a.mp, mana[i])
      run(g, 1, { [art.key]: true })
      assert.equal(a.actionId, art.key)
      assert.ok(Math.abs(a.mp - (mana[i] - art.mp)) < 0.001)
      run(g, 89)
      assert.ok(g.fighters[0].damage > 0, art.name)
    }
})
test('same move can repeat after recovery with no cooldown, even under one second', () => {
  const g = duel(2),
    [a] = engineWorld(g).fighters
  run(g, 1, { skill: true })
  run(g, 33)
  assert.equal(a.tag, 'stand')
  const m = a.mp
  run(g, 1, { skill: true })
  assert.equal(a.actionId, 'skill')
  assert.ok(a.mp < m - 79)
  assert.ok(!('cool' in a))
})
test('HFX normal mode uses 3.5 above half and a continuous bonus below half', () => {
  for (const [ratio, units] of [
    [1, 3.5],
    [0.75, 3.5],
    [0.5, 3.5],
    [0.3, 4.5],
    [0.15, 5.25],
    [0.1, 5.5],
    [0.01, 5.95],
  ]) {
    const g = duel()
    const [f] = engineWorld(g).fighters
    f.hp = f.maxhp * ratio
    f.mp = 0
    f.invul = 60
    run(g, 5)
    assert.equal(f.mp, 0)
    run(g, 1)
    assert.ok(Math.abs(f.mp - (units * f.maxmp) / 500) < 1e-6)
    run(g, 54)
    assert.ok(Math.abs(f.mp - (10 * units * f.maxmp) / 500) < 1e-6)
  }
})
test('low MP rejects a move until normal recovery, cap remains intact', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  a.mp = 50
  run(g, 1, { skill: true })
  assert.equal(a.actionId, 'stand')
  run(g, 59)
  assert.ok(Math.abs(a.mp - 87.8) < 1e-6)
  run(g, 1, { skill: true })
  assert.equal(a.actionId, 'skill')
  run(g, 1100)
  assert.equal(a.mp, a.maxmp)
})
test('hit stop skips a pulse, world clock continues', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  a.mp = 10
  a.hitstop = 8
  run(g, 11)
  assert.equal(a.mp, 10)
  run(g, 1)
  assert.equal(a.mp, 13.78)
})
test('critical HP recovers only under 15%, stops for hurt, invulnerability and KO', () => {
  const g = duel(),
    [a, b] = near(g)
  a.hp = a.maxhp * 0.2
  run(g, 66)
  assert.equal(a.hp, a.maxhp * 0.2)
  a.hp = a.maxhp * 0.1
  const before = a.hp
  run(g, 60)
  assert.ok(Math.abs(a.hp - before - a.maxhp * 0.005) < 1e-6)
  a.takeHit({ dmg: 10 }, b, engineWorld(g))
  const interrupted = a.hp
  run(g, 12)
  assert.equal(a.hp, interrupted)
  a.invul = 70
  run(g, 60)
  assert.equal(a.hp, interrupted)
  run(g, 780)
  assert.equal(a.hp, a.maxhp * 0.15)
  a.hp = 1
  run(g, 20)
  assert.equal(a.hp, 1)
  a.killBy(b, engineWorld(g))
  run(g, 2)
  assert.equal(a.hp, 0)
  assert.equal(g.winner, 1)
})
test('guard, direction and attack invoke the correct per-character special', () => {
  for (const [id, x, z, key] of [
    [0, 1, 0, 'skill'],
    [1, 0, 1, 'slam'],
    [2, 0, -1, 'lift'],
    [4, 0, 1, 'slam'],
  ]) {
    const g = duel(id)
    run(g, 1, { guard: true })
    run(g, 1, { guard: true, x, z, attack: true })
    assert.equal(g.fighters[0].action, key)
  }
})
test('holding guard for a full second still accepts a directional command once', () => {
  const g = duel(4)
  run(g, 60, { guard: true })
  run(g, 4, { guard: true, z: -1 })
  run(g, 1, { guard: true, z: -1, attack: true })
  assert.equal(g.fighters[0].action, 'lift')
  run(g, 33, { guard: true, z: -1, attack: true })
  assert.equal(g.fighters[0].action, 'guard')
  assert.ok(g.fighters[0].mp > 410)
})
test('Qwen follow-up at recovery consumes 35 extra MP', () => {
  const g = duel(2),
    [a] = engineWorld(g).fighters
  run(g, 1, { skill: true })
  run(g, 24)
  assert.equal(a.fi, 4)
  const before = a.mp
  run(g, 1, { attack: true })
  assert.equal(a.mem.extra, 1)
  assert.ok(before - a.mp > 34)
})
test('back to back taps run and then dash jump, held movement only walks', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  run(g, 3, { x: 1 })
  assert.equal(a.actionId, 'walk')
  run(g, 1)
  run(g, 4, { x: 1 })
  assert.equal(a.tag, 'run')
  run(g, 4, { x: 1, jump: true })
  assert.equal(a.tag, 'dash')
  assert.ok(a.sp < a.maxsp && a.y > 0)
})
test('depth and guard use actual fighter boxes', () => {
  const g = duel(),
    [a, b] = near(g)
  b.z += 21
  run(g, 15, { attack: true })
  assert.equal(b.hp, b.maxhp)
  const h = duel(),
    [p, v] = near(h)
  run(h, 9, { attack: true, second: { guard: true } })
  assert.ok(v.hp < v.maxhp && v.hp > v.maxhp - 4)
  assert.ok(p.hitstop >= 0 && a.facing === 1)
})
test('stagger permits walking grab and forward + attack throws', () => {
  const g = duel(),
    [a, b] = near(g)
  b.setAction('dizzy')
  b.x = a.x + 40
  run(g, 2, { x: 1 })
  assert.equal(a.grabbing, b)
  run(g, 1, { x: 1, attack: true })
  run(g, 7)
  assert.equal(a.grabbing, null)
  assert.equal(b.tag, 'fall')
  assert.ok(b.vx > 0)
})
test('auto brawl respawns and finishes on time with damage', () => {
  const g = match(2, 3, true, 155)
  const w = engineWorld(g)
  const dead = w.fighters[1]
  dead.killBy(w.fighters[0], w)
  run(g, 100)
  assert.notEqual(w.fighters[1], dead)
  assert.equal(g.fighters[0].kills, 1)
  run(g, 2602)
  assert.ok(g.end && g.fighters.every((f) => f.damage > 0))
  assert.equal(g.fighters[g.winner].kills, Math.max(...g.fighters.map((f) => f.kills)))
})
test('宿主屏蔽区域排除点赞和评论，切换不同左右留白', () => {
  for (const left of [0, 605]) {
    const snap = {
      safeArea: { left: 22, top: 105, right: 698, bottom: 1415 },
      avoidAreas: [{ left, right: left + 115, top: 550, bottom: 1384 }],
    }
    const view = { left: 0, top: 0, right: 720, bottom: 1560 }
    const b = safeBox(view, snap)
    assert.ok(!isPointInteractive({ x: left + 50, y: 670 }, view, snap))
    assert.ok(b.left >= left + 115 || b.right <= left)
  }
})
test('选择对手会交换，五个斗士均可开局', () => {
  const s = { first: 0, second: 1 }
  for (const id of [1, 2, 3, 4, 0]) {
    select(s, 'id' + id)
    assert.equal(s.first, id)
    assert.notEqual(s.second, id)
  }
})
test('a jab stops only the attacker for 4 and the target for 8 display ticks', () => {
  const g = duel(),
    [a, b] = near(g)
  run(g, 3, { attack: true })
  assert.equal(b.hp, b.maxhp)
  run(g, 1)
  assert.deepEqual([a.hitstop, b.hitstop], [4, 8])
  const x = b.x
  run(g, 5)
  assert.equal(b.x, x)
  assert.equal(a.hitstop, 0)
  assert.equal(b.hitstop, 3)
  run(g, 5)
  assert.ok(b.x > x)
  assert.equal(b.hp, b.maxhp - 18)
})
test('same-frame contact clashes without a slot advantage or hit confirm', () => {
  const g = duel(),
    [a, b] = near(g)
  run(g, 4, { attack: true, second: { attack: true } })
  assert.deepEqual([a.hp, b.hp], [a.maxhp, b.maxhp])
  assert.equal(a.hitstop, b.hitstop)
  assert.ok(a.hitstop > 0 && !a.confirmed && !b.confirmed)
  assert.ok(g.fx.some((e) => e.text === '抵消'))
})
test('stagger thresholds, fall decay, landing bounce and protected get-up', () => {
  const g = duel(),
    [a, b] = near(g),
    w = engineWorld(g)
  for (const [n, action] of [
    [60, 'hurt1'],
    [60, 'hurt2'],
    [60, 'hurt3'],
    [1, 'fall'],
  ]) {
    b.takeHit({ dmg: 2, vx: 2, fall: n }, a, w)
    assert.equal(b.actionId, action)
  }
  let bounce = false,
    prone = false,
    rise = false
  for (let i = 0; i < 110; i++) {
    run(g, 1)
    bounce ||= b.bounced
    prone ||= b.tag === 'lying'
    rise ||= b.tag === 'rise' && b.invul > 0
  }
  assert.ok(bounce && prone && rise)
  assert.equal(b.fall, 0)
  b.takeHit({ dmg: 3, fall: 60 }, a, w)
  run(g, 20)
  assert.ok(b.fall < 60)
})
test('SP regeneration accelerates and spending resets it', () => {
  const g = duel(),
    [a] = near(g)
  a.sp = 0
  run(g, 60)
  const first = a.sp
  run(g, 60)
  assert.ok(a.sp - first > first)
  run(g, 1, { dash: true })
  assert.equal(a.rest, 1)
  assert.ok(a.invul > 0)
})
test('a hit can cancel its recovery into a skill, a missed attack cannot', () => {
  for (const hit of [false, true]) {
    const g = duel(),
      [a] = hit ? near(g) : engineWorld(g).fighters
    run(g, 1, { attack: true })
    for (let i = 0; i < 20 && a.fi < 2; i++) run(g, 1)
    assert.equal(a.fi, 2)
    run(g, 1, { lift: true })
    assert.equal(a.actionId, hit ? 'lift' : 'attack1')
  }
})
test('Claude breaks a guard, Qwen steps back, winter whale wake-up bonus applies once', () => {
  const c = duel(1),
    [p, q] = near(c)
  run(c, 1, { slam: true, second: { guard: true } })
  run(c, 14, { second: { guard: true } })
  assert.ok(c.fx.some((e) => e.text === '破防'))
  assert.equal(q.hp, q.maxhp - 5)
  assert.equal(q.actionId, 'breakGuard')
  assert.equal(q.vy, 0)
  const g = duel(2),
    [a] = near(g),
    x = a.x
  run(g, 1, { lift: true })
  run(g, 8)
  assert.ok(a.x < x)
  const s = duel(3),
    [u, v] = near(s),
    w = engineWorld(s)
  run(s, 1, { skill: true })
  run(s, 13)
  assert.ok(v.status.freeze > 0)
  const hp = v.hp
  v.takeHit({ dmg: 10 }, u, w)
  assert.equal(hp - v.hp, 14)
  v.takeHit({ dmg: 10 }, u, w)
  assert.equal(hp - v.hp, 24)
})
test('no removed fifth skill or invisible command remaining', () => {
  for (const id of arts.keys()) {
    const g = duel(id),
      [a] = near(g)
    assert.deepEqual(
      Object.keys(a.actions).filter((k) => a.actions[k].tag === 'special'),
      arts[id].map((t) => t.key),
    )
    run(g, 1, { shift: true })
    assert.equal(a.mp, a.maxmp)
  }
})
test('guard during sprint spends stamina on a forward roll', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  run(g, 2, { x: 1 })
  run(g, 1)
  run(g, 4, { x: 1 })
  const pos = a.x
  run(g, 1, { x: 1, guard: true })
  assert.equal(a.tag, 'roll')
  assert.ok(a.invul > 0 && a.sp < a.maxsp && a.x > pos)
})
test('forward air dash costs double the reverse jump and preserves diagonal depth', () => {
  for (const sign of [1, -1]) {
    const g = duel(),
      [a] = engineWorld(g).fighters
    run(g, 1, { jump: true })
    run(g, 3)
    a.sp = 200
    const z = a.z
    run(g, 1, { jump: true, x: sign, z: -1 })
    assert.equal(a.sp, sign === 1 ? 184 : 192)
    assert.ok(a.z < z && a.vx * sign > 0)
    assert.equal(a.actionId, 'dash')
    run(g, 1)
    run(g, 1, { jump: true, x: -sign })
    assert.equal(Math.sign(a.vx), sign)
  }
})
test('air attack can only fire once per jump and guarding the landing converts to roll', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  run(g, 1, { jump: true })
  run(g, 1)
  run(g, 1, { attack: true })
  assert.equal(a.actionId, 'airAttack')
  run(g, 23)
  run(g, 1, { attack: true })
  assert.notEqual(a.actionId, 'airAttack')
  for (let i = 0; i < 20 && a.y; i++) run(g, 1, { guard: true })
  assert.equal(a.tag, 'roll')
  assert.equal(a.airStrike, false)
})
test('directional ground recovery changes lane and avoids standing up inside a string', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  a.setAction('lying')
  run(g, 9, { z: 1, guard: true })
  assert.equal(a.actionId, 'rollSide')
  assert.ok(a.z > 65 && a.invul > 0)
  run(g, 10)
  assert.equal(a.tag, 'stand')
})
test('block halves the push, an opposing impact reduces momentum', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = near(g)
  b.setAction('guard')
  b.takeHit({ dmg: 15, vx: 8 }, a, w)
  assert.equal(b.vx, 4)
  b.setAction('stand')
  b.vx = -3
  b.takeHit({ dmg: 15, vx: 8 }, a, w)
  assert.equal(b.vx, 5)
})
test('the drawing of the extended fist freezes exactly on contact, then recovers', () => {
  const g = duel(),
    [a] = near(g)
  run(g, 1, { attack: true })
  const p = g.fighters[0]
  assert.equal(p.sprite, 10)
  run(g, 3)
  assert.ok(p.boxes.attack && a.hitstop)
  const pos = p.x
  assert.equal(p.sprite, 11)
  run(g, 4)
  assert.equal(p.x, pos)
  assert.equal(p.sprite, 11)
  run(g, 15)
  assert.equal(p.sprite, 1)
})
test('opponent can be selected across pages without duplicate slots', () => {
  const s = { first: 0, second: 1, editEnemy: true, points: 60 }
  select(s, 'id19')
  assert.equal(s.second, 19)
  s.editEnemy = false
  select(s, 'id19')
  assert.equal(s.first, 19)
  assert.equal(s.second, 0)
})
test('hold to weave for ten seconds with punishable recovery between rolls', () => {
  const g = duel(),
    [f, b] = engineWorld(g).fighters
  b.z = 95
  let starts = 0,
    open = 0
  for (let t = 0; t < 600; t++) {
    run(g, 1, { dash: true, x: Math.floor(t / 48) % 2 ? -1 : 1 })
    if (f.tag === 'roll' && f.ft === 1) starts++
    if (f.canBeHit()) open++
    assert.ok(f.sp >= 0 && f.sp <= 300)
  }
  assert.equal(starts, 25)
  assert.ok(open >= 100 && open < 220)
  run(g, 4)
  assert.equal(f.tag, 'stand')
})
test('steer in depth mid-roll, reverse only on the next roll, release to face the opponent', () => {
  const g = duel(),
    [f] = near(g)
  run(g, 8, { dash: true, x: 1, z: -1 })
  const x = f.x,
    z = f.z
  assert.ok(z < 45)
  run(g, 12, { dash: true, x: -1, z: 1 })
  assert.ok(f.z > z && f.x > x && f.facing === 1)
  run(g, 5, { dash: true, x: -1 })
  assert.equal(f.facing, -1)
  assert.ok(f.vx < 0)
  run(g, 27)
  assert.equal(f.tag, 'stand')
  assert.equal(f.facing, 1)
})
test('an exhausted roll still moves but a counter catches its tail', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = near(g)
  a.sp = 0
  const start = a.x
  run(g, 4, { dash: true })
  assert.equal(a.takeHit({ dmg: 11 }, b, w), false)
  run(g, 10)
  assert.ok(a.x > start + 52 && a.canBeHit())
  assert.equal(a.takeHit({ dmg: 11 }, b, w), true)
  assert.equal(a.tag, 'hurt')
})
test('direction double taps escape a knockdown on either axis', () => {
  for (const [key, sign] of [
    ['z', 1],
    ['z', -1],
    ['x', 1],
    ['x', -1],
  ]) {
    const g = duel(),
      [f] = engineWorld(g).fighters
    f.setAction('lying')
    const pos = f[key]
    run(g, 2, { [key]: sign })
    run(g, 1)
    run(g, 5, { [key]: sign })
    assert.equal(f.actionId, key === 'x' ? 'rollGround' : 'rollSide')
    assert.ok((f[key] - pos) * sign > 0)
  }
})
test('running guard chains, then exits to a sprint when guard is released', () => {
  const g = duel(),
    [f] = engineWorld(g).fighters
  run(g, 2, { x: 1 })
  run(g, 1)
  run(g, 3, { x: 1 })
  run(g, 28, { x: 1, guard: true })
  assert.equal(f.actionId, 'rollGround')
  assert.equal(f.ft, 4)
  run(g, 21, { x: 1 })
  assert.equal(f.tag, 'run')
})
test('buffer the end of a roll into a jump, strike, skill or second roll', () => {
  for (const [key, action] of [
    ['jump', 'jump'],
    ['attack', 'attack1'],
    ['skill', 'skill'],
    ['dash', 'rollGround'],
  ]) {
    const g = duel(),
      [f] = engineWorld(g).fighters
    run(g, 1, { dash: true })
    run(g, 18)
    run(g, 1, { [key]: true })
    run(g, 5)
    assert.equal(f.actionId, action)
  }
})
test('wall releases turn a held roll back into the arena for both players', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = w.fighters
  a.x = 28
  b.x = w.width - 28
  run(g, 26, { dash: true, x: -1, second: { dash: true, x: 1 } })
  assert.ok(a.vx > 0 && b.vx < 0)
  assert.ok(a.x > 25 && b.x < w.width - 25)
})
test('holding dodge resumes after an interruption, never during hitstop or hurt', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = near(g)
  run(g, 20, { dash: true })
  assert.ok(a.takeHit({ dmg: 5 }, b, w))
  run(g, 12, { dash: true })
  assert.equal(a.tag, 'hurt')
  run(g, 12, { dash: true })
  assert.equal(a.actionId, 'rollGround')
  run(g, 28)
  assert.equal(a.tag, 'stand')
})
test('only completed active human CPU matches count, once each', () => {
  const s = {}
  initProgress(s)
  const match = { end: true, difficulty: 4, winner: 0, participated: true }
  for (const omit of [
    { end: false },
    { debugUsed: true },
    { local: true },
    { auto: true },
    { raid: true },
    { participated: false },
  ])
    settle(s, { ...match, ...omit })
  assert.equal(s.points, 0)
  settle(s, match)
  settle(s, match)
  assert.equal(s.points, 6)
  assert.deepEqual(match.reward, { points: 6 })
  for (const difficulty of [1, 2, 3, 4]) settle(s, { end: true, participated: true, winner: 0, difficulty })
  assert.equal(s.points, 21)
  settle(s, { end: true, participated: true, winner: 1, difficulty: 4 })
  assert.equal(s.points, 22)
})
test('only chibis need verification on Toy, including opponent swaps', () => {
  for (const id of [3, 12, 13]) {
    const s = { first: 1, second: 0, gate: 'follow', points: 1000, editEnemy: true }
    select(s, 'id' + id)
    select(s, 'id1')
    assert.deepEqual([s.first, s.second], [1, id])
    s.editEnemy = false
    select(s, 'id' + id)
    assert.equal(s.first, 1)
    s.verified = true
    select(s, 'id' + id)
    assert.deepEqual([s.first, s.second], [id, 1])
  }
})
test('saved data is validated atomically and late loads preserve new play', () => {
  const s = { points: 3, difficulty: 4 }
  initProgress(s)
  for (const bad of [
    '{',
    'null',
    snapshot({ ...s, points: -1 }),
    snapshot({ ...s, difficulty: 0 }),
    snapshot({ ...s, mute: 1 }),
  ])
    assert.throws(() => restore(s, bad))
  assert.equal(s.points, 3)
  restore(s, snapshot({ ...s, points: 11, difficulty: 1, mute: true }), new Set(['difficulty']))
  assert.deepEqual([s.points, s.difficulty, s.mute], [14, 4, true])
})
test('difficulty changes tactics without altering fighter resources or damage', () => {
  const stats = []
  for (const difficulty of [1, 2, 3, 4]) {
    const g = match(0, 19, false, 72, false, false, difficulty)
    const [a, b] = near(g)
    assert.equal(b.ai.level, difficulty)
    a.takeHit({ dmg: 30 }, b, engineWorld(g))
    stats.push([b.hp, b.mp, b.sp, a.hp])
  }
  assert.ok(stats.every((r) => r.join() === stats[0].join()))
  const g = match(0, 1, false, 15, false, false, 4)
  const [a, b] = near(g)
  a.setAction('attack1', { frame: 1 })
  assert.ok(b.ai.read().G)
  a.fi = 2
  assert.ok(b.ai.read().A)
})
test('guard load decays independently of SP and breaks strictly above 180', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = near(g)
  b.sp = 0
  b.setAction('guard')
  b.takeHit({ pressure: 180, dmg: 50 }, a, w)
  assert.equal(b.hp, b.maxhp - 5)
  assert.equal(b.tag, 'guardHit')
  run(g, 6, { second: { guard: true } })
  assert.equal(b.pressure, 177)
  b.takeHit({ pressure: 4, dmg: 20, knockdown: true }, a, w)
  assert.equal(b.actionId, 'breakGuard')
  run(g, 78)
  assert.equal(b.tag, 'stand')
  assert.equal(b.pressure, 0)
  assert.equal(b.broken, 0)
})
test('blocking fails from behind regardless of owner position', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = near(g)
  b.setAction('guard')
  b.takeHit({ ranged: true, incoming: -1, dmg: 20 }, a, w)
  assert.equal(b.hp, b.maxhp - 20)
  assert.equal(b.tag, 'hurt')
  assert.equal(b.pressure, 0)
})
test('hold attack to break, confirm two jabs, walk in, grab and throw', () => {
  const g = duel(),
    [a, b] = near(g)
  const order = []
  for (let i = 0; i < 130; i++) {
    run(g, 1, { attack: true, second: { guard: true } })
    if (order.at(-1) !== b.actionId) order.push(b.actionId)
    if (b.followHits === 2) break
  }
  assert.deepEqual(order, ['guard', 'guardHit', 'breakGuard', 'breakJab', 'breakGrab'])
  assert.equal(b.y, 0)
  for (let i = 0; i < 32 && !a.grabbing; i++) run(g, 1, { x: 1, second: { guard: true } })
  assert.equal(a.grabbing, b)
  assert.equal(b.grabbedBy, a)
  run(g, 1, { x: 1, attack: true })
  assert.equal(b.tag, 'fall')
  assert.equal(b.grabbedBy, null)
})
function incomingWave(caster, button, ticks, defender = 4) {
  const g = match(defender, caster, false, 32, false, true)
  const [a, b] = engineWorld(g).fighters
  run(g, 1, { second: { skill: true } })
  run(g, ticks - 1)
  run(g, 1, { [button]: true })
  return { g, a, b }
}
test('normal guard absorbs ice, jab loses, rising axe reflects and scores even at full range', () => {
  for (const key of ['guard', 'attack', 'lift']) {
    const { g, a, b } = incomingWave(6, key, 21)
    run(g, 6, { [key]: true })
    if (key === 'guard') {
      assert.equal(a.tag, 'guardHit')
      assert.equal(a.maxhp - a.hp, Math.ceil(Math.round(50 * b.def.force) * 0.1))
      assert.equal(a.pressure, 117) // 118 on impact, one pressure tick has elapsed
    } else if (key === 'attack') assert.equal(a.tag, 'fall')
    else {
      assert.equal(g.shots[0].owner, 0)
      assert.ok(g.shots[0].reflected && g.shots[0].dir === 1)
      assert.equal(a.hp, a.maxhp)
      run(g, 28)
      assert.ok(b.hp < b.maxhp)
      assert.equal(g.fighters[0].damage, b.maxhp - b.hp)
      assert.equal(g.fighters[1].damage, 0)
    }
  }
})
test('timed jab returns a light bubble with sleep intact and no friendly damage', () => {
  const { g, a, b } = incomingWave(3, 'attack', 36)
  run(g, 41)
  assert.equal(b.tag, 'sleep')
  assert.equal(a.hp, a.maxhp)
})
test('rising armor costs HP, loses to higher priority and ends on recovery', () => {
  for (const [time, priority, survive] of [
    [2, 1, true],
    [8, 2, true],
    [4, 4, false],
    [13, 1, false],
  ]) {
    const g = duel(4),
      [a, b] = engineWorld(g).fighters
    run(g, 1, { lift: true })
    run(g, time - 1)
    a.takeHit({ dmg: 30, priority }, b, engineWorld(g))
    assert.equal(a.actionId === 'lift', survive)
    assert.ok(a.hp < a.maxhp)
  }
})
test('every special declares values and variants share one preference rating', () => {
  assert.equal(arts.flat().length, 64)
  for (const x of arts.flat()) {
    assert.ok(x.priority >= 1 && x.priority <= 4 && x.pressure > 0 && x.armor >= 0)
    assert.ok(x.reflect >= 0 && x.reflect <= 3 && x.resistance >= 0 && x.resistance <= 3)
  }
  for (const [i, j] of [
    [0, 3],
    [0, 13],
    [6, 12],
    [14, 15],
  ])
    assert.deepEqual(models[i], models[j])
  assert.equal(models[6].rank, 'SS')
  assert.equal(models[19].rank, 'B')
})
test('follow mode reads no video and optional triple mode requires all four actions on the correct video', async () => {
  const bvid = 'BV17x411w7KC'
  for (let mask = 0; mask < 16; mask++) {
    let queried = false
    const api = {
      getAuthorRelation: async () => ({ status: 'ok', data: { isFollowing: !!(mask & 1) } }),
      getVideoUserActions: async () => {
        queried = true
        return {
          status: 'ok',
          items: [
            { status: 'ok', bvid, liked: !!(mask & 2), coinCount: mask & 4 ? 1 : 0, favorited: !!(mask & 8) },
          ],
        }
      },
    }
    assert.equal((await verify(api)) === '', !!(mask & 1))
    assert.equal(queried, false)
    assert.equal((await verify(api, { mode: 'triple', bvid })) === '', mask === 15)
    assert.notEqual(await verify(api, { mode: 'triple', bvid: 'BV17x411w7KD' }), '')
  }
  assert.equal(await verify(undefined, { mode: 'open' }), '')
  assert.notEqual(
    await verify({ getAuthorRelation: async () => ({ status: 'ok', data: { isFollowing: 'false' } }) }),
    '',
  )
})
