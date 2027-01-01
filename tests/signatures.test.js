import { arts } from '../src/arts.js'
import { skillEffects, sigil, comet, shotBody, demoHint } from '../src/telegraph.js'
import { pen } from '../src/paint.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { match, step, roster } from '../src/combat.js'
import { engineWorld } from '../src/duel.js'
import { tips } from '../src/finishers.js'

function duel(id, distance = 68) {
  const g = match(id, 4, false, 31, false, true, 2, { map: 3 })
  const w = engineWorld(g)
  const [a, b] = w.fighters
  a.x = 180
  b.x = a.x + distance
  const events = new Set()
  const run = (ticks, input = {}) => {
    for (let i = 0; i < ticks; i++) {
      step(g, 1 / 60, typeof input === 'function' ? input(i) : input)
      for (const e of g.fx) events.add(e)
    }
  }
  const hits = (title) => [...events].filter((e) => e.kind === 'hit' && e.finisher === title)
  return { a, b, g, w, run, hits, events }
}
test('all fighters have individual instructions and a reachable signature move', () => {
  assert.equal(new Set(Object.values(tips)).size, roster.length)
  for (const id of roster.keys()) assert.ok(tips[id])
})
test('whale catches a wider lane and sweeps distant targets with the tide', () => {
  const { a, b, run, g } = duel(0, 210)
  b.z = a.z + 50
  run(9, { skill: true })
  assert.equal(b.maxhp - b.hp, Math.round(96 * a.def.force))
  assert.equal(g.fighters[0].finisher.key, 'ult')
  const far = duel(0, 340)
  far.run(16, { ult: true })
  assert.equal(far.b.maxhp - far.b.hp, Math.round(210 * far.a.def.force))
})
test('surf and stamp survive a jab during startup but still lose HP', () => {
  for (const [id, tick] of [
    [0, 5],
    [13, 8],
  ]) {
    const { a, b, w, run } = duel(id, 95)
    run(tick, { skill: true })
    a.takeHit({ dmg: 10, priority: 1 }, b, w)
    assert.equal(a.actionId, 'skill')
    assert.ok(a.hp < a.maxhp)
    run(20)
    assert.ok(b.hp < b.maxhp)
  }
})
test('Claude can hit at the new page edge and block the next weak hit', () => {
  const { a, b, run, w } = duel(1, 95)
  run(9, { skill: true })
  assert.equal(b.maxhp - b.hp, Math.round(42 * a.def.force))
  assert.equal(a.status.shield, 40)
  a.takeHit({ dmg: 34 }, b, w)
  assert.equal(a.hp, a.maxhp)
  assert.equal(a.status.shield, 40 - Math.round(34 * b.def.force))
})
test('Claude casts one independent starburst at each surviving copy without spending their MP', () => {
  const { a, b, w, run, hits } = duel(1, 600)
  run(120, (i) => ({ lift: i === 0 || i === 60 }))
  assert.equal(w.fighters.length, 4)
  for (const c of a.copies) {
    c.setAction('stand')
    c.vx = c.vy = c.vz = c.y = 0
    c.ai = null
    c.human = true
    c.x = b.x - 215
    c.z = b.z
    c.mp = c.maxmp
  }
  a.mp = a.maxmp
  run(16, { ult: true })
  assert.equal(hits('合著').length, 2)
  assert.equal(+hits('合著')[0].text, Math.round(110 * a.def.force))
  assert.equal(a.status.shield, 80)
  for (const c of a.copies) assert.equal(c.mp, c.maxmp)
  assert.equal(a.mp >= a.maxmp - 400, true)
  assert.ok(b.hp < b.maxhp)
})
test('Qwen pays for three extensions to shoot exactly one cannon', () => {
  const { a, run, hits } = duel(2)
  run(125, (i) => ({ skill: i === 0, attack: a.fi === 4 && a.ft === 5 }))
  assert.equal(a.mem.extra, 3)
  assert.equal(hits('终问').length, 1)
})
test('winter whale bursts a sleeping opponent and does not reapply sleep', () => {
  const { a, b, run, hits } = duel(3)
  assert.equal(a.actions.ult.mp, 260)
  assert.equal(a.actions.ult.frames[1].reflect.power, 2)
  run(86, (i) => ({ skill: i === 0, ult: i === 61 }))
  assert.equal(hits('梦碎').length, 1)
  assert.equal(+hits('梦碎')[0].text, Math.round(588 * a.def.force))
  assert.equal(b.status.freeze, 0)
})
test('small dragon can afford two slams from full mana, with reflection only on impact', () => {
  const { a, run } = duel(12, 315)
  const action = a.actions.ult
  assert.deepEqual([a.actions.skill.mp, action.mp], [70, 260])
  assert.deepEqual(
    action.frames.map((f) => f.reflect?.power ?? 0),
    [0, 3, 0],
  )
  run(1, { ult: true })
  run(74)
  assert.ok(a.mp >= action.mp && a.mp < a.maxmp)
  run(1, { ult: true })
  assert.equal(a.actionId, 'ult')
})
test('Grok catches the outer lane with both swings and cracks a fresh guard with slam', () => {
  const { a, b, run } = duel(4, 126)
  b.z = a.z + 31
  run(36, { skill: true })
  assert.equal(b.maxhp - b.hp, Math.round(31 * a.def.force) + Math.round(38 * a.def.force))
  const guarded = duel(4, 95)
  guarded.run(16, { slam: true, second: { guard: true } })
  assert.equal(guarded.b.actionId, 'guard')
  guarded.run(1, { second: { guard: true } })
  assert.equal(guarded.b.actionId, 'breakGuard')
})
test('four fissures advance over time without double-hitting the overlap', () => {
  for (const [distance, first] of [
    [73, 13],
    [172, 21],
    [250, 25],
    [290, null],
  ]) {
    const { a, b, g, run } = duel(4, distance)
    const centers = new Set()
    let contact = null
    for (let frame = 1; frame <= 34; frame++) {
      run(1, { slam: frame === 1 })
      if (b.hp < b.maxhp) contact ??= frame
      for (const c of g.cues) if (c.charge === null) centers.add(Math.round((c.x - g.fighters[0].x) / 1.62))
    }
    assert.deepEqual([...centers], [35, 105, 175, 245])
    assert.equal(contact, first)
    assert.equal(a.combo, first ? 1 : 0)
  }
})
test('a planted fox brand breaks sustained guard on its third pulse and expires', () => {
  const { g, b, run } = duel(5, 72)
  run(13, { slam: true, second: { guard: true } })
  assert.equal(g.fields[0].kind, 'brand')
  const x = g.fields[0].x
  run(53, { x: -1, second: { guard: true } })
  assert.equal(g.fields[0].x, x)
  assert.equal(g.fields[0].left, 1)
  assert.ok(!b.broken)
  run(1, { second: { guard: true } })
  assert.ok(b.broken)
  assert.equal(g.fields.length, 0)
})
test('sweeping tail releases a separate deflectable crescent past melee reach', () => {
  const { a, b, g, run } = duel(6, 235)
  run(7, { slam: true })
  assert.equal(g.shots[0].art, 'crescent')
  assert.equal(b.hp, b.maxhp)
  run(13)
  assert.ok(b.hp < b.maxhp)
  assert.ok(g.shots[0].x > g.fighters[0].x + 132 * 1.62)
  assert.equal(a.combo, 1)
})
test('fire punch moves along the three strikes but hits a fighter just once', () => {
  const { a, b, run } = duel(9, 145)
  const x = a.x
  run(30, { skill: true })
  assert.ok(a.x > x + 150)
  assert.equal(b.maxhp - b.hp, 54)
  assert.equal(a.combo, 1)
})
test('cyclone pulls across depth, then launches both fighters on the fourth hit', () => {
  const { a, b, run } = duel(14, 112)
  b.z = a.z + 25
  run(23, { ult: true })
  assert.ok(Math.abs(b.z - a.z) < 6)
  run(17)
  assert.equal(a.combo, 4)
  assert.ok(a.y > 0 && b.vy > 0)
})
test('rolling snowball grows with distance and cracks guard only from afar', () => {
  for (const d of [75, 344]) {
    const { b, g, w, run } = duel(19, d)
    run(8, { slam: true, second: { guard: true } })
    const r = g.shots[0].radius
    run(14, { second: { guard: true } })
    assert.ok(g.shots[0].radius > r)
    assert.equal(g.shots[0].radius, w.projs[0].r * 1.62)
    run(28, { second: { guard: true } })
    assert.equal(!!b.broken, d > 300)
  }
})
test('GLM foxfire ignites only branded targets on return', () => {
  const { run, hits } = duel(5)
  run(23, { skill: true })
  assert.equal(hits('狐焰').length, 0)
  run(51)
  assert.equal(hits('狐焰').length, 1)
  const other = duel(5)
  other.b.z = 92
  other.run(28, { skill: true })
  other.b.z = other.a.z
  other.run(45)
  assert.equal(other.hits('狐焰').length, 0)
})
test('ERNIE spends the remaining barrier on one wheel strike', () => {
  const { a, b, run, hits } = duel(7)
  run(155, { ult: true })
  const shield = a.status.shield
  assert.ok(shield > 0)
  b.x = a.x + 120
  run(8, { skill: true })
  assert.equal(a.status.shield, 0)
  assert.equal(+hits('盾撞')[0].text, Math.round((44 + 2 * shield) * a.def.force))
})
test('Kimi moonlight reaches beyond the old radius, with a distance bonus', () => {
  const { run, hits } = duel(8, 480)
  run(50, { ult: true })
  assert.equal(hits('远月').length, 4)
  const close = duel(8)
  close.run(15, { ult: true })
  assert.equal(close.hits('远月').length, 0)
})
test('Seed confirms the last punch and refunds mana once', () => {
  const { a, run, hits } = duel(9)
  run(80, { ult: true })
  assert.equal(hits('爆拳').length, 1)
  assert.ok(a.mp >= a.maxmp - 345 + 55)
})
test('MiniMax pulls from another lane and detonates the crowd', () => {
  const { a, b, run, hits } = duel(10, 470)
  b.z = 95
  run(15, { ult: true })
  assert.ok(Math.abs(a.x - b.x) < 180 && Math.abs(a.z - b.z) < 10)
  run(24)
  assert.equal(hits('共鸣').length, 1)
})
test('the work badge only multiplies the final hit of the express', () => {
  const { a, b, g, run, hits } = duel(13, 108)
  run(62, { skill: true })
  assert.equal(b.maxhp - b.hp, Math.round(86 * a.def.force))
  assert.equal(g.fighters[0].finisher.key, 'ult')
  run(42, { ult: true })
  assert.equal(hits('下班').length, 1)
  assert.equal(+hits('下班')[0].text, Math.round(4 * 130 * a.def.force))
})
test('a delayed stamp catches a roll after invulnerability without re-hitting the first impact', () => {
  const { a, b, run, g } = duel(13, 134)
  b.invul = 20
  run(18, { skill: true })
  assert.equal(b.hp, b.maxhp)
  run(18)
  assert.equal(b.maxhp - b.hp, Math.round(86 * a.def.force))
  assert.equal(g.fighters[0].finisher.key, 'ult')
})
test('the express finisher hits an opponent crossed at point blank but never someone behind its start', () => {
  const { a, b, run, hits } = duel(13, 39)
  run(62, { skill: true })
  b.x = a.x + 36
  run(42, { ult: true })
  assert.equal(hits('下班').length, 1)
  const miss = duel(13, -90)
  miss.run(42, { ult: true, x: 1 })
  assert.equal(miss.b.hp, miss.b.maxhp)
})
test('tech rabbit dives from the air and gains a much larger radius', () => {
  const { run, hits } = duel(14, 162)
  run(60, (i) => ({ jump: i === 0, slam: i === 12 }))
  assert.equal(hits('雷降').length, 1)
})
test('maid tea restores allies, grants shields and never heals an enemy', () => {
  const { a, b, w, run } = duel(15, 350)
  const ally = new a.constructor(a.def, { team: a.team, human: true, playerIdx: 2, difficulty: 2 })
  ally.hp = 300
  ally.x = 350
  ally.slot = 2
  w.add(ally)
  a.hp = 300
  b.hp = 450
  // Run on the engine directly with the extra teammate.
  a.requestAction('ult')
  for (let i = 0; i < 16; i++) w.update()
  assert.ok(a.hp > 300 && a.status.shield > 0)
  assert.equal(ally.hp, 300 + Math.round(ally.maxhp * 0.2))
  assert.equal(ally.status.shield, 105)
  assert.equal(b.hp, 450)
  assert.equal(b.status.shield, 0)
})
test('LongCat rush covers two sections and respects the stage edge', () => {
  const { a, w, run, hits } = duel(16, 475)
  const x = a.x
  run(41, { ult: true })
  assert.ok(a.x - x >= 500 && a.x <= w.width - 25)
  assert.equal(hits('速递').length, 1)
})
test('Mistral gets the tip reward outside point blank range', () => {
  for (const distance of [49, 145]) {
    const { run, hits } = duel(17, distance)
    run(13, { skill: true })
    assert.equal(hits('锋尖').length, Number(distance === 145))
  }
})
test('Llama avalanche grows at low health', () => {
  const { a, run, hits } = duel(19, 410)
  a.hp = Math.round(a.maxhp * 0.25)
  run(18, { ult: true })
  assert.equal(hits('雪崩').length, 1)
})
test('three delayed pulses break a stationary guard, with warning, room to exit and no fourth strike', () => {
  for (const [id, kind, interval] of [
    [8, 'moon', 24],
    [10, 'echo', 30],
  ]) {
    const { a, b, g, w, run } = duel(id, 320)
    run(7, { slam: true })
    assert.equal(g.fields[0].kind, kind)
    // Isolate the delayed hits from Kimi's opening volley.
    w.projs.length = 0
    const zone = w.fields.get(a)
    a.hitstop = 2 * interval
    b.x = zone.x + 50
    b.z = zone.z
    b.facing = -1
    const guard = { second: { guard: true } }
    run(interval - 1, guard)
    assert.equal(b.hp, b.maxhp)
    run(1, guard)
    assert.equal(g.fields[0].left, 2)
    assert.ok(b.pressure > 0 && b.hp < b.maxhp)
    run(interval, guard)
    assert.equal(g.fields[0].left, 1)
    assert.equal(b.broken, 0)
    run(interval, guard)
    assert.equal(b.actionId, 'breakGuard')
    assert.equal(g.fields.length, 0)
    const hp = b.hp
    run(interval)
    assert.equal(b.hp, hp)
    assert.equal(b.actionId, 'breakGuard')
  }
})
test('a new field replaces the old one, and jumping, walking out, allies and KO skip the hit', () => {
  const { a, b, w, run } = duel(10, 320)
  run(7, { slam: true })
  const original = w.fields.get(a)
  b.x = a.x + 116
  b.z = a.z
  run(29)
  b.y = 59
  run(1)
  b.x = a.x + 200
  run(30)
  assert.equal(b.hp, b.maxhp)
  b.x = a.x + 50
  b.team = a.team
  run(30)
  assert.equal(b.hp, b.maxhp)
  b.team = 1
  b.x = a.x + 310
  run(8, { slam: true })
  assert.notEqual(w.fields.get(a), original)
  run(45)
  run(9, { slam: true })
  assert.equal(w.fields.size, 1)
  assert.ok(w.time - w.fields.get(a).start < 5)
  a.killBy(b, w)
  run(1)
  assert.equal(w.fields.size, 0)
})
test('fleece counters exactly one close jab, but a projectile or heavy swing bypasses it', () => {
  for (const key of ['attack1', 'finish', 'arrow']) {
    const { a, b, w, g, run } = duel(19, 185)
    run(32, { skill: true })
    assert.ok(a.counter)
    b.x = a.x + 53
    b.setAction(key === 'arrow' ? 'attack1' : key)
    a.takeHit({ dmg: 45, ranged: key === 'arrow', brk: key === 'finish' ? 2 : 0 }, b, w)
    assert.equal(a.counter, 0)
    assert.equal(g.fx.filter((e) => e.kind === 'counter').length, key === 'attack1' ? 1 : 0)
    if (key === 'attack1') {
      assert.equal(b.actionId, 'breakGuard')
      assert.equal(a.hp, a.maxhp)
      b.setAction('attack1')
      a.takeHit({ dmg: 18 }, b, w)
      assert.equal(a.hp, a.maxhp - 18)
    } else {
      assert.notEqual(b.actionId, 'breakGuard')
      assert.ok(a.hp < a.maxhp)
    }
  }
})

