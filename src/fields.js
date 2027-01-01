// Simulation space only. One patch per caster, with pulses on the world
// clock so a caster's recoil or hitstop cannot shift the pulse timing.
const shapes = {
  brand: { interval: 18, pressure: 56, damage: 19 },
  moon: { offset: 158, radius: 103, depth: 25, interval: 24, pressure: 72, damage: 14 },
  echo: { offset: 0, radius: 145, depth: 34, interval: 30, pressure: 82, damage: 16 },
}
export function placeField(owner, kind, strike) {
  const world = owner.world,
    shape = shapes[kind]
  const x = strike?.x ?? Math.max(25, Math.min(world.width - 25, owner.x + owner.facing * shape.offset))
  world.fields.set(owner, {
    ...shape,
    ...(strike && { radius: strike.range, depth: strike.depth }),
    kind,
    x,
    z: owner.z,
    origin: owner.x,
    dir: owner.facing,
    start: world.time,
  })
}
export function insideField(zone, target) {
  const dx = (zone.x - target.x) / zone.radius,
    dz = (zone.z - target.z) / zone.depth
  return dx * dx + dz * dz <= 1
}
export function updateFields(world) {
  for (const [owner, zone] of world.fields) {
    if (owner.ko) {
      world.fields.delete(owner)
      continue
    }
    const age = world.time - zone.start
    if (!age || age % zone.interval) continue
    const last = age === 3 * zone.interval
    for (const v of world.fighters) {
      if (v.team === owner.team || v.y > 28 || !v.canBeHit() || v.broken || !insideField(zone, v)) continue
      const dir = Math.sign(v.x - zone.origin) || zone.dir
      v.takeHit(
        {
          ranged: true,
          art: zone.kind + 'Field',
          incoming: dir,
          pressure: zone.pressure,
          priority: 1,
          dmg: zone.damage,
          stun: 2,
          fall: 24,
          vx: last ? 6 : zone.kind === 'echo' ? -1 : 0,
          vy: last ? 5 : 0,
          knockdown: last,
        },
        owner,
        world,
      )
    }
    if (last) world.fields.delete(owner)
  }
}
