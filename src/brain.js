function rand(g) {
  g.seed = (Math.imul(1664525, g.seed) + 1013904223) >>> 0
  return g.seed / 4294967296
}
export const troop = (f) => f.role === 'guard' || f.role === 'heavy'
export function enemy(g, f) {
  let pick = null,
    d = Infinity
  for (const v of g.fighters)
    if (v.team !== f.team && v.hp) {
      const dist = Math.hypot(v.x - f.x, 1.47 * (v.z - f.z)) + (v.fallen ? 80 : 0)
      if (dist < d) {
        pick = v
        d = dist
      }
    }
  return pick
}

export function think(g, f, v, r) {
  const b = f.brain
  if (b.next > 0) return b.act
  const small = troop(f)
  b.next = (small ? 0.17 : 0.083) + rand(g) * 0.083
  const dx = v.x - f.x,
    d = Math.abs(dx),
    dir = Math.sign(dx) || f.dir,
    gap = v.z - f.z
  const lined = Math.abs(gap) < 39
  const roll = rand(g)
  const a = {}
  b.act = a
  if (f.caught != null || f.stun || f.fallen || f.tumble) return a
  const incoming = g.shots.some(
    (s) =>
      s.delay <= 0 &&
      g.fighters[s.i].team !== f.team &&
      s.dir * (f.x - s.x) > 0 &&
      s.dir * (f.x - s.x) < 155 &&
      Math.abs(f.z - s.z) < 52,
  )
  const threatened = lined && d < 131 && v.move && !v.move.fired && v.dir === -dir
  if (f.move && !f.move.cancel) return a
  if (!small && !f.move && (incoming || threatened) && roll < 0.44) {
    if (incoming && roll < 0.19 && f.stamina > 30) a.jump = true
    else {
      a.guard = true
      a.x = dir
      b.next = 0.19
    }
    return a
  }
  if (g.raid && f.team === 0 && f.x > g.fighters[0].x + 215 && d > 108) a.x = -0.7
  else if (b.wait > 0) {
    a.x = d > 190 ? dir : d < 84 ? -dir * 0.46 : 0
  } else if (!small && f.energy >= 100 && d < 340) {
    a.ult = true
    b.wait = 1.1
  } else if (!small && !f.cool && f.energy >= 20 && f.energy < 79 && d < r.range && roll < 0.54 && lined) {
    a.skill = true
    a.x = dir
    b.wait = 0.62
  } else if (d > 98 || !lined) {
    if (d > 78) a.x = dir
    if (!small && d > 235 && roll < 0.036) a.jump = true
  } else if (!small && f.move?.name === 'launch' && f.move.confirmed && f.stamina >= 18 && roll < 0.48) {
    a.jump = true
    a.attack = true
  } else if (!small && v.stagger && d < 119 && roll < 0.2) {
    a.guard = a.attack = true
  } else if (roll < 0.1) {
    a.x = -dir
    b.wait = 0.22
  } else {
    a.attack = true
    a.x = dir
    if (small) b.wait = 0.72 + rand(g) * 0.74
    else if (f.chain === 2) b.wait = 0.72 + rand(g) * 0.56
  }
  if (Math.abs(gap) > 18) a.z = Math.max(-1, Math.min(1, gap / 67))
  return a
}
