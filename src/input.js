// Guard prefixes, double taps and buffered actions use the simulation clock.
// A press during hit stop is sampled immediately, but its lifetime does not tick down.
export function controller() {
  return { last: {}, side: 0, tap: 0, tapExpiry: -1, prefix: -1, pending: null }
}
export function sample(f, a, tick) {
  const pad = f.pad
  const press = (k) => a.pressed?.[k] || (a[k] && !pad.last[k])
  const side = Math.abs(a.x) > 0.52 ? Math.sign(a.x) : 0
  const depth = Math.abs(a.z) > 0.48 ? Math.sign(a.z) : 0
  if (side && side !== pad.side) {
    if (pad.tap === side && tick <= pad.tapExpiry && f.stamina >= 12) f.runDir = side
    pad.tap = side
    pad.tapExpiry = tick + 16
  }
  if (!side || f.stamina < 1) f.runDir = 0
  pad.side = side
  if (press('guard')) pad.prefix = tick + 25
  const armed = a.guard || pad.prefix >= tick
  let action
  if (press('ult')) action = 'ult'
  else if (press('skill')) action = 'skill'
  else if (press('jump')) action = armed && f.energy >= 100 && !f.tumble && !f.fallen ? 'ult' : 'jump'
  else if (press('roll') || press('dash') || (press('guard') && f.runDir && !f.y)) action = 'dash'
  else if (press('attack')) action = armed ? 'command' : 'attack'
  if (action) {
    pad.pending = { action, side, depth, until: tick + 10 }
    pad.prefix = -1
  } else if (pad.pending?.until < tick) {
    const k = pad.pending.action
    if (!a[k] || !['ult', 'skill', 'jump', 'dash'].includes(k)) pad.pending = null
  }
  pad.last = a
}
export function intent(f, manual) {
  const p = f.pad
  if (p.pending) return p.pending
  const a = p.last
  // Held basic attacks repeat. Other controls require a new press.
  return { action: manual && a.attack && !a.guard ? 'attack' : null, side: p.side, depth: 0 }
}
