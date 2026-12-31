import { definition, pose } from './motion.js'

function world(f, [a, b, low, high, depth]) {
  return {
    left: f.x + (f.dir > 0 ? a : -b),
    right: f.x + (f.dir > 0 ? b : -a),
    bottom: f.y + low,
    top: f.y + high,
    z: f.z,
    depth,
  }
}
export function hurtBox(f) {
  if (!f.hp || f.immune || f.fallen || f.caught != null) return null
  const p = pose(f)
  const size =
    f.role === 'heavy'
      ? 0.77
      : f.role === 'guard'
        ? f.team === 1
          ? 0.64
          : 0.82
        : f.role === 'boss'
          ? 1.16
          : 1
  const height = p === 14 ? 86 : f.tumble ? 105 : p === 1 ? 135 : p === 13 ? 142 : 158
  const lean = p === 8 || p === 9 || p === 11 ? 10 : 0
  return world(f, [-32 + lean, 32 + lean, 5, height * size, 20])
}
export function attackBox(f) {
  const strike = definition(f)?.frames[f.move.frame]?.strike
  if (!strike) return null
  return { ...world(f, strike.box), strike }
}
export function projectileBox(s) {
  const r = s.arc ? 56 : 20
  return { left: s.x - 21, right: s.x + 21, z: s.z, depth: s.arc ? 41 : 28, bottom: s.y - r, top: s.y + r }
}
export function overlaps(a, b) {
  return (
    !!a &&
    !!b &&
    a.right >= b.left &&
    b.right >= a.left &&
    a.top >= b.bottom &&
    b.top >= a.bottom &&
    Math.abs(a.z - b.z) <= a.depth + b.depth
  )
}
// Gather before applying interruptions. A trade must survive either fighter losing its action.
export function contacts(fighters) {
  const list = []
  const bodies = fighters.map(hurtBox)
  for (const f of fighters) {
    const a = attackBox(f)
    if (!a) continue
    const m = f.move
    for (const v of fighters) {
      if (v.team === f.team || !overlaps(a, bodies[v.i])) continue
      const key = v.i * 2 + a.strike.group
      if (m.hits.includes(key)) continue
      m.hits.push(key)
      list.push({ f, v, m, strike: a.strike, dir: Math.sign(v.x - f.x) || f.dir })
    }
  }
  return list
}
