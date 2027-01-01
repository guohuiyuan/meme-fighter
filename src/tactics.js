// Decisions use visible moves and the fighter's own resources. No future inputs.
const affordable = (f, key) => f.actions[key] && f.mp >= f.actions[key].mp

// Guard the first few windup frames so the roll also covers the return stroke.
// Roll away from a fixed lens, or through the caster to punish a swap.
export function dodgeSequence(f, t, master) {
  if (t.tag !== 'special' || t.fi !== 0 || t.ft < (master ? 3 : 5) || f.sp < 36) return
  const effect = t.action.effect
  const multi =
    effect === 'moon' ||
    effect === 'stars' ||
    effect === 'flurry' ||
    effect === 'cyclone' ||
    effect === 'chorus'
  const heavy = effect === 'thrust' || effect === 'break' || effect === 'quake' || effect === 'fault'
  if (
    !multi &&
    !heavy &&
    effect !== 'crossfire' &&
    effect !== 'exposure' &&
    effect !== 'riposte' &&
    effect !== 'skyfall'
  )
    return
  const away = Math.sign(f.x - t.x) || -f.facing
  let dir = -away
  if (effect === 'exposure') {
    const point = t.mem.focus
    if (!point || Math.abs(f.x - point.x) > 142 || Math.abs(f.z - point.z) > 44) return
    dir = Math.sign(f.x - point.x) || away
    if ((dir > 0 ? f.world.width - 25 - f.x : f.x - 25) < 150) dir *= -1
  } else {
    const dz = Math.abs(f.z - t.z)
    if (!multi && dz > (effect === 'crossfire' ? 40 : 36)) return
    const gap = (f.x - t.x) * t.facing
    if (multi) {
      if (effect !== 'chorus' && Math.abs(gap) > (t.action.range ?? (effect === 'stars' ? 385 : 276))) return
    } else if (heavy) {
      if (Math.abs(gap) > (effect === 'thrust' ? 174 : (t.action.range ?? 125)) || dz > 24) return
      if (effect === 'fault' && (gap < 0 || gap > 220)) return
    } else if (effect === 'crossfire') {
      if (gap < -36 || gap > t.action.range) return
      if (gap > 175) dir = away
    } else {
      if (Math.abs(gap) > 145) return
      dir = away
    }
  }
  // A late roll through the first two light volleys leaves room to clear the third.
  const waitUntil = effect === 'exposure' || multi ? 11 : effect === 'crossfire' || effect === 'fault' ? 6 : 4
  if (t.ft < waitUntil) {
    f.facing = -away
    return { G: true }
  }
  f.facing = dir
  if (f.requestAction('rollGround')) return {}
}

// Convert a confirmed jab or two grab hits into the character's own close-range route.
export function closeRoute(f, t) {
  const guard = t.tag === 'guardHit' || t.tag === 'guard'
  const primary = f.actions.skill.effect
  if (guard && affordable(f, 'slam') && ['break', 'quake', 'fault', 'brand'].includes(f.actions.slam.effect))
    return 'slam'
  switch (primary) {
    case 'pierce':
      return affordable(f, 'lift') ? 'lift' : 'skill'
    case 'snapshot':
      return !guard && affordable(f, 'lift') && f.mp >= f.actions.lift.mp + f.actions.ult.mp
        ? 'lift'
        : 'skill'
    case 'seek':
      if (f.actions.lift?.effect === 'riposte') return guard && affordable(f, 'ult') ? 'ult' : 'skill'
      return 'slam'
    case 'spread':
    case 'blaze':
      if (affordable(f, 'ult')) return 'ult'
      return 'skill'
    case 'return':
      return 'slam'
    case 'pages':
      if (f.copies?.some((c) => !c.ko) && affordable(f, 'ult')) return 'ult'
      return 'slam'
    case 'dash':
      if (f.actions.ult.effect === 'cyclone' && affordable(f, 'ult')) return 'ult'
      if (f.actions.ult.effect === 'barrier' && !f.status.shield && affordable(f, 'ult')) return 'ult'
      return 'skill'
    case 'evade':
      return 'lift'
    case 'cushion':
      return affordable(f, 'ult') ? 'ult' : 'slam'
    case 'thrust':
      return affordable(f, 'ult') && !guard ? 'ult' : 'slam'
    default:
      return 'skill'
  }
}

