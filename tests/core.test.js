// Regression fixtures for the previous combat system, retained for the paused campaign only.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createScenario as match, roster, step } from '../src/combat.js'
import { select } from '../src/play.js'
import { safeBox, isPointInteractive } from '../platform/douyin/safe-layout.js'
function run(g, frames, keys) {
  for (let i = 0; i < frames; i++) step(g, 1 / 60, keys)
}
function close(id = 0) {
  const g = match(id, (id + 1) % 5)
  g.fighters[1].x = g.fighters[0].x + 89
  g.fighters[1].brain.next = 100
  return g
}
test('错开纵深可躲过斩击，前滚瞬间免伤', () => {
  const g = close()
  const [me, bot] = g.fighters
  bot.z = 118
  run(g, 10, { attack: true, z: -1 })
  assert.equal(me.damage, 0)
  assert.ok(me.z < 0)
  const h = close()
  h.fighters[1].brain.act.attack = true
  run(h, 8, { dash: true })
  assert.ok(h.fighters[0].immune > 0)
  assert.equal(h.fighters[0].hp, h.fighters[0].max)
  assert.ok(h.fighters[0].x > h.fighters[1].x)
})
test('第三段上挑可跳跃取消，空中追击击落后起身', () => {
  const g = close(),
    [me, bot] = g.fighters
  run(g, 54, { attack: true })
  assert.ok(bot.tumble)
  const damage = me.damage
  run(g, 16, { jump: true, attack: true })
  assert.ok(me.y > 85 && bot.y > 80 && me.move.air)
  assert.ok(me.damage > damage)
  run(g, 18, {})
  assert.ok(bot.bounced && bot.y > 0 && g.sounds.includes('land'))
  run(g, 10, {})
  assert.ok(bot.fallen > 0)
  run(g, 55, {})
  assert.equal(bot.fallen, 0)
  assert.equal(bot.y, 0)
})
test('选择对手会交换，五个斗士均可开局', () => {
  const s = { first: 0, second: 1, owned: [0, 1, 2, 3, 4] }
  for (const id of [1, 2, 3, 4, 0]) {
    select(s, 'id' + id)
    assert.equal(s.first, id)
    assert.notEqual(s.second, id)
  }
})
test('三段连击、击飞、命中和受击蓄力', () => {
  const g = close()
  run(g, 58, { attack: true })
  assert.equal(g.fighters[0].best, 3)
  assert.ok(g.fighters[1].vy > 0)
  assert.ok(g.fighters.every((f) => f.energy > 0))
})
test('防御减伤且无硬直，跳跃后落回地面', () => {
  const g = close()
  const [me, bot] = g.fighters
  bot.brain.act.guard = true
  run(g, 12, { attack: true })
  assert.ok(bot.max - bot.hp < 5)
  assert.equal(bot.stun, 0)
  run(g, 24, {})
  run(g, 10, { jump: true })
  assert.ok(me.y > 30)
  run(g, 60, {})
  assert.equal(me.y, 0)
})
test('五种技能命中、冷却、必杀门槛、无重复扣费', () => {
  // The archived engine only defines five cooldown skills. The current roster uses MP.
  for (const r of roster.filter((r) => r.cd)) {
    const g = close(roster.indexOf(r)),
      [me, bot] = g.fighters
    run(g, 2, { ult: true })
    assert.equal(me.move, null)
    run(g, 58, { skill: true })
    assert.ok(me.damage > 20)
    assert.ok(me.cool > 2)
    assert.ok(me.cool < r.cd)
    me.energy = 100
    bot.x = me.x + 78
    step(g, 1 / 60, { ult: true })
    assert.equal(me.energy, 0)
    const d = me.damage
    run(g, 40, { ult: true })
    assert.ok(me.damage > d + 50)
  }
})
test('击倒与时间到均结算，平局不偏袒先手', () => {
  const g = close()
  g.fighters[1].hp = 4
  run(g, 50, { attack: true })
  assert.ok(g.end)
  assert.equal(g.winner, 0)
  const tie = match()
  tie.time = 0.01
  run(tie, 2, {})
  assert.equal(tie.winner, -1)
  const low = match()
  low.fighters[0].hp = 55
  low.time = 0.01
  run(low, 2, {})
  assert.equal(low.winner, 1)
})
test('四人混战淘汰后不复活，最后存活者获胜', () => {
  const g = match(1, 0, true, 3981)
  assert.equal(new Set(g.fighters.map((f) => f.id)).size, 4)
  for (const f of g.fighters) f.brain.next = 100
  g.fighters[3].hp = 0
  run(g, 110, {})
  assert.equal(g.fighters[3].hp, 0)
  g.fighters[0].hp = g.fighters[1].hp = 0
  run(g, 1, {})
  assert.ok(g.end)
  assert.equal(g.winner, 2)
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
test('闪避后普攻击出远程斩击，穿透多个敌人且不重复结算', () => {
  const g = match(0, 1, false, 15, true)
  for (const f of g.fighters) f.brain.next = 3
  const [me, , , one, two] = g.fighters
  two.z = 0
  run(g, 1, { dash: true })
  run(g, 23, { attack: true })
  assert.equal(g.shots.filter((s) => s.arc).length, 1)
  run(g, 50, {})
  assert.equal(one.hp, one.max - 27)
  assert.equal(two.hp, two.max - 27)
  assert.equal(g.fighters[6].hp, g.fighters[6].max - 27)
  assert.equal(me.damage, 81)
})

test('鲸鱼回潮吸附，Claude 共享护页并吸收伤害', () => {
  const g = close(0),
    [f, v] = g.fighters
  v.x = f.x + 242
  v.z = 65
  run(g, 10, { skill: true })
  assert.ok(v.vx < 0 && v.z < 28 && v.stun > 0)
  const h = match(1, 3, false, 2, true)
  run(h, 17, { skill: true })
  assert.ok(h.fighters.slice(0, 3).every((a) => a.shield > 0))
  assert.ok(h.fighters.slice(3).every((a) => !a.shield))
  const p = h.fighters[0]
  h.shots.push({ id: 2, i: 3, x: p.x + 10, z: p.z, y: 76, life: 1, delay: 0, dir: -1 })
  run(h, 1, {})
  assert.equal(p.shield, 0)
  assert.equal(p.max - p.hp, 5)
})
test('千问命中后连锁，睡眠被唤醒时第一击加成', () => {
  const g = match(2, 1, false, 13, true)
  for (const v of g.fighters) v.brain.next = 100
  run(g, 44, { skill: true })
  assert.ok(g.fighters.filter((v) => v.team === 1 && v.hp < v.max).length > 1)
  const h = close(3),
    [p, bot] = h.fighters
  run(h, 30, { skill: true })
  assert.ok(bot.sleep > 0)
  const before = bot.hp
  run(h, 21, { attack: true })
  assert.equal(bot.sleep, 0)
  assert.ok(before - bot.hp > 15)
})
test('Grok 战斧扫两次，大招先吸入再击飞', () => {
  const g = close(4),
    [f, v] = g.fighters
  run(g, 19, { skill: true })
  assert.equal(f.combo, 1)
  run(g, 21, {})
  assert.equal(f.combo, 2)
  const h = close(4),
    [me, other] = h.fighters
  me.energy = 100
  other.x += 130
  run(h, 18, { ult: true })
  assert.ok(other.vx < 0)
  run(h, 20, {})
  assert.ok(other.tumble && other.vy > 0 && me.combo === 2)
})
test('手动指令，跑跳消耗体力，空中格挡与受身', () => {
  const g = match(),
    [f] = g.fighters
  run(g, 2, { x: 1 })
  run(g, 2, {})
  run(g, 4, { x: 1 })
  assert.ok(f.running && f.walk > roster[0].speed)
  run(g, 1, { jump: true, x: 1 })
  assert.ok(f.airRun && f.vy > 650 && f.stamina < 87)
  run(g, 4, { guard: true })
  assert.ok(f.guard && f.y > 0)
  f.tumble = true
  f.stun = 0.3
  run(g, 1, { jump: true })
  assert.ok(!f.tumble && f.immune > 0 && f.stamina < 64)
  for (const [x, z, kind] of [
    [1, 0, 'skill'],
    [0, -1, 'rise'],
    [0, 1, 'burst'],
  ]) {
    const h = close()
    run(h, 3, { guard: true })
    run(h, 1, { x, z, attack: true })
    assert.equal(h.fighters[0].move.kind, kind)
  }
  const h = close()
  h.fighters[0].energy = 100
  run(h, 1, { guard: true, jump: true })
  assert.equal(h.fighters[0].move.kind, 'ult')
})
test('背摔只在二段硬直后可以触发，弹道对消，同机双方独立控制', () => {
  const g = close(),
    [me, v] = g.fighters
  run(g, 29, { attack: true })
  assert.ok(v.stagger)
  run(g, 2, { guard: true })
  run(g, 1, { guard: true, attack: true })
  assert.equal(me.move.kind, 'throw')
  run(g, 16, {})
  assert.ok(v.tumble && me.damage >= 63)
  const h = match(2, 3, false, 8, false, true)
  run(h, 2, { x: -1, second: { x: 1 } })
  assert.ok(h.fighters[0].x < 245 && h.fighters[1].x > 675)
  h.shots = [0, 1].map((i) => ({
    i,
    dir: i ? -1 : 1,
    x: 450 + i * 25,
    y: 76,
    z: 0,
    life: 1,
    delay: 0,
    id: 2 + i,
  }))
  run(h, 1, {})
  assert.equal(h.shots.length, 0)
  assert.equal(h.fx.at(-1).text, '抵消')
})

test('空挥不追人、不对齐纵深，挥空不能跳过收招', () => {
  const g = match(0, 1, false, 1, false, true)
  const [f, v] = g.fighters
  v.z = 90
  run(g, 18, { attack: true })
  assert.ok(f.x < 262 && f.z === 0)
  assert.equal(f.move.frame, 18)
  run(g, 3, { attack: true })
  assert.equal(f.move.name, 'light')
  assert.equal(f.chain, 1)
  assert.equal(v.hp, v.max)
})
test('启动时挥空，有效帧后半段入框能命中，同招不重复', () => {
  const g = close()
  const [f, v] = g.fighters
  v.x = f.x + 145
  run(g, 6, { attack: true })
  assert.equal(f.damage, 0)
  v.x = f.x + 112
  run(g, 1)
  assert.equal(f.damage, 10)
  run(g, 8)
  assert.equal(f.damage, 10)
})
test('同帧互击与双 knockout 不受遍历顺序影响', () => {
  const g = match(0, 1, false, 1, false, true)
  const [a, b] = g.fighters
  a.hp = b.hp = 9
  b.x = a.x + 93
  run(g, 6, { attack: true, second: { attack: true } })
  assert.equal(a.hp + b.hp, 0)
  assert.equal(g.winner, -1)
  assert.ok(g.end)
})
test('方向镜像，背后挨打不能格挡，低体力正面受击破防', () => {
  const g = close(),
    [a, b] = g.fighters
  run(g, 9, { x: -1, attack: true })
  assert.equal(a.damage, 0)
  assert.equal(a.dir, -1)
  for (const rear of [false, true]) {
    const h = close(),
      [p, v] = h.fighters
    v.brain.act = { guard: true, x: rear ? 1 : -1 }
    v.stamina = rear ? 99 : 7
    run(h, 6, { attack: true })
    assert.equal(p.damage, 10)
    assert.ok(v.stun > 0)
    if (!rear) assert.ok(v.stun > 0.5 && !v.stamina)
  }
})
test('顿帧轻点只消费一次，命中能提前派生', () => {
  const g = close(),
    [f] = g.fighters
  run(g, 1, { attack: true })
  run(g, 4)
  assert.ok(g.freeze > 0)
  run(g, 1, { attack: true })
  assert.equal(f.move.frame, 5)
  run(g, 13)
  assert.equal(f.move?.name, 'cross')
  run(g, 35)
  assert.equal(f.damage, 22)
  assert.equal(f.move, null)
})
test('按住跳只起跳一次，空中高过出拳可避击', () => {
  const g = close(),
    [a, b] = g.fighters
  run(g, 18, { jump: true })
  b.brain.act = { attack: true }
  run(g, 6, { jump: true })
  assert.equal(a.hp, a.max)
  b.brain.act = {}
  run(g, 60, { jump: true })
  assert.equal(a.y, 0)
})
test('二段后抓住、转身向后投掷，未投掷会自动松手', () => {
  for (const toss of [false, true]) {
    const g = close(),
      [a, v] = g.fighters
    run(g, 29, { attack: true })
    run(g, 3, { guard: true, x: 1 })
    assert.equal(a.move.kind, 'hold')
    assert.equal(v.caught, a.i)
    if (toss) {
      run(g, 2, { x: -1 })
      run(g, 11, { x: -1, attack: true })
      assert.ok(v.tumble && v.vx < 0 && v.x < a.x)
    } else run(g, 40)
    assert.equal(v.caught, null)
  }
})
test('轻拳、二段、挑飞的定格时间逐级加长，重击才推镜', () => {
  const g = close(),
    stops = []
  let previous = 0
  for (let i = 0; i < 54; i++) {
    run(g, 1, { attack: true })
    if (g.freeze > previous) stops.push([g.freeze, g.punch > 0])
    previous = g.freeze
  }
  assert.deepEqual(stops, [
    [3, false],
    [4, false],
    [6, true],
  ])
})
test('背摔撞边只反弹一次并触发落地声', () => {
  const g = close(),
    [a, b] = g.fighters
  a.x = 662
  b.x = 751
  run(g, 29, { attack: true })
  run(g, 2, { guard: true })
  run(g, 1, { guard: true, attack: true })
  run(g, 29)
  assert.ok(b.wall && b.vx < 0)
  run(g, 60)
  assert.equal(g.sounds.filter((x) => x === 'land').length, 2)
})
