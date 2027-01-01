import { mapId } from './maps.js'
export const units = [
  {
    name: '步兵',
    role: 'infantry',
    note: '近战格挡',
    field: 4,
    reserve: 6,
    hp: 235,
    reach: 54,
    speed: 2.05,
    wind: 8,
    rest: 23,
    height: 96,
  },
  {
    name: '骑兵',
    role: 'cavalry',
    note: '长枪冲锋',
    field: 2,
    reserve: 2,
    hp: 320,
    reach: 131,
    speed: 2.9,
    wind: 12,
    rest: 47,
    height: 122,
  },
  {
    name: '弓箭手',
    role: 'archer',
    note: '后排射击',
    field: 4,
    reserve: 6,
    hp: 165,
    reach: 385,
    speed: 1.53,
    wind: 15,
    rest: 53,
    height: 91,
  },
]
export const maxCount = units.map((u) => u.field + u.reserve)
export const roomArmies = [0, 1, 2, 3, 4].map((n) => [n, n, n]).concat([maxCount])
export const roomSize = (i) => roomArmies[i].reduce((sum, n) => sum + n, 0)
export const fieldCount = (counts) => counts.reduce((sum, n, i) => sum + Math.min(n, units[i].field), 0)
export const roomLimit = 12
export function validSides(sides) {
  return (
    Array.isArray(sides) &&
    sides.length >= 2 &&
    sides.length <= roomLimit &&
    sides.every((side) => Number.isInteger(side) && side >= 0 && side < 4) &&
    new Set(sides).size >= 2
  )
}
export const times = [0, 30, 60, 90]
export function formation(setup) {
  const sides = validSides(setup?.sides)
    ? [...setup.sides]
    : Array.from({ length: Math.min(4, Math.max(2, setup?.teams?.length || 2)) }, (_, i) => i)
  const count = Math.max(...sides) + 1
  return {
    map: mapId(setup?.map),
    sides,
    captains: setup?.captains?.slice(0, sides.length) || [],
    seconds: times.includes(setup?.seconds) ? setup.seconds : 0,
    teams: Array.from({ length: count }, (_, side) =>
      maxCount.map((max, i) => Math.min(max, Math.max(0, setup?.teams?.[side]?.[i] | 0))),
    ),
  }
}
export function enlist(g, setup, create) {
  const plan = formation(setup)
  g.time = plan.seconds || null
  g.plan = plan
  g.reserves = plan.teams.map((row) => row.map((n, i) => Math.max(0, n - units[i].field)))
  for (const [side, counts] of plan.teams.entries()) {
    const captain = g.fighters.find((f) => f.team === side)
    if (!captain) {
      g.reserves[side].fill(0)
      continue
    }
    for (const [type, n] of counts.entries()) {
      const unit = units[type]
      for (let j = 0; j < Math.min(n, unit.field); j++) {
        const offset = [55, 115, -95][type] - Math.floor(j / 3) * 47 + ((j % 3) - 1) * 12
        const lane =
          plan.teams.length > 2
            ? captain.z + (((j * 2 + type) % 5) - 2) * 24
            : [-75, 78, -42, 29, 0][(type + j * 3) % 5]
        const v = create(
          captain.id,
          g.fighters.length,
          Math.max(41, Math.min(g.width - 41, captain.x + captain.dir * offset)),
          lane,
          side,
          unit.role,
          unit.hp,
        )
        v.spawnDir = v.dir = captain.dir
        v.unit = type
        v.rank = j
        v.lane = lane / 2.74
        g.fighters.push(v)
      }
    }
  }
}
export function soldier(H, v) {
  const unit = units[v.unit],
    horse = v.unit === 1,
    bow = v.unit === 2
  const def = {
    id: v.id,
    name: unit.name,
    unit: v.unit,
    hp: v.max,
    mp: 1,
    sp: 100,
    force: 1,
    actions: {},
    specialList: [],
    walkSpeed: unit.speed,
    runSpeed: unit.speed,
    zSpeed: 1,
    jumpPower: 0,
  }
  H.defineChar(def)
  const attack = bow
    ? {
        spawn(f) {
          if (f.actionId !== 'volley' || f.ko) return
          const target = f.ai.target
          const flight = Math.max(5, (Math.abs(target.x - f.x) - 23) / 8.4)
          H.shoot(f, {
            vz: Math.max(-1, Math.min(1, (target.z - f.z) / flight)),
            hx: 23,
            hy: 39,
            vx: 8.4,
            r: 6,
            life: 52,
            clash: true,
            resistance: 1,
            art: 'arrow',
            hit: { dmg: 32, fall: 24, pressure: 39, vx: 1.3, stun: 2, priority: 1 },
          })
        },
      }
    : {
        hit: {
          x: 0,
          y: 14,
          w: horse ? 68 : 48,
          h: 44,
          dmg: horse ? 78 : 42,
          fall: horse ? 125 : 42,
          pressure: horse ? 134 : 58,
          vx: horse ? 5.5 : 1.5,
          stun: horse ? 4 : 2,
          selfStun: 2,
          brk: horse ? 1 : 0,
          priority: 1,
        },
      }
  def.actions.volley = {
    tag: 'attack',
    frames: [
      { t: unit.wind, vx: 0, sfx: 'whoosh' },
      { t: horse ? 14 : 6, vx: horse ? 6.2 : bow ? 0 : 1.65, ...attack },
      { t: horse ? 20 : 13, vx: 0 },
    ],
    next: 'stand',
  }
  return def
}
export class SoldierAI {
  constructor(f, level, lane, rank) {
    this.f = f
    this.lane = lane
    this.level = level
    this.rank = rank
    this.ready = 10 + rank * 9 + f.def.unit * 3
  }
  read() {
    const f = this.f
    if (f.ko || f.hitstop || (!f.action.ctrl && f.tag !== 'guard')) return {}
    const type = f.def.unit,
      u = units[type],
      now = f.pad.frame
    let target,
      best = Infinity
    for (const v of f.world.fighters) {
      if (v.ko || v.team === f.team || v.grabbedBy) continue
      const score =
        Math.abs(v.x - f.x) +
        Math.abs(v.z - f.z) * 2 +
        (v.tag === 'lying' ? 92 : 0) +
        (v.def.unit == null ? (type === 1 ? -115 : type === 2 ? -85 : -30) : 0) +
        (v === this.target ? -18 : 0)
      if (score < best) {
        best = score
        target = v
      }
    }
    if (!target) return {}
    this.target = target
    const dx = target.x - f.x,
      dist = Math.abs(dx),
      dir = Math.sign(dx) || f.facing
    const laneOffset = Math.sign(this.lane) * (3 + this.rank)
    const dz = Math.max(5, Math.min(95, target.z + laneOffset)) - f.z
    const aligned = Math.abs(target.z - f.z) <= (type === 2 ? 8 : 12)
    f.facing = dir
    if (type === 0 && dist < 72 && aligned && target.tag === 'attack' && target.fi < 2 && now % 57 < 24)
      return { G: true }
    if (now >= this.ready && dist < u.reach && aligned && target.canBeHit()) {
      f.setAction('volley')
      this.ready = now + u.wind + u.rest + (4 - this.level) * 6 + this.rank * 2
      return {}
    }
    const ideal = type === 2 ? 212 + this.rank * 21 : type === 1 ? 110 : 47
    const retreat = type !== 0 && dist < ideal - 32 && (dir > 0 ? f.x > 43 : f.x < f.world.width - 43)
    const x = retreat ? -dir : dist > ideal ? dir : 0
    return { left: x < 0, right: x > 0, up: dz < -1, down: dz > 1 }
  }
}
