// Local presentation only. Never use a tier to pace the simulation or send it to peers.
export function pixelRatio(w, h, dpr, budget, tier = 0) {
  const cap = tier === 2 ? 1.2 : tier === 1 ? 1.6 : 2
  const pixels = tier === 2 ? 800000 : tier === 1 ? 1500000 : budget
  return Math.min(dpr || 1, cap, Math.sqrt(pixels / (w * h)))
}

export function adaptiveQuality(host) {
  let battle,
    tier = 0,
    elapsed = 0,
    frames = 0,
    slow = 0,
    stable = 0,
    cooldown = 0
  function apply(next) {
    if (tier === next) return
    host.quality = tier = next
    host.resizeSurface?.()
  }
  function clearWindow() {
    elapsed = frames = slow = 0
  }
  return (game, dt) => {
    if (!host.mobile) return
    if (battle !== game) {
      battle = game
      clearWindow()
      stable = cooldown = 0
      apply(game && game.fighters.length >= 24 ? 1 : 0)
      return
    }
    if (!game) return
    // Do not count returning from the background or loading a scene as overload.
    if (!(dt > 0 && dt < 0.25)) {
      clearWindow()
      stable = 0
      return
    }
    elapsed += dt
    frames++
    if (dt > 0.025) slow++
    if (elapsed < 0.5) return
    const average = elapsed / frames
    cooldown = Math.max(0, cooldown - elapsed)
    stable = average <= 0.0176 && slow <= frames * 0.05 ? stable + elapsed : 0
    if (tier < 2 && (average > 0.0205 || slow >= frames * 0.2)) {
      apply(tier + 1)
      cooldown = 6
      stable = 0
    } else if (tier && !cooldown && stable >= 4) {
      // The approach is much cheaper than the first clash. Wait through it before
      // trying full resolution, but do not delay recovery from the lowest tier.
      if (tier === 1 && stable < 10 && game.fighters.filter((f) => f.hp > 0).length >= 24) {
        clearWindow()
        return
      }
      apply(tier - 1)
      stable = 0
    }
    clearWindow()
  }
}