test('all 20 ultimate previews mark a hittable enemy until the first strike', () => {
  for (const id of roster.keys()) {
    const { g, a, b, run } = duel(id, 68)
    const wind = a.actions.ult.frames[0].t
    run(wind, { ult: true })
    assert.deepEqual([...g.threatened], [1], roster[id].name)
    assert.equal(b.hp, b.maxhp)
    run(1)
    assert.equal(g.threatened.size, 0)
    assert.ok(b.hp < b.maxhp, roster[id].name)
  }
})
test('warnings track depth, immunity, cancellation and roll recovery on the simulation tick', () => {
  const { g, a, b, run } = duel(11, 120)
  b.z = a.z + 41
  run(1, { ult: true })
  assert.ok(!g.threatened.size)
  b.z = a.z + 40
  run(1)
  assert.ok(g.threatened.has(1))
  b.invul = 2
  run(1)
  assert.ok(!g.threatened.size)
  run(1)
  assert.ok(g.threatened.has(1))
  a.setAction('hurt1')
  run(1)
  assert.equal(g.threatened.size, 0)
  assert.equal(g.cues.length, 0)
  run(1, { second: { roll: true } })
  const v = g.fighters[1]
  assert.equal(v.immuneSpan, 19 / 60)
  run(18)
  assert.equal(v.immuneSpan, 19 / 60)
  assert.equal(v.immune, 1 / 60)
  run(1)
  assert.equal(v.tag, 'roll')
  assert.equal(v.immuneSpan, 0)
})
test('all 65 casts draw independently of damage sparks and labels, even on a miss', () => {
  let ink = 0,
    depth = 0
  const point = (...values) => assert.ok(values.every(Number.isFinite))
  const ctx = {
    globalAlpha: 1,
    save() {
      depth++
    },
    restore() {
      depth--
    },
    translate: point,
    scale: point,
    rotate: point,
    arc: point,
    moveTo: point,
    lineTo: point,
    beginPath() {},
    closePath() {},
    fill() {
      ink++
    },
    stroke() {
      ink++
    },
    createLinearGradient(...coords) {
      point(...coords)
      return { addColorStop() {} }
    },
  }
  const p = pen({ ctx })
  for (const [id, list] of arts.entries())
    for (const entry of list) {
      const { a, b, g, run } = duel(id, 215)
      b.canBeHit = () => false
      assert.ok(demoHint(id, entry, tips))
      run(a.actions[entry.key].frames[0].t, { [entry.key]: true })
      if (entry.key === 'ult') {
        ink = 0
        skillEffects(p, g, (x) => x * 0.64, (z) => z * 0.36, 0.91, 0.87)
        assert.ok(ink > 0, entry.name)
        assert.equal(depth, 0)
        assert.equal(g.threatened.size, 0)
      }
      run(1)
      const cast = g.cues.find((c) => c.slot === 0 && c.charge === null)
      assert.ok(cast, entry.name)
      ink = 0
      for (const front of [false, true])
        skillEffects(
          p,
          g,
          (x) => x * 0.83,
          (z) => z * 0.57,
          0.93,
          0.87,
          front,
        )
      assert.ok(ink >= 2, entry.name)
      if (cast.flight || entry.effect === 'crescent') {
        run(3)
        const shot = g.shots[0]
        assert.ok(shot.trail.length > 1, entry.name)
        ink = 0
        comet(p, shot, 0, 0, 1, 1, 1, 1, '#ffdd77')
        assert.ok(ink > 0, entry.name)
        if (['spark', 'return', 'crescent', 'snowball'].includes(shot.art)) {
          ink = 0
          if (['spark', 'return'].includes(shot.art)) sigil(p, shot, 0.3)
          else shotBody(p, shot, 0, 0, 1, 0.3)
          assert.ok(ink > 0, entry.name)
        }
      }
      assert.equal(depth, 0)
      assert.equal(b.hp, b.maxhp)
    }
})
test('a reflected projectile shows a new heading before it has a second trail point', () => {
  for (const art of ['frost', 'crescent', 'snowball', 'cannon', 'ice', 'return', 'spark']) {
    const fills = []
    const p = {
      poly: (path, color) => {
        assert.ok(path.every(Number.isFinite))
        fills.push(color)
      },
    }
    for (const dir of [-1, 1]) {
      fills.length = 0
      comet(
        p,
        { art, reflected: true, dir, id: 6, radius: 23, trail: [] },
        30,
        45,
        0.7,
        0.5,
        0.8,
        0.8,
        '#ff6955',
      )
      assert.ok(fills.includes('#ff6955'), art)
    }
  }
})
test('dragon breath immobilizes grounded enemies, a second wave breaks ice instead of renewing it', () => {
  const { a, b, g, run, hits } = duel(6, 90)
  run(49, { skill: true })
  assert.equal(b.tag, 'sleep')
  assert.equal(g.fighters[1].stasis, 'ice')
  assert.equal(b.x - a.x, 90)
  assert.equal(b.maxhp - b.hp, 50)
  run(1)
  run(13, { skill: true })
  assert.equal(b.status.freeze, 0)
  assert.equal(b.tag, 'fall')
  assert.equal(hits('碎冰').length, 1)
  assert.equal(b.maxhp - b.hp, 120)
})
test('ascending wings reflect only on ascent and slam a frozen opponent back down in both directions', () => {
  for (const dir of [-1, 1]) {
    const { a, b, run, hits } = duel(6, 100 * dir)
    a.facing = dir
    b.facing = -dir
    assert.equal(a.actions.lift.frames[1].reflect.power, 3)
    assert.equal(a.actions.lift.frames[2].reflect, null)
    run(73, (i) => ({ skill: i === 0, lift: i === 50 }))
    assert.equal(b.status.freeze, 0)
    assert.equal(a.combo, 3)
    assert.equal(hits('坠击').length, 1)
    assert.ok(b.vy < 0 && b.y > 0 && a.vy < 0)
    run(40)
    assert.equal(a.y, 0)
    assert.equal(b.y, 0)
  }
})
test('Muse fires three separate homing shots, the final projectile pierces and launches', () => {
  const { w, a, b, run } = duel(18, 305)
  b.z = a.z + 32
  run(19, { skill: true })
  assert.deepEqual(
    w.projs.map((p) => [p.hit.dmg, p.hits]),
    [
      [26, 1],
      [26, 1],
      [52, 3],
    ],
  )
  assert.ok(w.projs.every((p) => p.homing && p.z > a.z))
  run(30)
  assert.equal(b.maxhp - b.hp, 104)
  assert.equal(b.tag, 'fall')
})
test('the rain retains its telegraphed location even if the enemy escapes before the first flash', () => {
  for (const escape of [true, false]) {
    const { a, b, g, run } = duel(18, 330)
    b.z = a.z + 35
    run(2, { ult: true })
    const { x, z } = g.cues.find((c) => c.effect === 'exposure')
    if (escape) b.x -= 185
    for (const volley of [0, 1, 2]) {
      run(volley ? 10 : 12)
      const pulse = g.cues.find((c) => c.charge === null)
      assert.deepEqual([pulse.x, pulse.z, pulse.volley], [x, z, volley])
    }
    assert.equal(b.maxhp - b.hp, escape ? 0 : 220)
    assert.equal(a.combo, escape ? 0 : 3)
  }
})
test('holding guard through both wings or all three Muse hits eventually breaks it', () => {
  for (const [id, key, d] of [
    [6, 'lift', 95],
    [18, 'ult', 220],
    [18, 'skill', 210],
  ]) {
    const { b, run } = duel(id, d)
    run(40, { [key]: true, second: { guard: true } })
    assert.equal(b.actionId, 'breakGuard')
    assert.equal(b.status.freeze, 0)
  }
})
test('Gemini mirrors both ways, holding guard through the first sweep exposes the back', () => {
  for (const dir of [-1, 1]) {
    const { a, b, g, w, run } = duel(11)
    a.x = w.width / 2
    b.x = a.x + dir * 160
    a.facing = dir
    b.facing = -dir
    const start = a.x
    run(14, { ult: true, second: { guard: true } })
    const point = g.cues.find((c) => c.effect === 'crossfire')
    assert.equal(point.mirror, (start + 326 * dir) * 1.62)
    assert.equal(b.actionId, 'guardHit')
    run(9, { second: { guard: true } })
    assert.equal(a.x * 1.62, point.mirror)
    assert.equal(a.facing, -dir)
    assert.equal(g.cues[0].mirror, start * 1.62)
    assert.deepEqual([b.maxhp - b.hp, b.tag], [172, 'fall'])
    assert.equal(w.fighters.length, 2)
  }
})
test('Gemini cannot swap past a wall, out of lane hits miss, and interrupted casts never warp', () => {
  const { a, b, w, g, run } = duel(11)
  a.x = w.width - 110
  b.x = a.x + 56
  b.z = a.z + 41
  run(26, { ult: true })
  assert.equal(a.x, w.width - 25)
  assert.equal(b.maxhp, b.hp)
  assert.ok(g.cues[0].right <= g.width)
  const cancel = duel(11, 198)
  cancel.run(14, { ult: true })
  const before = cancel.a.x
  cancel.a.takeHit({ brk: 4, dmg: 40, vx: 0 }, cancel.b, cancel.w)
  cancel.run(32)
  assert.equal(cancel.a.x, before)
  assert.equal(cancel.b.maxhp - cancel.b.hp, 65)
})
test('mirror claws have a two-hit base, armor costs HP and boosts the return only for that cast', () => {
  for (const counter of [false, true]) {
    const { a, b, run, hits } = duel(11, 72)
    run(28, { lift: true, second: { attack: counter } })
    assert.equal(a.hp < a.maxhp, counter)
    assert.equal(b.maxhp - b.hp, counter ? 204 : 102)
    assert.equal(hits('镜返').length, counter ? 1 : 0)
    assert.equal(a.combo, 2)
    run(100)
    assert.ok(b.invul > 0)
    run(b.invul + 1)
    assert.ok(b.canBeHit())
    b.x = a.x + 118
    b.z = a.z
    const hp = b.hp
    run(28, { lift: true })
    assert.equal(hp - b.hp, 102)
  }
})
test('empowered mirror claws stop at 36 depth on either side', () => {
  for (const dz of [-37, -36, 36, 37]) {
    const { a, b, w, run } = duel(11, 156)
    b.z = a.z + dz
    run(2, { lift: true })
    a.takeHit({ dmg: 10, priority: 1 }, b, w)
    run(26)
    assert.equal(b.maxhp - b.hp, Math.abs(dz) <= 36 ? 170 : 0)
  }
})
test('a reflected ice wave empowers the wider return claw even when the first claw missed', () => {
  for (const distance of [180, 181]) {
    const g = match(11, 6, false, 31, false, true, 2, { map: 3 })
    const [a, b] = engineWorld(g).fighters
    a.x = 305
    b.x = a.x + distance
    const start = Math.floor((distance - 100) / 10)
    for (let i = 0; i <= start + 18; i++) step(g, 1 / 60, { lift: i === start, second: { skill: i === 0 } })
    const c = g.cues.find((v) => v.effect === 'riposte')
    assert.ok(c.charged && c.second)
    assert.equal(c.right, (a.x + 180) * 1.62)
    assert.equal(a.hp, a.maxhp)
    assert.equal(b.maxhp - b.hp, distance <= 180 ? 288 : 50)
  }
})
