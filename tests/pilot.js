// Test-only controller. No navigation assistance is shipped in the game.
export function pilot(g) {
  const f = g.fighters[0],
    v = g.fighters[f.target]
  if (!v || !v.hp) return {}
  const dx = v.x - f.x,
    d = Math.abs(dx),
    gap = v.z - f.z
  const lined = Math.abs(gap) < 50
  return {
    x: d > 85 || Math.sign(dx) !== f.dir ? Math.sign(dx) : 0,
    z: Math.abs(gap) > 19 ? Math.sign(gap) : 0,
    attack: d < 108 && lined,
    skill: !f.cool && d < 175 && lined && f.energy >= 20 && f.energy < 83,
    ult: f.energy >= 100 && d < 251,
  }
}
