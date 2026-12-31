import { properties } from './priorities.js'
import { models } from './models.js'
import { extra } from './catalog.js'
// The same records drive action registration, AI, input, touch buttons and help.
const bindings = {
  skill: ['G F A', '防 前 攻', 'O', 'B'],
  ult: ['G J', '防 跳', 'H', 'N'],
  lift: ['G U A', '防 上 攻', 'R', 'M'],
  slam: ['G D A', '防 下 攻', 'T', 'Comma'],
}
function art(key, name, label, mp, effect) {
  const [sequence, command, p1, p2] = bindings[key]
  return {
    ...properties(name),
    key,
    name,
    label,
    mp: mp * 4,
    effect,
    keys: sequence.split(' '),
    command,
    p1,
    p2,
  }
}
export const mana = [540, 610, 660, 570, 510, ...extra.map((d) => d.mp)]
export const arts = [
  [
    art('skill', '回潮冲浪', '回潮', 20, 'pull'),
    art('ult', '算力海啸', '海啸', 100, 'tide'),
    art('lift', '鲸跃升流', '鲸跃', 25, 'rise'),
  ],
  [
    art('skill', '批注护页', '护页', 20, 'pages'),
    art('ult', '万卷星火', '星火', 100, 'fire'),
    art('slam', '删改重印', '重印', 30, 'quake'),
  ],
  [
    art('skill', '追问弹幕', '追问', 20, 'query'),
    art('ult', '千问连星', '连星', 100, 'stars'),
    art('lift', '反问升空', '反问', 25, 'rise'),
    art('slam', '折扇散射', '散射', 35, 'fan'),
  ],
  [art('skill', '冬眠泡泡', '泡泡', 20, 'sleep'), art('ult', '极夜冬眠', '极夜', 100, 'dream')],
  [
    art('skill', 'X 斧回旋', '回旋', 20, 'spin'),
    art('ult', '蚀月交叉', '蚀月', 100, 'moon'),
    art('lift', '挑月斧', '挑月', 25, 'rise'),
    art('slam', '裂地重斧', '裂地', 35, 'quake'),
  ],
  ...extra.map((d) =>
    d.moves.map(([key, name, label, mp, effect, damage, range, impulses = 1]) => ({
      ...art(key, name, label, mp / 4, effect),
      damage,
      range,
      impulses,
    })),
  ),
]
// Multipliers on outgoing attacks, in roster order. Applied before combo scaling.
const forceScale = [
  1, 1, 1.06, 1, 1, 1.08, 1, 0.98, 1.06, 1.03, 1.05, 1.09, 1.1, 1.1, 1.11, 0.97, 1.04, 0.97, 1.05, 0.96,
]
export function register(H, id, r, health, emit) {
  const runSpeed = r.speed / 37
  const def = {
    id,
    name: r.name,
    reach: arts[id][0].range ?? [150, 76, 305, 255, 93][id],
    style: id === 4 ? 'heavy' : 'punch',
    hp: health,
    force: forceScale[id] * models[id].factor,
    mp: mana[id],
    sp: 300,

    walkSpeed: r.speed / 88,
    runSpeed,
    zSpeed: 1.45,
    jumpPower: 10.4,
    actions: {},
    specialList: [],
  }
  let active
  const hit = (dmg, vx = 5, vy = 0, extra = {}) => ({
    dmg,
    priority: active.priority,
    pressure: active.pressure,
    vx,
    vy,
    fall: vy ? 200 : 44,
    knockdown: vy > 0,
    ...extra,
  })
  const area = (f, range, depth, packet, effect) => {
    for (const v of H.world.fighters) {
      if (
        v.team === f.team ||
        v.ko ||
        (packet.front && (v.x - f.x) * f.facing < -25) ||
        Math.abs(v.x - f.x) > range ||
        Math.abs(v.z - f.z) > depth ||
        Math.abs(v.y - f.y) > 145
      )
        continue
      if (v.takeHit(packet, f, H.world) && effect) emit(v, effect, f.slot)
    }
  }
  const shot = (f, packet, extra = {}) =>
    H.shoot(f, {
      hx: 23,
      hy: 51,
      vx: 7.2,
      r: 12,
      hit: packet,
      life: 66,
      clash: true,
      ...extra,
      resistance: active.resistance,
    })
  // Share impact primitives; direction, range, release cadence and follow-through belong to each art.
  function release(f, entry, n) {
    active = entry
    const { effect: e, damage: d, range, impulses } = entry
    if (!d) return fire(f, e, n)
    const end = n === impulses - 1
    const force = (packet, r = range, dep = 21, shape = 'ring', front = false) => {
      emit(f, shape, f.slot, '', { radius: r * 1.55 })
      area(f, r, dep, { ...packet, front })
    }
    switch (e) {
      case 'return':
        shot(f, hit(d, 1), { vx: 8, life: 66, hits: 4, turn: Math.round(range / 8), art: 'return' })
        break
      case 'pierce':
        shot(f, hit(d, 6, 5), { vx: 10, hits: 4, r: 18, life: 39, art: 'ice' })
        break
      case 'spread':
        for (const vz of [-1.3, 0, 1.3]) shot(f, hit(d, 3), { vz, life: 42, art: 'spark' })
        break
      case 'seek':
        shot(f, hit(d, 2), { homing: 0.25, life: 55, vx: 7.6, art: 'spark' })
        break
      case 'barrier':
      case 'cushion':
        f.status.shield = e === 'barrier' ? 67 : 32
        f.shieldLife = e === 'barrier' ? 168 : 91
        force(hit(d, 7, 5), range, e === 'barrier' ? 51 : 24)
        break
      case 'vortex':
        force(end ? hit(d, 9, 9) : hit(d, -3, 0, { pull: true }), range, 53)
        break
      case 'meteor':
        force(hit(d, 9, 10, { brk: 3 }), range, 49, 'quake')
        break
      case 'chorus':
        area(f, range, 64, hit(d, end ? 7 : 1, end ? 8 : 0), 'star')
        break
      case 'spring':
        force(hit(d, 3, 11, { brk: 2 }), range, 18, 'wave')
        break
      case 'evade':
        force(hit(d, 7, 5), range, 24)
        f.vx = -6 * f.facing
        break
      case 'break':
        force(hit(d, 7, 5, { brk: 4 }), range, 24, 'quake')
        break
      case 'sweep':
      case 'pulse':
        force(hit(d, 6, 5), range, e === 'sweep' ? 30 : 36, e === 'sweep' ? 'sweep' : 'ring')
        break
      case 'thrust':
      case 'dash':
      case 'express':
      case 'flurry':
        force(
          hit(d, end ? 8 : 1, end ? 6 : 0, { brk: e === 'thrust' ? 4 : 1 }),
          Math.max(69, range - (e === 'dash' ? 39 : 16)),
          e === 'express' ? 34 : 19,
          'cut',
          true,
        )
        break
    }
  }
  function fire(f, e, n) {
    switch (e) {
      case 'pull':
        emit(f, 'wave')
        area(f, 103, 28, hit(54, -6, 0, { pull: true }))
        break
      case 'tide':
        emit(f, 'tide')
        area(f, 274, 56, hit(126, 11, 10))
        break
      case 'pages':
      case 'fire':
        f.status.shield = e === 'pages' ? 28 : 65
        f.shieldLife = e === 'pages' ? 99 : 165
        emit(f, 'pages')
        area(
          f,
          e === 'pages' ? 85 : 250,
          e === 'pages' ? 23 : 55,
          e === 'pages' ? hit(35, 7, 4) : hit(103, 9, 7),
          'pages',
        )
        break
      case 'query':
        shot(f, hit(14, 2, 0, { query: true }))
        break
      case 'fan':
        for (const vz of [-0.75, 0, 0.75]) shot(f, hit(21, 4), { vz, hits: 2 })
        break
      case 'stars':
        area(f, 385, 70, hit(39, 3, n === 2 ? 9 : 0), 'star')
        break
      case 'sleep':
        shot(f, hit(27, 1, 0, { sleep: 42 }), { homing: 0.24, vx: 4.8, maxSpeed: 6.1, life: 84, r: 17 })
        break
      case 'dream':
        area(f, 310, 90, hit(84, 1, 0, { sleep: 85 }), 'star')
        break
      case 'spin':
        emit(f, 'spin')
        area(f, 107, 28, n ? hit(30, 7, 6) : hit(24, 1))
        break
      case 'moon':
        emit(f, n ? 'eclipse' : 'moon')
        area(f, 276, 55, n ? hit(88, 11, 9) : hit(38, -12, 0, { pull: true }))
        break
      case 'rise':
        emit(f, 'wave')
        area(
          f,
          74,
          19,
          id === 2 ? hit(31, 6, 8, { brk: 1 }) : id === 4 ? hit(48, 3, 11, { brk: 2 }) : hit(36, 3, 12),
        )
        break
      case 'quake':
        emit(f, 'quake')
        area(f, 125, 31, hit(id === 4 ? 54 : 42, 6, 5, { brk: id === 1 ? 4 : 2 }))
        break
    }
  }
  for (const entry of arts[id]) {
    const { key, keys, name, mp, effect: e } = entry
    const rising = e === 'rise' || e === 'spring'
    const ult = key === 'ult',
      start = ult ? 13 : ['quake', 'break'].includes(e) ? 12 : e === 'spin' ? 9 : e === 'dash' ? 5 : 6
    const count =
      entry.impulses ?? (['query', 'stars'].includes(e) ? 3 : ['spin', 'moon'].includes(e) ? 2 : 1)
    const frames = [
      {
        p: e === 'quake' ? 'upperWind' : 'crouch',
        t: start,
        sfx: ult ? 'ultimate' : 'skill',
        vx: e === 'pull' ? 14 : e === 'dash' ? 11 : e === 'thrust' ? 5 : 0,
      },
    ]
    for (let n = 0; n < count; n++)
      frames.push({
        p: e === 'rise' ? 'punch3' : e === 'quake' ? 'land' : 'cast',
        t: e === 'moon' ? 14 : e === 'spin' || e === 'vortex' ? 10 : e === 'flurry' ? 4 : 6,
        vy: (e === 'rise' && id === 0) || e === 'spring' ? 10 : undefined,
        vx: e === 'express' ? 14 : e === 'flurry' ? 4 : e === 'rise' && id === 2 ? -5 : undefined,
        // A rising strike sweeps from below the hands through the head, including the take-off frame.
        reflect: entry.reflect
          ? { x: -6, y: rising ? -16 : 6, w: rising ? 85 : 93, h: rising ? 147 : 105, power: entry.reflect }
          : null,
        spawn: (f) => release(f, entry, n),
      })
    frames.push({ p: 'guard', t: ult ? 19 : 10 })
    if (e === 'query') {
      const recovery = frames[frames.length - 1]
      recovery.onTick = (f) => {
        if (f.pad.pressed.A && f.mp >= 35 && f.mem.extra < 3) {
          f.mp -= 35
          f.mem.extra++
          f.setAction(key, { frame: 3 })
        }
      }
    }
    def.actions[key] = {
      tag: 'special',
      priority: entry.priority,
      mp,
      needGround: true,
      frames,
      next: (e === 'rise' && id === 0) || e === 'spring' ? 'jumpFall' : 'stand',
      callout: name,
      effect: e,
      range: entry.range,
      onStart(f) {
        if (f.fi === 0) f.mem.extra = 0
        f.superArmor = entry.armor
        if (f.fi === 0) emit(f, ult ? 'banner' : 'call', f.slot, name)
      },
    }
    def.specialList.push({ id: key, keys })
    if (key === 'skill') def.specialList.push({ id: key, keys: ['G', 'B', 'A'], cond: (f) => f.human })
  }
  H.defineChar(def)
  return def
}
