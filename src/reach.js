// World coordinates. Windup and release read the same footprint. Neither the
// camera nor the sprite scale is involved in deciding whom a strike reaches.
export const tipStart = 85
export const diveCore = (id) => (id === 12 ? [122, 32] : [82, 20])
export const laneDepth = 13
export function copyPoint(f, x = f.x, z = f.z) {
  const front = x + f.facing * 74,
    other = f.copies?.find((c) => !c.ko)
  return {
    x: front > f.world.width - 25 || front < 25 ? x - f.facing * 74 : front,
    z: Math.min(96, Math.max(4, z + ((other?.z ?? z) > 50 ? -18 : 18))),
  }
}
// Capture a location, never a fighter reference. Sidestepping during windup
// evades the whole sequence. A frozen subject takes priority over bystanders.
export function focusPoint(f, range) {
  let selected,
    best = Infinity
  for (const v of f.world.fighters) {
    const dx = Math.abs(v.x - f.x)
    if (v.team === f.team || !v.canBeHit() || dx > range) continue
    const score = dx + Math.abs(v.z - f.z) + (v.def.unit == null ? 0 : 600) - (v.status.freeze ? 1200 : 0)
    if (score < best) {
      selected = v
      best = score
    }
  }
  return selected
    ? { x: selected.x, z: selected.z }
    : {
        x: Math.max(25, Math.min(f.world.width - 25, f.x + f.facing * range)),
        z: f.z,
      }
}
export function plan(f, entry, n = 0, x = f.x, z = f.z, coauthor = false) {
  const id = f.def.id,
    { effect: e, range: r } = entry,
    w = f.world.width
  let dir = f.facing
  const area = (range, depth, options) => ({ x, z, dir, range, depth, ...options })
  const front = (range, depth, rear = 25) => area(range, depth, { front: true, rear: Math.min(range, rear) })
  const bolt = (vx, life, extra) => ({ x, z, dir, flight: { vx, life, hx: 23, hy: 51, r: 12, ...extra } })
  switch (e) {
    case 'riposte': {
      const charged = !!n && (f.hp < f.mem.clawHP || !!f.deflected)
      return area(charged ? 180 : n ? r + 16 : r, charged ? 36 : 28, { second: !!n, charged })
    }
    case 'crossfire': {
      // Both strikes span the same corridor, even at a wall or during an air cast.
      if (n) {
        const first = f.mem.crossing
        return { ...first, x: first.mirror, mirror: first.x, dir: -first.dir, second: true }
      }
      const mirror = Math.max(25, Math.min(w - 25, x + dir * (r - 36)))
      return { ...front(Math.abs(mirror - x) + 36, 40, 36), mirror }
    }
    case 'skyfall':
      return n ? area(136, 36, { plunge: true }) : front(r, 30, 46)
    case 'snapshot':
      return bolt(9, 45, { homing: 0.5, r: n === 2 ? 20 : 13, art: 'spark' })
    case 'exposure':
      return area(n === 2 ? 142 : 108, n === 2 ? 44 : 32, {
        ...(f.mem.focus ?? focusPoint(f, r)),
        volley: n,
      })
    case 'fault': {
      // Each fissure has its own contact frame, even when the caster is in hitstop.
      const center = (n ? f.mem.faultX : x) + dir * (35 + 70 * n)
      return area(41, 27, { x: Math.max(0, Math.min(w, center)) })
    }
    case 'brand':
      return area(90, 26, { x: Math.max(25, Math.min(w - 25, x + dir * 72)) })
    case 'blaze':
      return front(84, 22, 34)
    case 'cyclone':
      return area(r, 35)
    case 'crescent':
      return area(r, 30)
    case 'snowball':
      return bolt(6.3, 56, { hy: 19, r: 16, art: 'snowball' })
    case 'copy':
      return { ...copyPoint(f, x, z), dir, summon: true }
    case 'return':
      return bolt(8, 66, { turn: Math.round(r / 8), art: 'return' })
    case 'pierce':
      return bolt(10, 39, { r: 18, art: 'ice' })
    case 'spread':
      return bolt(7.2, 42, { fan: 1.3, art: 'spark' })
    case 'fan':
      return bolt(7.2, 66, { fan: 0.75 })
    case 'seek':
      return bolt(7.6, 55, { homing: id === 11 ? 0.55 : 0.25, art: 'spark' })
    case 'sleep':
      return bolt(4.8, 84, { homing: 0.3, r: 17 })
    case 'query':
      return f.mem.extra === 3 ? bolt(13, 66, { r: 29, art: 'cannon' }) : bolt(7.2, 66)
    case 'pull':
      return area(225, 52)
    case 'tide':
      return area(350, 70)
    case 'pages':
      return area(100, 28)
    case 'fire':
      return coauthor ? area(225, 50) : area(250, 55)
    case 'stars':
      return area(385, 70)
    case 'dream':
      return area(310, 90)
    case 'spin':
      return area(n ? 148 : 128, 34)
    case 'moon':
      return area(276, 55)
    case 'rise':
      return area(74, 19)
    case 'quake':
      return area(125, 31)
    case 'barrier':
      return area(r, 51)
    case 'cushion':
      return area(r, 24)
    case 'chorus':
    case 'vortex':
      return id === 8 || id === 10 ? area(w, 100, { global: true }) : area(r, e === 'chorus' ? 64 : 53)
    case 'meteor': {
      if (id === 19) {
        const power = f.hp <= f.maxhp * 0.3 ? 3 : 2 - f.hp / f.maxhp
        return area(r * power, 66, { power })
      }
      return area(r, 49, { core: id === 12 || f.fromLanding ? diveCore(id) : null })
    }
    case 'spring':
      return area(r, 18)
    case 'evade':
      return area(r, id === 18 ? 40 : 24)
    case 'break':
      return id === 14 && f.fromLanding ? area(198, 50) : area(r, id === 13 ? 38 : 24)
    case 'sweep':
      return area(r, 30)
    case 'pulse':
      return area(r, 36)
    case 'thrust':
      return { ...front(155, 19), tip: tipStart }
    case 'express':
      if (id === 16) {
        const travel = Math.max(0, Math.min(264, dir > 0 ? w - 25 - x : x - 25))
        return { ...front(travel + 52, 38), travel }
      }
      return front(r, 38, (n ? Math.abs(x - f.mem.rushStart) : 0) + 25)
    case 'dash':
      if (id === 7 && f.status.shield > 0) {
        let dash = 148
        for (const v of f.world.fighters) {
          const ahead = (v.x - x) * dir
          if (v.team !== f.team && !v.ko && ahead > 0 && Math.abs(v.z - z) <= 30)
            dash = Math.min(dash, Math.max(0, ahead - 46))
        }
        const before = x
        x = Math.max(25, Math.min(w - 25, x + dash * dir))
        return { ...front(188, 30), dash: Math.abs(x - before) }
      }
      if (id === 11 && f.armed?.size) {
        for (const target of f.armed) {
          if (target.ko || !target.canBeHit()) continue
          const behind = target.x - target.facing * 50
          x = behind < 25 || behind > w - 25 ? target.x + target.facing * 50 : behind
          z = target.z
          dir = Math.sign(target.x - x)
          return { ...front(Math.max(69, r - 39), 19), blink: true }
        }
      }
      return front(Math.max(69, r - 39), 19)
    case 'flurry':
      return front(Math.max(69, r - 16), 19)
  }
}
export function bounds(a) {
  const back = a.front ? a.rear : a.range
  return {
    left: a.x - (a.dir > 0 ? back : a.range),
    right: a.x + (a.dir > 0 ? a.range : back),
    near: a.z - a.depth,
    far: a.z + a.depth,
  }
}
export function inBounds(b, v) {
  return v.x >= b.left && v.x <= b.right && v.z >= b.near && v.z <= b.far
}
export function inStrike(box, caster, target) {
  return inBounds(box, target) && Math.abs(target.y - caster.y) <= 145
}
// Estimate the first contact before it fires. On release we replace this with
// the actual footprint, including movement, wall clamps and target changes.
export function windup(f, entry) {
  const frames = f.action.frames
  const left = f.fi === 0 ? frames[0].t - f.ft : 0
  let x = f.x,
    z = f.z,
    vx = f.vx
  for (let i = 0; i <= left; i++) {
    if (i === left && frames[1].vx != null) vx = frames[1].vx * f.facing
    x = Math.max(25, Math.min(f.world.width - 25, x + vx))
    if (!f.airborne()) vx *= 0.79
    else z = Math.max(4, Math.min(96, z + f.vz))
  }
  return plan(f, entry, 0, x, z)
}