// Only bias the ordinary pool when a move has a concrete positional payoff.
export function preferredMove(f, t, d) {
  const guard = t.tag === 'guard' || t.tag === 'guardHit'
  const canUlt = affordable(f, 'ult')
  switch (f.actions.skill.effect) {
    case 'snapshot':
      if (!guard && d < 136 && canUlt && f.mp >= f.actions.lift.mp + f.actions.ult.mp) return 'lift'
      return guard || d > 320 ? 'skill' : 'ult'
    case 'pierce':
      if (d <= 115) return 'lift'
      return guard && d < 245 ? 'ult' : 'skill'
    case 'seek':
      if (f.actions.ult.effect === 'crossfire') {
        if (guard && canUlt) return 'ult'
        if (d < 108) return 'lift'
        if (d < 300 && f.mp >= f.actions.skill.mp + f.actions.slam.mp) return 'skill'
      } else if (d >= 210 && canUlt) return 'ult'
      break
    case 'pull':
      if (canUlt && (guard || d > 190)) return 'ult'
      if (d <= 190) return 'skill'
      break
    case 'sleep':
      if (canUlt && d < 305) return 'ult'
      break
    case 'spin':
      if (d < 276 && canUlt && !guard) return 'ult'
      if (guard && d < f.actions.slam.range) return 'slam'
      break
    case 'spread':
      if (d < 120 && canUlt) return 'ult'
      break
    case 'break':
      if (d < 168 && f.mp >= f.actions.skill.mp + f.actions.ult.mp) return 'skill'
      break
    case 'cushion':
      if (canUlt && d <= f.actions.ult.range) return 'ult'
      if (d > 175) return 'slam'
      break
  }
}

// During a real opening, favor attacks whose first contact fits in the remaining frames.
// The ordinary jab still wins short openings and costs no MP.
export function punishMove(f, d, left) {
  if (left < 7) return
  switch (f.actions.skill.effect) {
    case 'snapshot':
      if (d < 142 && f.mp >= f.actions.lift.mp + f.actions.ult.mp) return 'lift'
      if (left >= 14 && d <= 410) return 'ult'
      break
    case 'pierce':
      if (d <= 122) return 'lift'
      break
    case 'pull':
      if (d >= 75 && d <= 225) return 'skill'
      if (d > 225 && d <= 350 && left >= 14) return 'ult'
      break
    case 'sleep':
      if (d <= 310 && left >= 14) return 'ult'
      break
    case 'spread':
      if (d < 120 && left >= 14) return 'ult'
      break
    case 'break':
      if (d <= 175 && left >= 13) return 'skill'
      break
    case 'seek':
      if (f.actions.ult.effect === 'crossfire' && left >= 14 && d <= 350) return 'ult'
      break
    case 'thrust':
      if (d > 100 && d < 170) return 'skill'
      break
    case 'dash':
      if (f.actions.ult.effect === 'cyclone' && d <= 138 && left >= 14) return 'ult'
      break
  }
}

// Read the closest projectile in this lane, even if it came from behind.
export function meetShot(f, master, random) {
  const lift = f.actions.lift
  let shot,
    closest = Infinity
  for (const p of f.world.projs) {
    if (p.dead || p.team === f.team || (f.x - p.x) * p.vx <= 0 || p.touched.has(f)) continue
    const time = Math.max(0, (Math.abs(f.x - p.x) - p.r - 15) / Math.abs(p.vx))
    if (time > 11 || time >= closest || Math.abs(p.z - f.z + p.vz * time) > 13) continue
    if (p.y + (p.vy || 0) * time > 110 + p.r) continue
    closest = time
    shot = p
  }
  if (!shot) return
  const parry = lift?.frames[1]?.reflect
  const wind = lift?.frames[0].t
  if (
    shot.resistance &&
    parry &&
    parry.power >= shot.resistance &&
    closest >= wind &&
    closest <= wind + 4 &&
    f.mp >= lift.mp &&
    random() < (master ? 0.9 : 0.35)
  ) {
    f.facing = -shot.facing
    if (f.requestAction('lift')) return {}
  }
  if (closest > 6) return
  f.facing = -shot.facing
  const packet = shot.hit
  if (
    f.sp >= 36 &&
    (packet.art === 'snapshot' ||
      packet.art === 'query' ||
      packet.art === 'seek' ||
      f.pressure + (packet.pressure || 0) > 180) &&
    f.requestAction('rollGround')
  )
    return {}
  return { G: true }
}
