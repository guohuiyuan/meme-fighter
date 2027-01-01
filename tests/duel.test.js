import { rehearsal } from '../src/rehearsal.js'
import { reachLabel } from '../src/telegraph.js'
import { verify } from '../platform/bilibili/access.js'
import { models, rank } from '../src/models.js'
import { initProgress, settle, snapshot, restore, locked, redeem, price } from '../src/progress.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { match, roster, step } from '../src/combat.js'
import { engineWorld } from '../src/duel.js'
import { arts, mana } from '../src/arts.js'
import { safeBox, isPointInteractive } from '../platform/douyin/safe-layout.js'
import { select } from '../src/play.js'
const run = (g, n, keys = {}) => {
  for (let i = 0; i < n; i++) step(g, 1 / 60, keys)
}
const duel = (id = 0) => match(id, (id + 1) % 5, false, 32, false, true)
function sprint(g, x = 1, second = 0) {
  const keys = { x, second: { x: second } }
  run(g, 2, keys)
  run(g, 1)
  run(g, 2, keys)
}
const near = (g) => {
  let [a, b] = engineWorld(g).fighters
  b.x = a.x + 48
  return [a, b]
}
test('two expert AIs escape synchronized jab clashes and finish their duel', () => {
  for (const [left, right] of [
    [0, 1],
    [1, 0],
    [1, 1],
  ]) {
    const g = match(left, right, false, 23198, false, false, 4)
    const [a, b] = engineWorld(g).fighters
    a.human = false
    a.ai = new b.ai.constructor(a, 4)
    run(g, 600)
    assert.ok(a.hp < a.maxhp || b.hp < b.maxhp)
    for (let i = 600; i < 36000 && !g.end; i++) step(g, 1 / 60)
    assert.ok(g.end)
  }
})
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
test('same move requires a fresh input after recovery and has no cooldown', () => {
  const g = duel(2),
    [a] = engineWorld(g).fighters
  run(g, 1, { skill: true })
  run(g, 45)
  assert.equal(a.actionId, 'skill')
  run(g, 2, { skill: true })
  assert.equal(a.tag, 'stand')
  run(g, 10, { skill: true })
  assert.equal(a.tag, 'stand')
  run(g, 1)
  const m = a.mp
  run(g, 1, { skill: true })
  assert.equal(a.actionId, 'skill')
  assert.ok(Math.abs(a.mp - (m + a.mpRegen - arts[2][0].mp)) < 1e-6)
  assert.ok(!('cool' in a))
})
test('all 65 arts finish recovery without replaying a tap, chord or held shortcut', () => {
  for (const [id, list] of arts.entries()) {
    for (const art of list) {
      const g = duel(id),
        [a, b] = engineWorld(g).fighters
      b.z = 96
      a.z = 4
      a.mp = a.maxmp = 2000
      const action = a.actions[art.key]
      const total = action.frames.reduce((n, f) => n + f.t, 0)
      assert.ok(art.recovery >= 20 && art.recovery <= 42, art.name)
      run(g, 1, { [art.key]: true })
      run(g, total - 6)
      assert.equal(a.actionId, art.key, art.name)
      assert.equal(a.fi, action.frames.length - 1, art.name)
      assert.equal(a.requestAction(art.key), false)
      run(g, 1, { guard: true })
      run(g, 1, { guard: true, x: 1 })
      run(g, 1, { guard: true, x: 1, attack: true })
      run(g, 1)
      assert.equal(a.actionId, art.key, art.name)
      run(g, 1, { [art.key]: true })
      assert.notEqual(a.tag, 'special', art.name)
      run(g, 12, { [art.key]: true })
      assert.notEqual(a.tag, 'special', art.name)
      assert.ok(a.mp >= 2000 - art.mp, art.name)
    }
  }
})
test('same shortcut during a jump cannot schedule another cast on landing', () => {
  const g = duel(6),
    [a] = engineWorld(g).fighters
  run(g, 20, { jump: true })
  run(g, 1, { skill: true })
  run(g, 13)
  run(g, 70, { skill: true })
  assert.equal(a.tag, 'stand')
  assert.ok(a.mp >= a.maxmp - arts[6][0].mp)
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
  assert.ok(Math.abs(a.mp - 92) < 1e-6)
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
  assert.equal(a.mp, 14.2)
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
  assert.equal(g.fighters[0].action, 'lift')
  run(g, 12, { guard: true, z: -1, attack: true })
  assert.equal(g.fighters[0].action, 'guard')
  assert.ok(g.fighters[0].mp > 410)
})
test('Qwen follow-up at recovery consumes 35 extra MP', () => {
  const g = duel(2),
    [a] = engineWorld(g).fighters
  run(g, 1, { skill: true })
  run(g, 24)
  assert.equal(a.fi, 4)
  run(g, 1, { attack: true })
  assert.equal(a.mem.extra, 0)
  run(g, 2)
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
test('untimed matches stay live past 90 seconds and finish on a KO', () => {
  for (const local of [true, false]) {
    const g = match(0, 1, false, 1, false, local)
    const w = engineWorld(g)
    w.fighters[1].ai = null
    w.fighters[1].human = true
    w.fighters[1].hp *= 0.5
    run(g, 6000)
    assert.equal(g.time, null)
    assert.ok(g.elapsed > 99 && !g.end)
    w.fighters[0].killBy(w.fighters[1], w)
    run(g, 1)
    assert.ok(g.end)
    assert.equal(g.winner, 1)
  }
})
test('AI brawl eliminates defeated fighters and awards the last survivor, even with fewer KOs', () => {
  const g = match(2, 3, true, 155)
  const w = engineWorld(g)
  const [a, b, c, d] = w.fighters
  b.killBy(a, w)
  c.killBy(a, w)
  run(g, 100)
  assert.equal(g.time, null)
  assert.equal(g.fighters[1].hp, 0)
  assert.equal(g.fighters[0].kills, 2)
  assert.ok(!g.end)
  a.killBy(d, w)
  run(g, 1)
  assert.ok(g.end)
  assert.equal(g.winner, 3)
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
test('选择已拥有的对手会交换，五个斗士均可开局', () => {
  const s = { first: 0, second: 1, owned: [0, 1, 2, 3, 4] }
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
test('protection uses accumulated base damage and strict thresholds, not hit count', () => {
  for (const [load, divisor, bonus, stop] of [
    [120, 1, 0, 8],
    [121, 2, 140, 4],
    [220, 2, 140, 4],
    [221, 4, 140, 4],
    [320, 4, 140, 4],
    [321, 6, 200, 0],
    [450, 6, 200, 0],
    [451, 8, 200, 0],
    [1500, 8, 200, 0],
  ]) {
    const g = duel(),
      w = engineWorld(g),
      [a, b] = near(g)
    b.hitLoad = load
    b.takeHit({ dmg: 48, fall: 10, stun: 4 }, a, w)
    assert.equal(b.maxhp - b.hp, Math.trunc(Math.round(48 * a.def.force) / divisor))
    assert.equal(b.hitLoad, load + bonus + 48)
    assert.equal(b.hitstop, stop)
    assert.equal(b.invul, 0)
  }
})
test('guard contributes a tenth, hit load freezes in hurt and drains outside hurt', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = near(g)
  b.setAction('guard')
  b.takeHit({ dmg: 49 }, a, w)
  assert.equal(b.hitLoad, 4)
  b.setAction('stand')
  b.takeHit({ dmg: 24 }, a, w)
  run(g, 10)
  assert.equal(b.hitLoad, 28)
  b.setAction('stand')
  run(g, 6)
  assert.equal(b.hitLoad, 25)
})
test('a sustained combo triggers immunity on the next contact and expires exactly once', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = near(g)
  for (let n = 0; n < 20 && b.hitLoad <= 1500; n++) b.takeHit({ dmg: 45, fall: 0, stun: 2 }, a, w)
  assert.ok(b.hitLoad > 1500 && !b.invul)
  const hp = b.hp,
    combo = a.combo
  assert.ok(b.takeHit({ dmg: 18, knockdown: true }, a, w))
  assert.deepEqual([b.hp, b.hitLoad, b.hitstop, b.invul, a.combo], [hp, 18, 0, 119, combo])
  assert.equal(b.takeHit({ dmg: 8, ranged: true }, a, w), false)
  run(g, 118)
  assert.ok(!b.canBeHit())
  run(g, 1)
  assert.ok(b.canBeHit())
  assert.ok(b.takeHit({ dmg: 10 }, a, w))
  assert.ok(b.hp < hp)
})
test('a blocked triggering hit is harmless, soldiers do not gain hero immunity', () => {
  const g = match(0, 1, false, 32, false, false, 2, {
    teams: [
      [0, 0, 0],
      [1, 0, 0],
    ],
  })
  const w = engineWorld(g),
    [a, b, c] = w.fighters
  b.setAction('guard')
  b.hitLoad = c.hitLoad = 1501
  b.takeHit({ dmg: 48, pressure: 200 }, a, w)
  c.takeHit({ dmg: 48 }, a, w)
  assert.deepEqual([b.hp, b.hitLoad, b.pressure, b.invul], [b.maxhp, 4, 0, 119])
  assert.ok(c.hp < c.maxhp && c.invul === 0)
})
test('bounce, lying, normal and rolling get-up respect difficulty and human control', () => {
  for (const level of [1, 2, 4]) {
    for (const rolled of [true, false]) {
      const g = match(0, 1, false, 32, false, false, level)
      const w = engineWorld(g)
      for (const f of w.fighters) {
        f.ai = null
        f.hitLoad = 222
        f.setAction('fall')
        f.weight = 4
        f.y = 1
        f.vy = -3
      }
      run(g, 1)
      for (const f of w.fighters) assert.equal(f.invul, level > 1 ? 119 : 0)
      for (let n = 0; n < 32 && w.fighters[0].tag !== 'lying'; n++) run(g, 1)
      for (const f of w.fighters) {
        assert.equal(f.tag, 'lying')
        assert.equal(f.invul, level > 1 ? 79 : 0)
        if (rolled) f.requestAction('rollGround')
      }
      run(g, 24)
      for (const f of w.fighters) {
        assert.equal(f.tag, rolled ? 'stand' : 'rise')
        assert.equal(f.hitLoad, 0)
        assert.equal(f.invul, !f.human ? 20 : rolled ? 119 : level > 1 ? 59 : 0)
        assert.equal(f.canBeHit(), !f.invul)
      }
    }
  }
})
test('attacking spends human wake protection before the first active frame', () => {
  for (const rolled of [false, true]) {
    for (const key of ['attack', 'skill', 'ult', 'lift', 'grab', 'air']) {
      const g = duel(),
        w = engineWorld(g)
      const [a, b] = w.fighters
      a.setAction('lying')
      if (rolled) run(g, 1, { guard: true, x: 1 })
      run(g, rolled ? 23 : 33)
      assert.equal(a.tag, 'stand')
      assert.equal(a.invul, rolled ? 119 : 50)
      run(g, 1, { guard: true })
      assert.ok(a.invul > 0)
      run(g, 1, { x: 1 })
      assert.ok(a.invul > 0)
      run(g, 17) // Let the guard + direction command expire before a raw jab or jump.
      if (key === 'air') {
        run(g, 2, { jump: true })
        assert.ok(a.invul > 0)
        run(g, 1, { attack: true })
        assert.equal(a.tag, 'airAtk')
      } else if (key === 'grab') {
        b.x = a.x + 38
        b.setAction('breakGuard')
        run(g, 1, { x: 1 })
        assert.equal(a.grabbing, b)
      } else {
        run(g, 1, { [key]: true })
        assert.equal(a.actionId, key === 'attack' ? 'attack1' : key)
      }
      assert.equal(a.invul, 0, key)
      assert.equal(g.fighters[0].immune, 0)
      assert.ok(a.canBeHit() && g.fighters[0].boxes.body)
      const hp = a.hp
      assert.ok(a.takeHit({ dmg: 30, priority: 4 }, b, w))
      assert.equal(hp - a.hp, 30)
    }
  }
})
test('no protection lost to low mana, but a buffered attack after rolling spends it immediately', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  a.setAction('rise')
  a.mp = 0
  run(g, 9)
  run(g, 1, { ult: true })
  assert.equal(a.invul, 49)
  a.mp = a.maxmp
  a.setAction('lying')
  run(g, 1, { guard: true, x: 1 })
  run(g, 20)
  run(g, 1, { skill: true })
  run(g, 2)
  assert.equal(a.invul, 119)
  run(g, 1)
  assert.equal(a.actionId, 'skill')
  assert.equal(a.invul, 0)
})
test('a combo escape interrupts an active attack and cannot carry through a counter', () => {
  const g = duel(),
    w = engineWorld(g)
  const [a, b] = near(g)
  a.hitLoad = 1550
  a.requestAction('skill')
  a.takeHit({ dmg: 20 }, b, w)
  assert.equal(a.invul, 119)
  assert.equal(a.tag, 'stand')
  run(g, 8)
  assert.equal(b.hp, b.maxhp)
  run(g, 1, { attack: true })
  assert.equal(a.invul, 0)
})
test('expert guards through a protected roll exit and can hit back when the human commits', () => {
  const g = match(2, 0, false, 23198, false, false, 4)
  const [a, b] = near(g)
  a.wake(true)
  run(g, 25)
  assert.equal(b.tag, 'guard')
  assert.equal(b.mp, b.maxmp)
  const hp = a.hp
  run(g, 1, { skill: true })
  assert.equal(a.invul, 0)
  run(g, 110)
  assert.ok(a.hp < hp)
})
test('hard and expert punish a visible opening before their regular decision timer', () => {
  for (const level of [3, 4]) {
    for (const distance of [48, 110]) {
      const g = match(2, 0, false, 23198, false, false, level)
      const [a, b] = near(g)
      b.x = a.x + distance
      a.setAction('skill', { frame: 4 })
      a.mem.extra = 0
      a.ft = 7
      b.ai.wait = 50
      assert.ok(!b.ai.read().A)
      assert.equal(b.actionId, 'stand')
      a.ft = 12
      run(g, 1)
      assert.equal(b.actionId, distance === 48 ? 'attack1' : 'skill')
      run(g, 8)
      assert.ok(a.hp < a.maxhp)
    }
  }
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
  sprint(g)
  run(g, 1, { guard: true, x: 1 })
  assert.equal(a.rest, 0)
  run(g, 1)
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
  const wakeDamage = Math.round(14 * u.def.force)
  assert.equal(hp - v.hp, wakeDamage)
  assert.equal(v.status.freeze, 0)
  v.takeHit({ dmg: 10 }, u, w)
  assert.equal(hp - v.hp, wakeDamage + Math.round(10 * u.def.force))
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
test('repeated guard taps weave for ten seconds with punishable recovery between rolls', () => {
  const g = duel(),
    [f, b] = engineWorld(g).fighters
  b.z = 95
  let starts = 0,
    open = 0
  sprint(g)
  for (let t = 0; t < 600; t++) {
    run(g, 1, { guard: t % 24 === 0, x: Math.floor(t / 48) % 2 ? -1 : 1 })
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
  sprint(g)
  run(g, 8, { guard: true, x: 1, z: -1 })
  const x = f.x,
    z = f.z
  assert.ok(z < 45)
  run(g, 12, { x: -1, z: 1 })
  assert.ok(f.z > z && f.x > x && f.facing === 1)
  run(g, 5, { guard: true, x: -1 })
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
  sprint(g)
  a.sp = 0
  const start = a.x
  run(g, 4, { guard: true, x: 1 })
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
test('one tap rolls from idle for both players, holding does not chain', () => {
  const g = duel(),
    [a, b] = engineWorld(g).fighters
  const keys = { roll: true, second: { roll: true, x: 1 } }
  const before = a.x
  run(g, 1, keys)
  for (const f of [a, b]) {
    assert.equal(f.actionId, 'rollGround')
    assert.equal(f.sp, f.maxsp - 36)
    assert.equal(f.invul, 19)
    assert.equal(f.facing, 1)
  }
  run(g, 30, keys)
  assert.ok(a.x > before)
  assert.notEqual(a.tag, 'roll')
  assert.notEqual(b.tag, 'roll')
})
test('short roll taps can reverse at recovery and get up sideways', () => {
  const g = duel(),
    [a, b] = engineWorld(g).fighters
  b.setAction('lying')
  run(g, 1, { pressed: { roll: true }, second: { z: -1, roll: true } })
  assert.equal(b.actionId, 'rollSide')
  assert.equal(b.sp, b.maxsp - 20)
  run(g, 19)
  run(g, 1, { x: -1, pressed: { roll: true } })
  assert.equal(a.facing, 1)
  run(g, 5)
  assert.equal(a.actionId, 'rollGround')
  assert.equal(a.facing, -1)
})
test('roll waits for landing, cannot cancel casts or escape hitstun', () => {
  const g = duel(),
    [a, b] = engineWorld(g).fighters
  run(g, 1, { jump: true, second: { skill: true } })
  assert.equal(b.tag, 'special')
  run(g, 1, { second: { roll: true } })
  assert.equal(b.tag, 'special')
  assert.ok(!b.quickRoll)
  b.setAction('hurt1')
  run(g, 1)
  run(g, 1, { second: { roll: true } })
  assert.equal(b.tag, 'hurt')
  assert.ok(!b.quickRoll)
  for (let i = 0; i < 90 && !(a.vy < 0 && a.y < 18); i++) run(g, 1)
  assert.ok(a.airborne())
  run(g, 1, { x: -1, roll: true })
  run(g, 7)
  assert.equal(a.actionId, 'rollGround')
  assert.equal(a.facing, -1)
})
test('walk with double guard stays grounded, running guard rolls once, holding never repeats', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  run(g, 6, { x: 1 })
  for (let i = 0; i < 2; i++) {
    run(g, 2, { x: 1, guard: true })
    assert.equal(a.tag, 'guard')
    run(g, 4, { x: 1 })
  }
  run(g, 16)
  sprint(g)
  run(g, 2, { x: 1, guard: true })
  assert.equal(a.actionId, 'rollGround')
  run(g, 26, { x: 1, guard: true })
  assert.equal(a.tag, 'guard')
})
test('guard before touchdown rolls on landing', () => {
  const g = duel(),
    [a] = engineWorld(g).fighters
  run(g, 1, { jump: true })
  let didRoll = false
  for (let i = 0; i < 90; i++) {
    run(g, 1, { guard: true, x: -1 })
    if (a.tag === 'roll') {
      didRoll = true
      break
    }
  }
  assert.ok(didRoll)
  assert.equal(a.facing, -1)
})
test('running guard retap chains, then exits to a sprint when guard is released', () => {
  const g = duel(),
    [f] = engineWorld(g).fighters
  run(g, 2, { x: 1 })
  run(g, 1)
  run(g, 3, { x: 1 })
  run(g, 2, { x: 1, guard: true })
  run(g, 18, { x: 1 })
  run(g, 8, { x: 1, guard: true })
  assert.equal(f.actionId, 'rollGround')
  assert.equal(f.ft, 4)
  run(g, 21, { x: 1 })
  assert.equal(f.tag, 'run')
})
test('buffer the end of a roll into a jump, strike or skill', () => {
  for (const [key, action] of [
    ['jump', 'jump'],
    ['attack', 'attack1'],
    ['skill', 'skill'],
  ]) {
    const g = duel(),
      [f] = engineWorld(g).fighters
    sprint(g)
    run(g, 1, { guard: true, x: 1 })
    run(g, 18)
    run(g, 1, { [key]: true })
    run(g, 5)
    assert.equal(f.actionId, action)
  }
})
test('wall releases turn a roll back into the arena for both players', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = w.fighters
  sprint(g, -1, 1)
  a.x = 28
  b.x = w.width - 28
  const keys = { x: -1, second: { x: 1 } }
  const defensive = { guard: true, x: -1, second: { guard: true, x: 1 } }
  run(g, 2, defensive)
  run(g, 18, keys)
  run(g, 6, defensive)
  assert.ok(a.vx > 0 && b.vx < 0)
  assert.ok(a.x > 25 && b.x < w.width - 25)
})
test('holding guard after interruption blocks instead of dodging', () => {
  const g = duel(),
    w = engineWorld(g),
    [a, b] = near(g)
  sprint(g)
  run(g, 20, { guard: true, x: 1 })
  assert.ok(a.takeHit({ dmg: 5 }, b, w))
  run(g, 12, { guard: true })
  assert.equal(a.tag, 'hurt')
  run(g, 12, { guard: true })
  assert.equal(a.tag, 'guard')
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
    { online: true },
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
const members = (tier) => roster.map((_, id) => id).filter((id) => rank(id) === tier)
test('new and legacy saves grant one A and one S in either order, never SS', () => {
  const [a, otherA] = members('A')
  const [sTier] = members('S')
  for (const order of [
    [sTier, a],
    [a, sTier],
  ]) {
    const s = {}
    initProgress(s)
    restore(s, JSON.stringify({ v: 1, points: 18, difficulty: 2, mute: false, musicOff: false }))
    assert.equal(locked(s, members('B')[0]), false)
    for (const id of order) assert.ok(redeem(s, id))
    assert.equal(s.points, 18)
    assert.equal(redeem(s, members('SS')[0]), false)
    const t = {}
    initProgress(t)
    restore(t, snapshot(s))
    assert.deepEqual(t.claimed.sort(), ['A', 'S'])
    assert.ok(redeem(t, otherA))
    assert.equal(t.points, 12)
    assert.equal(redeem(t, sTier), false)
    assert.equal(t.points, 12)
    assert.equal(redeem(t, members('SS')[0]), false)
  }
})
test('points buy one permanent fighter, including Q editions, independently of follow status', () => {
  const [b, a, top, ss] = ['B', 'A', 'S', 'SS'].map((t) => members(t)[0])
  assert.deepEqual([b, a, top, ss].map(price), [0, 6, 12, 24])
  for (const gate of [undefined, 'follow', 'triple']) {
    const s = { gate, points: 23 }
    initProgress(s)
    for (const id of [-1, 20, null, '3', b, ss]) assert.equal(redeem(s, id), false)
    assert.equal(s.points, 23)
    settle(s, { end: true, difficulty: 2, winner: 1, participated: true })
    assert.ok(redeem(s, ss))
    assert.equal(s.points, 0)
    s.points = 24
    assert.equal(redeem(s, ss), false)
    assert.equal(s.points, 24)
    const other = { gate }
    initProgress(other)
    restore(other, snapshot(s))
    assert.equal(locked(other, ss), false)
    assert.equal(locked(other, top), true)
    assert.equal(other.points, 24)
    assert.throws(() => restore(other, snapshot({ ...s, owned: [3, 20] })))
    assert.throws(() => restore(other, snapshot({ ...s, owned: [3, 3] })))
    assert.equal(other.points, 24)
    assert.deepEqual(other.owned, [ss])
  }
})
test('Toy follow skips Q edition costs and earlier picks survive promotion', () => {
  const s = { gate: 'follow', points: 6, claimed: ['A'], owned: [6] }
  initProgress(s)
  assert.equal(price(13), 6)
  assert.ok(redeem(s, 13))
  assert.deepEqual([s.points, s.claimed, s.owned], [0, ['A'], [6, 13]])
  const old = { gate: 'follow' }
  initProgress(old)
  restore(old, snapshot({ ...s, owned: [6, 0], claimed: ['A', 'S'] }))
  assert.equal(rank(6), 'SS')
  assert.equal(locked(old, 6), false)
  assert.equal(redeem(old, 5), false)
})
test('Toy verification grants only Q editions, including opponent swaps', () => {
  for (const id of [3, 12, 13]) {
    const s = {
      first: 1,
      second: 0,
      gate: 'follow',
      points: 1000,
      editEnemy: true,
    }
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
  assert.equal(b.hitstop, 14)
  run(g, 14)
  assert.equal(b.ft, 0)
  run(g, 76)
  assert.equal(b.actionId, 'breakGuard')
  assert.equal(b.ft, 76)
  run(g, 1)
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
function grip(id = 0) {
  const g = duel(id),
    [a, b] = near(g)
  b.setAction('dizzy')
  run(g, 1, { x: 1 })
  assert.equal(a.grabbing, b)
  return { g, a, b }
}
function punch(g) {
  run(g, 1, { attack: true })
  run(g, 19)
}
test('break, one jab, walk in, two held strikes and lift during hitstop', () => {
  const g = duel(),
    [a, b] = near(g)
  const order = []
  for (let i = 0; i < 130; i++) {
    run(g, 1, { attack: true, second: { guard: true } })
    if (order.at(-1) !== b.actionId) order.push(b.actionId)
    if (b.followHits === 1) break
  }
  assert.deepEqual(order, ['guard', 'guardHit', 'breakGuard', 'breakJab'])
  for (let i = 0; i < 24 && !a.grabbing; i++) run(g, 1, { x: 1, second: { guard: true } })
  assert.equal(a.grabbing, b)
  assert.equal(b.grabbedBy, a)
  assert.equal(b.fall, 0)
  punch(g)
  assert.equal(a.grabHits, 1)
  run(g, 1, { attack: true })
  run(g, 3)
  assert.equal(a.grabHits, 2)
  assert.ok(a.hitstop > 0)
  const hp = b.hp
  run(g, 1, { lift: true })
  run(g, 14, { second: { guard: true } })
  assert.equal(a.actionId, 'lift')
  assert.equal(a.grabbing, null)
  assert.equal(b.grabbedBy, null)
  assert.ok(b.hp < hp && b.tag === 'fall')
})
test('an unopposed guard break remains grabbable after a full second, from either side', () => {
  for (const side of [0, 1]) {
    const g = duel(),
      pair = near(g),
      a = pair[side],
      b = pair[1 - side]
    b.setAction('guard')
    b.takeHit({ dmg: 20, pressure: 200 }, a, engineWorld(g))
    run(g, 74)
    assert.equal(b.actionId, 'breakGuard')
    assert.equal(b.followHits, 0)
    for (let i = 0; i < 16 && !a.grabbing; i++) run(g, 1, side ? { second: { x: -1 } } : { x: 1 })
    assert.equal(a.grabbing, b)
    assert.equal(b.grabbedBy, a)
  }
})
test('a follow-up jab replaces the remaining guard break with only 18 active frames', () => {
  const g = duel(),
    [a, b] = near(g)
  b.setAction('guard')
  b.takeHit({ dmg: 20, pressure: 200 }, a, engineWorld(g))
  run(g, 15)
  for (let i = 0; i < 8 && !b.followHits; i++) run(g, 1, { attack: true })
  assert.equal(b.followHits, 1)
  assert.equal(b.hitstop, 2)
  run(g, 2 + 17)
  assert.equal(b.actionId, 'breakJab')
  run(g, 1)
  assert.equal(b.actionId, 'stand')
  assert.equal(b.pressure, 0)
  assert.equal(b.broken, 0)
})
test('held attack is one punch, third tap drops rather than throws, low MP preserves grip', () => {
  const { g, a, b } = grip()
  run(g, 24, { attack: true })
  assert.equal(a.grabHits, 1)
  run(g, 1)
  punch(g)
  a.mp = 0
  run(g, 1, { ult: true })
  assert.equal(a.grabHits, 2)
  assert.equal(a.grabbing, b)
  run(g, 1, { attack: true })
  run(g, 5)
  assert.equal(b.grabbedBy, null)
  assert.equal(a.grabbing, null)
  assert.equal(b.tag, 'fall')
  assert.ok(Math.abs(b.vx) < 3)
  run(g, 15)
  assert.equal(b.tag, 'lying')
})
test('ordinary dizzy resets on wake, permits one jab and grab from either side', () => {
  for (const side of [0, 1]) {
    const g = duel()
    const pair = near(g)
    const a = pair[side],
      b = pair[1 - side]
    const act = (input) => run(g, 1, side ? { second: input } : input)
    b.fall = 165
    b.setAction('dizzy')
    run(g, 21)
    assert.equal(b.tag, 'stand')
    assert.equal(b.fall, 0)
    b.fall = 165
    b.setAction('dizzy')
    act({ attack: true })
    run(g, 4)
    assert.equal(b.actionId, 'breakJab')
    for (let i = 0; i < 20 && !a.grabbing; i++) act({ x: side ? -1 : 1 })
    assert.equal(a.grabbing, b)
    act({ attack: true })
    run(g, 19)
    act({ attack: true })
    run(g, 19)
    assert.equal(a.grabHits, 2)
    act({ skill: true })
    run(g, 10)
    assert.equal(a.grabbing, null)
    assert.equal(b.grabbedBy, null)
    assert.equal(a.actionId, 'skill')
  }
})
test('a buffered ground slam costs no MP before landing and clears on interruption', () => {
  const g = duel(4),
    [a, b] = engineWorld(g).fighters
  run(g, 1, { jump: true })
  run(g, 8)
  run(g, 1, { slam: true })
  assert.equal(a.buffer.key, 'slam')
  assert.equal(a.mp, a.maxmp)
  a.takeHit({ dmg: 10 }, b, engineWorld(g))
  run(g, 90)
  assert.equal(a.mp, a.maxmp)
  assert.ok(!a.buffer)
})
test('grip clears on timeout, KO or interruption', () => {
  for (const mode of ['timeout', 'interrupt', 'ko']) {
    const { g, a, b } = grip()
    if (mode === 'timeout') run(g, 301)
    if (mode === 'interrupt') a.takeHit({ dmg: 35 }, b, engineWorld(g))
    if (mode === 'ko') {
      b.hp = 1
      punch(g)
      assert.ok(b.ko)
    }
    assert.equal(a.grabbing, null)
    assert.equal(b.grabbedBy, null)
    assert.notEqual(b.actionId, 'grabbed')
  }
})
test('all specials connect after two grab punches', () => {
  for (const [id, list] of arts.entries())
    for (const art of list) {
      const { g, a, b } = grip(id)
      punch(g)
      punch(g)
      const hp = b.hp
      run(g, 1, { [art.key]: true })
      assert.equal(a.actionId, art.key)
      run(g, 54, { second: { guard: true } })
      assert.ok(b.hp < hp, art.name)
    }
})
test('jump + special on the same tick, apex or final descent never loses the cast', () => {
  for (const [id, list] of arts.entries())
    for (const art of list)
      for (const delay of [0, 15, 34]) {
        const g = duel(id),
          [a] = engineWorld(g).fighters
        run(g, delay, { jump: true })
        run(g, 1, { jump: !delay, [art.key]: true })
        assert.ok(a.y > 0)
        if (!delay) run(g, 1)
        if (a.actions[art.key].needGround) assert.equal(a.mp, a.maxmp)
        else assert.equal(a.actionId, art.key, art.name)
        let releases = 0
        for (let t = 0; t < 125; t++) {
          if (a.actionId === art.key && a.fi === 1 && a.enter) releases++
          run(g, 1)
        }
        assert.equal(releases, 1, art.name + ' delay ' + delay)
        assert.equal(a.y, 0)
        assert.equal(a.actionId, 'stand')
      }
})
test('air projectile descends toward the opponent, kick buffers a special, no extra MP on hold', () => {
  const g = duel(6),
    [a, b] = engineWorld(g).fighters
  run(g, 1, { jump: true })
  run(g, 10)
  run(g, 8, { skill: true })
  const p = engineWorld(g).projs[0]
  assert.ok(p.vy < 0 && p.y > 95)
  run(g, 45, { skill: true })
  assert.ok(b.hp < b.maxhp)
  assert.ok(a.mp >= a.maxmp - 100)
  const g2 = duel(),
    [q] = engineWorld(g2).fighters
  run(g2, 1, { jump: true })
  run(g2, 3, { attack: true })
  run(g2, 1, { lift: true })
  run(g2, 8)
  assert.equal(q.actionId, 'lift')
  assert.ok(q.y > 0)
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
    } else if (key === 'attack') assert.equal(a.tag, 'sleep')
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
test('all fighters keep the same stats across opponents, sides, CPU levels and local play', () => {
  assert.equal(roster.length, models.length)
  const stats = (f) => [f.maxhp, f.def.force, f.maxmp, f.def.runSpeed]
  for (const id of roster.keys()) {
    const human = engineWorld(match(id, (id + 1) % roster.length)).fighters[0]
    const reference = [1500, 1, 600, 240 / 37]
    assert.deepEqual(stats(human), reference)
    assert.ok(
      reference.every((v) => Number.isFinite(v) && v > 0),
      roster[id].name,
    )
    for (const level of [1, 2, 3, 4]) {
      const g = match((id + level) % roster.length, id, false, 7, false, false, level)
      const cpu = engineWorld(g).fighters[1]
      assert.ok(!cpu.human)
      assert.deepEqual(stats(cpu), reference)
    }
    const mirror = engineWorld(match(id, id, false, 42, false, true))
    for (const f of mirror.fighters) assert.deepEqual(stats(f), reference)
  }
})
test('every special declares values and variants share a family, with stable unlock grades', () => {
  assert.equal(arts.flat().length, 65)
  for (const x of arts.flat()) {
    assert.ok(
      x.priority >= 1 &&
        x.priority <= 4 &&
        (x.effect === 'copy' ? x.pressure === 0 : x.pressure > 0) &&
        x.armor >= 0,
    )
    assert.ok(x.reflect >= 0 && x.reflect <= 3 && x.resistance >= 0 && x.resistance <= 3)
  }
  for (const [i, j] of [
    [0, 3],
    [0, 13],
    [6, 12],
    [14, 15],
  ])
    assert.equal(models[i].family, models[j].family)
  assert.deepEqual(
    roster.map((_, id) => rank(id)),
    ['A', 'SS', 'S', 'A', 'A', 'S', 'SS', 'A', 'S', 'A', 'A', 'SS', 'SS', 'A', 'S', 'S', 'B', 'B', 'SS', 'B'],
  )
})
test('follow mode reads no video and optional triple mode requires all four actions on the correct video', async () => {
  const bvid = 'BV17x411w7KC'
  for (let mask = 0; mask < 16; mask++) {
    let queried = false
    const api = {
      getAuthorRelation: async () => ({
        status: 'ok',
        data: { isFollowing: !!(mask & 1) },
      }),
      getVideoUserActions: async () => {
        queried = true
        return {
          status: 'ok',
          items: [
            {
              status: 'ok',
              bvid,
              liked: !!(mask & 2),
              coinCount: mask & 4 ? 1 : 0,
              favorited: !!(mask & 8),
            },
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
    await verify({
      getAuthorRelation: async () => ({
        status: 'ok',
        data: { isFollowing: 'false' },
      }),
    }),
    '',
  )
})
test('troops are capped per side, limited to human vs CPU and never replace a captain', () => {
  const plan = {
    seconds: 90,
    teams: [
      [7, -1, 2],
      [0, 2, 6],
    ],
  }
  const g = match(0, 1, false, 32, false, false, 2, plan)
  assert.deepEqual(g.plan.teams, [
    [7, 0, 2],
    [0, 2, 6],
  ])
  assert.equal(g.time, 90)
  assert.equal(g.fighters.length, 14)
  assert.deepEqual(g.reserves, [
    [3, 0, 0],
    [0, 0, 2],
  ])
  assert.equal(match(0, 1, false, 32, false, true, 2, plan).fighters.length, 2)
  assert.equal(match(0, 1, true, 32, false, false, 2, plan).fighters.length, 4)
  const w = engineWorld(g)
  w.fighters[1].killBy(w.fighters[0], w)
  run(g, 2)
  assert.equal(g.winner, 0)
  assert.ok(g.end && g.fighters.at(-1).hp > 0)
})
test('all three troops join combat, fire arrows and finish at the selected clock', () => {
  for (const n of [1, 2]) {
    const g = match(0, 1, false, 32, false, false, 2, {
      seconds: 30,
      teams: Array(2).fill([n, n, n]),
    })
    assert.equal(g.fighters.length, 2 + 6 * n)
    let arrows = false
    for (let i = 0; i < 1860 && !g.end; i++) {
      run(g, 1)
      arrows ||= g.shots.some((s) => s.art === 'arrow')
    }
    assert.ok(arrows && g.end)
    for (const role of ['infantry', 'archer', 'cavalry'])
      assert.ok(
        g.fighters.some((f) => f.role === role && f.damage > 0),
        role,
      )
    assert.ok(g.time <= 30)
  }
})
test('soldiers ignore a friendly hitbox and separate from overlapping allies', () => {
  const g = match(0, 1, false, 32, false, false, 2, {
    teams: [
      [2, 0, 0],
      [0, 0, 0],
    ],
  })
  const w = engineWorld(g),
    [a, b, c, d] = w.fighters
  b.x = w.width - 25
  for (const f of [c, d]) {
    f.ai = null
    f.x = a.x + 38
    f.z = a.z
  }
  run(g, 9, { attack: true })
  assert.ok(c.z !== d.z)
  assert.equal(g.fighters[0].damage, 0)
  assert.equal(c.hp, g.fighters[2].max)
  assert.equal(d.hp, g.fighters[3].max)
})
test('reserves replace losses of the same type exactly once each and exhaust', () => {
  const g = match(0, 1, false, 32, false, false, 2, {
    map: 3,
    teams: [
      [99, 99, 99],
      [0, 0, 0],
    ],
  })
  const w = engineWorld(g)
  assert.deepEqual(g.plan.teams[0], [10, 4, 10])
  w.fighters[1].ai = null
  let count = 0
  for (const n of [10, 10, 4]) {
    const active = w.fighters.slice(2).filter((f) => !f.ko)
    assert.equal(active.length, n)
    count += n
    for (const f of active) f.killBy(w.fighters[1], w)
    run(g, 80)
    assert.ok(g.fighters.slice(2).every((f) => !f.hp))
    run(g, 45)
    assert.equal(g.fighters.length, 12)
    assert.ok(w.fighters.every((f) => f.world === w))
  }
  assert.equal(count, 24)
  assert.deepEqual(g.reserves[0], [0, 0, 0])
  assert.equal(g.fighters.filter((f) => f.hp).length, 2)
})
test('a mixed squad pressures an idle captain much more than one soldier without constant hitstop', () => {
  function pressure(row) {
    const g = match(0, 1, false, 1, false, false, 2, {
      map: 3,
      teams: [[0, 0, 0], row],
    })
    const w = engineWorld(g)
    w.fighters[1].ai = null
    let stopped = 0
    for (let i = 0; i < 1200 && !g.end; i++) {
      step(g, 1 / 60)
      if (w.fighters[0].hitstop) stopped++
    }
    assert.ok(stopped < g.tick * 0.25)
    return g.fighters[0].max - g.fighters[0].hp
  }
  const single = pressure([1, 0, 0])
  const mob = pressure([4, 2, 4])
  assert.ok(single > 0 && mob > 2 * single && mob > 950)
})
test('Fighters keep distinct attacks, mobility and guard counters', () => {
  const white = duel(6)
  run(white, 8, { skill: true })
  assert.equal(engineWorld(white).projs[0].hits, 6)
  const tail = arts[6].find((x) => x.key === 'slam')
  assert.deepEqual([tail.range, tail.reflect, tail.armor], [132, 2, 6])
  const twins = duel(11)
  run(twins, 8, { skill: true })
  assert.equal(engineWorld(twins).projs[0].homing, 0.55)
  const dash = arts[11].find((x) => x.key === 'slam')
  assert.equal(dash.priority, 3)
  const baby = duel(12)
  const [small, enemy] = engineWorld(baby).fighters
  enemy.x = small.x + 200
  run(baby, 16, { ult: true })
  assert.ok(enemy.hp < enemy.maxhp && enemy.tag === 'fall')
  const muse = duel(18)
  const [artist] = engineWorld(muse).fighters
  run(muse, 1, { skill: true })
  assert.equal(artist.mp, artist.maxmp - 96)
  assert.equal(arts[18].find((x) => x.key === 'lift').reflect, 2)
})
test('Claude summons two independent full-power casters with reduced HP and no recursion', () => {
  const g = match(1, 0, false, 42, false, true)
  const w = engineWorld(g)
  const [a, b] = w.fighters
  const used = new Set()
  for (let i = 0; i < 900; i++) {
    step(g, 1 / 60, { lift: i === 0 || i === 63 })
    for (const f of w.fighters.slice(2)) if (f.tag === 'special') used.add(f.actionId)
  }
  assert.deepEqual(used, new Set(['skill', 'slam', 'ult']))
  assert.equal(g.fighters[0].copyCount, 2)
  assert.equal(w.fighters.length, 4)
  assert.equal(a.mp, a.maxmp)
  assert.ok(b.hp < b.maxhp && g.fighters[0].damage > 0)
  for (const c of a.copies) {
    assert.equal(c.team, a.team)
    assert.equal(c.maxhp, Math.round(a.maxhp * 0.15))
    assert.equal(c.maxmp, a.maxmp)
    assert.equal(c.maxsp, a.maxsp)
    assert.ok(c.mp < c.maxmp && !c.ko)
    for (const k of ['force', 'walkSpeed', 'runSpeed', 'zSpeed', 'jumpPower'])
      assert.equal(c.def[k], a.def[k])
    for (const k of ['skill', 'slam', 'ult']) {
      assert.equal(c.actions[k].mp, a.actions[k].mp)
      assert.equal(c.actions[k].priority, a.actions[k].priority)
      assert.deepEqual(
        c.actions[k].frames.map((v) => v.t),
        a.actions[k].frames.map((v) => v.t),
      )
    }
    assert.equal(c.requestAction('lift'), false)
  }
  run(g, 1, { lift: true })
  assert.equal(a.mp, a.maxmp)
  assert.equal(a.actionId, 'stand')
  const [first, other] = a.copies
  first.killBy(b, w)
  run(g, 1)
  assert.equal(g.fighters[0].copyCount, 1)
  assert.equal(g.fighters[1].kills, 0)
  assert.ok(!g.end)
  run(g, 1, { guard: true, z: -1, attack: true })
  assert.equal(a.actionId, 'lift')
  run(g, 18)
  assert.equal(w.fighters.length, 4)
  assert.notEqual(a.copies[0], first)
  assert.equal(a.copies[1], other)
  a.killBy(b, w)
  run(g, 1)
  assert.ok(a.copies.every((c) => c.ko))
  assert.equal(g.winner, 1)
  assert.equal(g.fighters[1].kills, 1)
})
test('mirror summons sync independently on two clients and cannot win a timeout', () => {
  const clients = [0, 1].map(() => match(1, 1, false, 158, false, false, 2, { online: true, map: 3 }))
  for (const g of clients) {
    const w = engineWorld(g)
    for (let i = 0; i < 100; i++) {
      step(g, 1 / 60, {
        players: [{ lift: i === 0 || i === 60 }, { lift: i === 0 || i === 60 }],
      })
    }
    assert.equal(w.fighters.length, 6)
    assert.deepEqual(
      g.fighters.slice(2).map((f) => f.copyOf),
      [0, 1, 0, 1],
    )
    w.fighters[0].hp *= 0.1
    w.fighters[1].hp *= 0.5
    g.time = 0
    step(g, 1 / 60, { players: [{}, {}] })
    assert.equal(g.winner, 1)
  }
  assert.deepEqual(clients[0].fighters, clients[1].fighters)
})
test('an interrupted summon does not create a copy', () => {
  const g = duel(1)
  const w = engineWorld(g)
  const [a, b] = w.fighters
  run(g, 3, { lift: true })
  a.takeHit({ dmg: 45, priority: 3 }, b, w)
  run(g, 60)
  assert.equal(w.fighters.length, 2)
})
test('whale commits the tide at input, loses it on timeout, guard or interruption', () => {
  for (const mode of ['last tick', 'late', 'hit', 'guard', 'blocked pull']) {
    const g = duel(0)
    const [a, b] = near(g)
    run(g, 8, { skill: true, second: { guard: mode === 'blocked pull' } })
    if (mode === 'blocked pull') {
      assert.equal(g.fighters[0].finisher, 0)
      continue
    }
    assert.equal(g.fighters[0].finisher.key, 'ult')
    run(g, 55)
    if (mode === 'hit') a.takeHit({ dmg: 12 }, b, engineWorld(g))
    run(g, mode === 'late' ? 66 : 63)
    const hp = b.hp
    run(g, 16, { ult: true, second: { guard: mode === 'guard' } })
    const factor = mode === 'last tick' ? 2 : 1
    const damage = Math.round(210 * factor * a.def.force)
    assert.equal(hp - b.hp, mode === 'guard' ? Math.ceil(damage / 10) : damage, mode)
    assert.equal(
      g.fx.some((e) => e.finisher === '怒潮'),
      factor === 2,
    )
    assert.equal(g.fighters[0].finisher, 0)
  }
})
test('Gemini needs two unblocked hits on the same opponent and must cash out with the dash', () => {
  const g = duel(11)
  const [a, b] = near(g)
  run(g, 1, { skill: true })
  while (g.tick < 30 && b.hp === b.maxhp) run(g, 1)
  assert.ok(b.hp < b.maxhp)
  assert.equal(g.fighters[0].finisher, 0)
  run(g, 50)
  assert.equal(g.fighters[0].finisher.key, 'slam')
  const hp = b.hp
  b.x = a.x + 260
  b.z = 80
  b.facing = -1
  run(g, 10, { slam: true })
  assert.ok(a.x > b.x && a.facing === -1 && a.z === b.z)
  assert.equal(hp - b.hp, Math.round(Math.round(81 * 2.5) * a.def.force))
  assert.ok(g.fx.some((e) => e.finisher === '追星'))
  assert.equal(g.fighters[0].finisher, 0)
})
test('dragon impact uses distance and landing, with a fourfold point-blank dive for the small dragon', () => {
  for (const id of [6, 12])
    for (const [jump, dist] of [
      [true, 60],
      [true, 112],
      [true, 135],
      [false, 60],
    ]) {
      const g = duel(id)
      const [a, b] = near(g)
      b.x = a.x + dist
      run(g, 1, { jump, ult: true })
      for (let i = 0; i < 90 && b.hp === b.maxhp; i++) run(g, 1)
      const factor = dist > (id === 12 ? 122 : 82) ? 1 : (id === 12 ? 2 : 1) * (jump ? 2 : 1)
      assert.equal(b.maxhp - b.hp, Math.round((id === 6 ? 145 : 210) * a.def.force * factor))
      assert.equal(
        g.fx.some((e) => e.finisher === (id === 6 ? '震心' : '炸场')),
        factor > 1,
      )
    }
})
test('white dragon sends two piercing waves past the impact radius regardless of facing', () => {
  for (const dir of [-1, 1]) {
    const g = duel(6)
    const [a, b] = near(g)
    a.x = engineWorld(g).width / 2
    b.x = a.x + dir * 299
    run(g, 15, { ult: true })
    assert.deepEqual(
      g.shots.map((p) => p.dir),
      [-1, 1],
    )
    assert.ok(engineWorld(g).projs.every((p) => p.hits === 6 && p.art === 'frost' && p.resistance === 3))
    assert.equal(b.hp, b.maxhp)
    run(g, 30)
    assert.equal(b.maxhp - b.hp, Math.round(72 * a.def.force))
  }
})
test('Muse freezes a nearby subject then exposes it once on the first shutter', () => {
  const g = duel(18)
  const [a, b] = near(g)
  const start = a.x
  run(g, 46, { lift: true })
  assert.ok(a.x < start && b.status.freeze > 0 && b.tag === 'sleep')
  assert.ok(g.fx.some((e) => e.kind === 'focus'))
  run(g, 26, { ult: true })
  assert.equal(b.status.freeze, 0)
  const payoffs = g.fx.filter((e) => e.kind === 'payoff')
  assert.equal(payoffs.length, 1)
  assert.equal(payoffs[0].label, '显影')
  assert.equal(payoffs[0].text, String(Math.round(62 * 3 * a.def.force)))
})
test('Grok gets triple base power only for the first five reflection frames', () => {
  for (const timing of [10, 11, 12, 13, 14, 15]) {
    const { g, a, b } = incomingWave(6, 'lift', timing)
    run(g, 21 - timing)
    const perfect = timing >= 11
    assert.ok(g.shots[0].reflected)
    assert.equal(g.shots[0].perfect, perfect)
    run(g, 26)
    assert.equal(b.maxhp - b.hp, Math.round((perfect ? 150 : 50) * a.def.force))
    assert.equal(a.hp, a.maxhp)
  }
})
test('all 65 demo windups match their first release, then fade and loop', () => {
  for (const [id, list] of arts.entries())
    for (const entry of list) {
      const demo = rehearsal(id, (id + 1) % 20, entry)
      const wind = engineWorld(demo.game).fighters[0].action.frames[0].t
      run(demo.game, wind - 1)
      const warning = demo.game.cues[0]
      assert.ok(reachLabel(id, entry.effect), entry.name)
      assert.equal(warning.charge, 1, entry.name)
      const geometry = ({ charge, tick, altitude, ...rest }) => rest
      run(demo.game, 1)
      const g = demo.game
      assert.equal(g.cues[0].charge, null)
      assert.deepEqual(geometry(g.cues[0]), geometry(warning), entry.name)
      if (warning.summon) {
        assert.ok(Math.abs(g.fighters[2].x - warning.x) < 1e-6)
        assert.ok(Math.abs(g.fighters[2].z - warning.z) < 1e-6)
      } else if (warning.flight) {
        assert.ok(Number.isFinite(warning.flight.dx) && warning.flight.dx > 0)
        assert.equal(g.shots.length, warning.flight.dz ? 3 : 1)
      } else {
        assert.ok(warning.right > warning.left && warning.bottom > warning.top)
        assert.ok(warning.left >= 0 && warning.right <= g.width)
      }
      demo.update(0.45)
      const peak = g.tick
      if (warning.flight) assert.ok(g.shots[0]?.trail.length > 1, entry.name)
      else assert.equal(g.cues[0].charge, null)
      demo.update(0.42)
      assert.equal(g.tick, peak)
      demo.update(2.2)
      assert.equal(g.cues.filter((c) => c.slot === 0).length, 0)
      if (!warning.summon) assert.ok(g.fighters[0].damage > 0, entry.name)
      demo.update(0.6)
      assert.notEqual(demo.game, g)
      assert.equal(demo.game.tick, 1)
    }
})
test('mirrored strike footprints include the boundary but miss beyond either axis', () => {
  for (const dir of [-1, 1])
    for (const [dx, dz, inside] of [
      [155, 19, true],
      [155.1, 19, false],
      [155, 19.1, false],
    ]) {
      const g = duel(17)
      const [f, target] = engineWorld(g).fighters
      f.x = 280
      f.facing = dir
      target.x = dir === 1 ? 510 : 45
      run(g, 1, { skill: true })
      run(g, f.action.frames[0].t - 1)
      const cue = g.cues[0]
      assert.equal(cue.dir, dir)
      assert.ok(Math.abs((cue.tip - cue.x) / 1.62 - 85 * dir) < 1e-6)
      target.x = cue.x / 1.62 + dir * dx
      target.z = f.z + dz
      run(g, 1)
      assert.equal(target.hp < target.maxhp, inside)
    }
})
test('interruption clears the warning and Claude coauthor bursts mark each copy independently', () => {
  const g = duel(1)
  const w = engineWorld(g),
    [a, b] = w.fighters
  run(g, 1, { lift: true })
  assert.ok(g.cues[0].summon)
  a.takeHit({ dmg: 18, brk: 4 }, b, w)
  run(g, 1)
  assert.equal(g.cues.length, 0)
  run(g, 36)
  a.mp = a.maxmp
  w.summon(a)
  run(g, 1, { ult: true })
  assert.deepEqual(
    g.cues.map((c) => c.slot),
    [0, 2],
  )
  run(g, 13)
  assert.deepEqual(
    g.cues.filter((c) => c.effect === 'fire').map((c) => c.slot),
    [0, 2],
  )
})
test('two overlapping reflection windows cannot trap a crescent in endless hitstop', () => {
  for (const seed of [23341, 26344]) {
    const g = match(6, 18, false, seed, false, false, 4)
    const [a, b] = engineWorld(g).fighters
    a.human = false
    a.ai = new b.ai.constructor(a, 4)
    let reflections = 0
    for (let t = 0; t < 36000 && !g.end; t++) {
      step(g, 1 / 60, {})
      reflections += g.fx.filter((e) => e.kind === 'reflect' && e.ttl === e.dur).length
    }
    assert.ok(reflections > 0)
    assert.ok(g.end, 'stalled AI duel ' + seed)
  }
})
function expertScenario(human, cpu, distance, level = 4) {
  const g = match(human, cpu, false, 50, false, false, level, { map: 3 })
  const [p, f] = engineWorld(g).fighters
  p.x = 420
  f.x = p.x + distance
  return { g, p, f }
}
test('expert waits for the windup then rolls through both Gemini strikes or all three Muse volleys', () => {
  for (const [hero, delay] of [
    [11, 6],
    [18, 11],
  ]) {
    const { g, p, f } = expertScenario(hero, 4, 220)
    run(g, delay, { ult: true })
    assert.equal(f.tag, 'guard')
    run(g, 1)
    assert.equal(f.tag, 'roll')
    // The SP pulse can land on the roll's first frame.
    assert.equal(f.sp, delay === 11 ? 266.5 : 264)
    run(g, 58)
    assert.equal(f.hp, f.maxhp)
    assert.ok(p.hp < p.maxhp)
  }
})
test('expert avoids the edge of a locked lens even with a wall behind her', () => {
  const { g, p, f } = expertScenario(18, 4, 218)
  f.x = f.world.width - 32
  p.x = f.x - 218
  const origin = f.x
  run(g, 35, { ult: true })
  assert.ok(origin - f.x > 142)
  assert.equal(f.hp, f.maxhp)
})
test('expert reads a volley early enough to parry, or rolls when a parry is unavailable', () => {
  for (const cpu of [4, 8]) {
    const { g, f } = expertScenario(18, cpu, 190)
    const moves = new Set()
    for (let i = 0; i < 35; i++) {
      run(g, 1, { skill: i === 0 })
      moves.add(f.actionId)
    }
    assert.ok(moves.has(cpu === 4 ? 'lift' : 'rollGround'))
    assert.equal(f.hp, f.maxhp)
  }
})
test('Muse converts a confirmed jab to flash and exposure, white dragon uses the aerial slam', () => {
  for (const cpu of [18, 6]) {
    const { g, f, p } = expertScenario(0, cpu, 50)
    run(g, 1)
    assert.equal(f.actionId, 'attack1')
    run(g, 16)
    assert.equal(f.actionId, 'lift')
    run(g, 58)
    if (cpu === 18) {
      assert.equal(f.actionId, 'ult')
      assert.ok(g.fx.some((e) => e.finisher === '显影'))
    } else assert.equal(f.combo, 3)
    assert.ok(p.hp < p.maxhp - 120)
  }
})
test('white dragon only attempts a second ice wave when it can arrive before thaw', () => {
  for (const remaining of [12, 48]) {
    const { g, p, f } = expertScenario(0, 6, 185)
    p.setAction('sleep')
    p.status.freeze = remaining
    f.ai.wait = 80
    run(g, 1)
    if (remaining === 12) assert.equal(f.mp, f.maxmp)
    else {
      assert.equal(f.actionId, 'skill')
      run(g, 24)
      assert.ok(g.fx.some((e) => e.finisher === '碎冰'))
    }
  }
})
test('expert Gemini turns a held guard into a cross-up and punishes a jab with mirror claws', () => {
  for (const [key, distance, move, damage] of [
    ['guard', 200, 'ult', 172],
    ['attack', 72, 'lift', 204],
  ]) {
    const { g, f, p } = expertScenario(0, 11, distance)
    run(g, move === 'ult' ? 52 : 3, { [key]: true })
    assert.equal(f.actionId, move)
    run(g, 30, { [key]: true })
    assert.equal(p.maxhp - p.hp, damage)
  }
})
