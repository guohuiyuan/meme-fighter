import assert from 'node:assert/strict'
import test from 'node:test'
import { match, step } from '../src/combat.js'
import { engineWorld } from '../src/duel.js'
import { maps, teamColors, teamNames } from '../src/maps.js'
import { ink } from '../src/paint.js'
import {
  eligible,
  strength,
  score,
  profile,
  lockstep,
  findMatch,
  validRoom,
  privateOptions,
  validSeats,
} from '../platform/bilibili/versus.js'

test('all four team labels use distinct colors with readable contrast on the HUD', () => {
  const luminance = (hex) => {
    const [r, g, b] = hex.match(/[0-9a-f]{2}/gi).map((part) => {
      const v = parseInt(part, 16) / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  assert.equal(new Set(teamColors).size, 4)
  assert.equal(new Set(teamNames).size, 4)
  for (const color of teamColors) {
    assert.ok((luminance(color) + 0.05) / (luminance(ink) + 0.05) >= 4.5, color)
  }
})

const setup = { captains: [0, 4, 8, 11], teams: Array(4).fill([10, 4, 10]), seconds: 30 }
test('all four maps have real boundaries and 40 active soldiers and 56 reinforcements, with a finite full match', () => {
  for (const [map, stage] of maps.entries()) {
    const g = match(0, 4, false, 42, false, false, 2, { ...setup, map })
    const world = engineWorld(g)
    assert.equal(g.fighters.length, 44)
    assert.deepEqual(g.reserves, Array(4).fill([6, 2, 6]))
    assert.equal(g.width, stage.width)
    assert.ok(Math.abs(world.width * 1.62 - stage.width) < 0.001)
    for (let i = 0; i < 4; i++) assert.equal(g.fighters.filter((f) => f.team === i).length, 11)
    assert.ok(g.fighters.every((f) => f.x >= 40 && f.x < stage.width - 40))
    for (let i = 0; i < 1802 && !g.end; i++) step(g, 1 / 60, { x: 1, attack: true })
    assert.ok(g.end && g.winner < 4)
    assert.ok(g.fighters.every((f) => Number.isFinite(f.hp + f.x + f.z) && f.x > 0 && f.x < stage.width))
  }
})
test('losing one team removes only its soldiers and lets the rest fight', () => {
  const g = match(0, 4, false, 42, false, false, 2, setup)
  const world = engineWorld(g)
  for (const id of [0, 3, 1]) {
    world.fighters[id].killBy(world.fighters[2], world)
    step(g, 1 / 60)
    assert.ok(g.fighters.filter((f) => f.team === id).every((f) => !f.hp))
    assert.deepEqual(g.reserves[id], [0, 0, 0])
    assert.equal(g.end, id === 1)
  }
  assert.equal(g.winner, 2)
})
test('four-team timeout compares living captain HP ratios, including a tie', () => {
  for (const tied of [true, false]) {
    const g = match(0, 4, false, 42, false, false, 2, setup)
    const world = engineWorld(g)
    world.fighters.slice(0, tied ? 2 : 3).forEach((f) => (f.hp = f.maxhp / 2))
    g.time = 0
    step(g, 1 / 60)
    assert.equal(g.winner, tied ? -1 : 3)
  }
})
test('quick matching takes closest eligible opponent, never accepts soldiers or far ratings', async () => {
  const power = strength(1200, 6)
  let opt
  const api = { list: async () => ({ rooms: [] }), join: async (args) => args }
  opt = await findMatch(api, power, 3)
  assert.equal(opt.createIfNone.maxMembers, 2)
  assert.equal(opt.createIfNone.props.army, 0)
  const room = opt.createIfNone
  assert.ok(validRoom(room, true, power))
  assert.ok(!validRoom({ ...room, props: { ...room.props, mode: 'arena-4-v14' } }, true, power))
  assert.ok(!validRoom({ ...room, props: { ...room.props, army: 1 } }, true, power))
  const rooms = [88, 55, -19, 23].map((delta) => ({
    ...room,
    roomId: String(delta),
    members: 1,
    props: { ...room.props, power: power + delta },
  }))
  api.list = async () => ({ rooms })
  assert.deepEqual(await findMatch(api, power, 1), { roomId: '-19' })
  assert.ok(
    eligible([
      { elo: 1200, id: 6 },
      { elo: 1200, id: 19 },
    ]),
  )
  assert.ok(
    !eligible([
      { elo: 1200, id: 6 },
      { elo: 1330, id: 19 },
    ]),
  )
  assert.ok(
    !eligible([
      { elo: 1200, id: 6 },
      { elo: 1276, id: 6 },
    ]),
  )
})
test('streak comes from user storage, only wins submit best candidates on public board 1', async () => {
  const store = {},
    scores = []
  const api = {
    getCloudStorage: async () => store,
    setCloudStorage: async (data) => Object.assign(store, data),
    submitScore: async (data) => scores.push(data),
  }
  for (const result of [1, 1, 0, 1, 0.5]) {
    const me = await profile(api)
    await score(api, me, 0, strength(me.elo, 0), result)
  }
  assert.deepEqual(
    scores.map((s) => [s.board, s.score]),
    [
      [1, 1],
      [1, 2],
      [1, 1],
    ],
  )
  assert.deepEqual(await profile(api), { elo: 1232, streak: 0 })
})
test('network roll edges, held roll and attack taps occupy independent bits', () => {
  const ids = ['a', 'b']
  const b = lockstep({ myId: 'b', send() {} }, ids, 42)
  const a = lockstep({ myId: 'a', send: (data) => b.receive('a', data) }, ids, 42)
  a.next({ roll: true, pressed: { roll: true } })
  a.next({ roll: true })
  a.next({ pressed: { attack: true } })
  a.next({ pressed: { roll: true } })
  for (let i = 0; i < 8; i++) b.next({})
  const result = Array.from({ length: 4 }, () => {
    const p = b.next({}).players[0]
    return [p.roll, p.pressed.roll, p.pressed.attack]
  })
  assert.deepEqual(result, [
    [true, true, false],
    [true, false, false],
    [false, false, true],
    [false, true, false],
  ])
})
test('different devices agree on a full game, duplicate inputs and unrelated messages are ignored', () => {
  const ids = ['left', 'right']
  const games = ids.map(() => match(0, 4, false, 42, false, false, 2, { online: true, map: 1 }))
  assert.ok(games.every((g) => g.time === null))
  const links = ids.map((myId, i) =>
    lockstep(
      {
        myId,
        send: (data) => {
          const other = links[1 - i]
          other.receive('bystander', data)
          other.receive(myId, { ...data, seed: 99 })
          other.receive(myId, data)
          other.receive(myId, { ...data, frames: [4, 4, 4, 4] })
        },
      },
      ids,
      42,
      () => assert.fail('timeout'),
    ),
  )
  for (let j = 0; j < 12000 && !games[0].end; j++) {
    games.forEach((g, i) => {
      const [a, b] = g.fighters
      const packet = links[i].next(
        j < 5500
          ? {}
          : i
            ? { guard: j % 80 < 20 }
            : {
                x: Math.sign(b.x - a.x),
                z: Math.abs(b.z - a.z) > 12 ? Math.sign(b.z - a.z) : 0,
                attack: true,
                pressed: { skill: j % 105 === 0 },
              },
      )
      assert.ok(packet)
      step(g, 1 / 60, packet)
    })
  }
  assert.ok(games[0].elapsed > 90 && games[0].end && games[0].fighters[0].damage > 0)
  assert.deepEqual(games[0].fighters, games[1].fighters)
  assert.equal(games[0].winner, games[1].winner)
})
test('ordinary soldiers threaten a stationary captain and mixed arms punish indefinite guarding', () => {
  const target = (team, guard = false) => {
    const g = match(0, 1, false, 42, false, false, 2, { teams: [[0, 0, 0], team] })
    const [hero, opponent] = engineWorld(g).fighters
    opponent.ai = null
    let breaks = 0,
      locked = 0,
      longest = 0
    while (!g.end && g.tick < 1200) {
      const was = hero.broken
      step(g, 1 / 60, { guard })
      if (!was && hero.broken) breaks++
      locked = hero.hitstop || (!hero.action.ctrl && hero.tag !== 'guard') ? locked + 1 : 0
      longest = Math.max(locked, longest)
    }
    return { damage: hero.maxhp - hero.hp, breaks, tick: g.tick, longest }
  }
  for (const team of [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]) {
    const solo = target(team)
    assert.ok(solo.damage >= 400 && solo.damage < 1000 && solo.longest < 60)
    assert.ok(target(team, true).damage < solo.damage)
  }
  assert.ok(target([0, 1, 0], true).breaks > 0)
  const full = target([4, 2, 4]),
    guarded = target([4, 2, 4], true)
  for (const r of [full, guarded]) {
    assert.equal(r.damage, 1500)
    assert.ok(r.tick > 480 && r.tick < 1200 && r.longest < 150)
  }
  assert.ok(guarded.tick > full.tick && guarded.breaks > 0)
})

test('one versus many keeps the selected opponents on a shared team and spawns across all maps', () => {
  const captains = [4, 1, 6, 0, 9, 17, 19, 8, 2, 3, 5, 7]
  for (let opponents = 1; opponents <= 11; opponents++) {
    for (const map of maps.keys()) {
      const g = match(4, 1, false, 40, false, false, 2, {
        captains,
        map,
        sides: [0, ...Array(opponents).fill(1)],
      })
      assert.deepEqual(
        g.fighters.map((f) => f.id),
        captains.slice(0, opponents + 1),
      )
      assert.deepEqual(
        g.fighters.map((f) => f.team),
        [0, ...Array(opponents).fill(1)],
      )
      assert.equal(new Set(g.fighters.map((f) => [f.x, f.z].join('/'))).size, opponents + 1)
      assert.ok(g.fighters.every((f) => f.x > 0 && f.x < g.width && Math.abs(f.z) < 120))
      const world = engineWorld(g)
      assert.ok(world.fighters.slice(1).every((f) => f.ai && f.facing === -1))
      for (let n = 0; n < 180; n++) step(g, 1 / 60)
      assert.ok(world.fighters.slice(1).every((f) => f.hp === f.maxhp && (!f.ai.target || !f.ai.target.team)))
    }
  }
})
test('the first red knockout preserves reinforcements and only the final knockout ends the round', () => {
  const g = match(0, 4, false, 52, false, false, 2, {
    sides: [0, 1, 1, 1],
    teams: [
      [0, 0, 0],
      [10, 4, 10],
    ],
  })
  const world = engineWorld(g)
  const [player, first, second, last, soldier] = world.fighters
  first.killBy(player, world)
  soldier.killBy(player, world)
  step(g, 1 / 60)
  assert.equal(g.end, false)
  assert.deepEqual(g.reserves[1], [6, 2, 6])
  for (let i = 0; i < 103; i++) step(g, 1 / 60)
  assert.equal(g.reserves[1][0], 5)
  assert.ok(g.fighters[4].hp > 0)
  second.killBy(player, world)
  step(g, 1 / 60)
  assert.equal(g.end, false)
  last.killBy(player, world)
  step(g, 1 / 60)
  assert.equal(g.end, true)
  assert.equal(g.winner, 0)
  assert.deepEqual(g.reserves[1], [0, 0, 0])
  assert.ok(g.fighters.slice(1).every((f) => !f.hp))
})
test('challenge timeout compares team health ratios, lone defeat and simultaneous KO resolve immediately', () => {
  for (const [green, red, winner] of [
    [750, 1500, -1],
    [751, 1500, 0],
    [749, 1500, 1],
    [0, 900, 1],
    [0, 0, -1],
  ]) {
    const g = match(0, 1, false, 42, false, false, 2, { sides: [0, 1, 1] })
    const w = engineWorld(g)
    const [solo, first, second] = w.fighters
    first.killBy(solo, w)
    if (!green) solo.killBy(second, w)
    else {
      solo.hp = green
      g.time = 0
    }
    if (!red) second.killBy(solo, w)
    else second.hp = red
    step(g, 1 / 60)
    assert.ok(g.end)
    assert.equal(g.winner, winner)
  }
})
test('challenge rooms isolate host and share a single army, only free slots use AI', () => {
  assert.ok(validRoom(privateOptions(1, 0), false))
  assert.ok(!validRoom(privateOptions(1, 0), true, 1200))
  assert.ok(validSeats([0, 0, 1, 1], [2, 3], 2))
  assert.ok(validSeats([0, 1], [1], 1))
  for (const [sides, bots] of [
    [[0, 0], []],
    [[0, 4], []],
    [[0, 1, 2], [31]],
    [[0, 1], [4]],
    [[0, ...Array(12).fill(1)], Array(11).fill(2)],
  ]) {
    assert.ok(!validSeats(sides, bots, 2))
  }
  const g = match(0, 1, false, 9, false, false, 2, {
    online: true,
    sides: [0, 1, 1, 1, 1, 1, 1, 1],
    humans: 3,
    captains: [0, 1, 4],
    teams: [
      [1, 1, 1],
      [1, 1, 1],
    ],
  })
  const fighters = engineWorld(g).fighters
  assert.equal(fighters.length, 14)
  assert.ok(fighters.slice(0, 3).every((f) => !f.ai))
  assert.ok(fighters.slice(3).every((f) => f.ai))
  assert.equal(new Set(fighters.slice(0, 8).map((f) => f.def.id)).size, 8)
  assert.deepEqual(
    fighters.slice(8).map((f) => f.team),
    [0, 0, 0, 1, 1, 1],
  )
})

test('surviving teammate wins for an eliminated player and unused colours do not spawn troops', () => {
  const g = match(0, 1, false, 8, false, false, 2, { sides: [3, 3, 1, 1], teams: Array(4).fill([1, 1, 1]) })
  const w = engineWorld(g)
  assert.deepEqual(
    g.fighters.map((f) => f.team),
    [3, 3, 1, 1, 1, 1, 1, 3, 3, 3],
  )
  for (const i of [0, 2, 3]) {
    w.fighters[i].killBy(null, w)
    step(g, 1 / 60)
    assert.equal(g.end, i === 3)
  }
  assert.equal(g.winner, 3)
})
