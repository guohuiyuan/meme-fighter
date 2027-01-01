import { match, step } from './combat.js'
import { engineWorld } from './duel.js'
import { plan } from './reach.js'

// Run a local demonstration with the real combat rules. Never install this
// match in the save state, scoring, network, sound or input handlers.
export function rehearsal(id, other, entry, sampleDistance) {
  let game, elapsed, wind, peak
  function restart() {
    game = match(id, other, false, 1, false, true)
    const [actor, target] = engineWorld(game).fighters
    const shape = plan(actor, entry)
    const ranged =
      entry.effect === 'exposure' ||
      !!shape.flight ||
      shape.front ||
      ['fault', 'brand', 'crescent'].includes(entry.effect)
    const positions = {
      crossfire: 175,
      riposte: 96,
      exposure: 216,
      skyfall: 100,
      snapshot: 265,
      fault: 235,
      brand: 82,
      crescent: 235,
      blaze: 144,
    }
    const distance =
      sampleDistance ?? positions[entry.effect] ??
      (shape.summon
        ? 214
        : shape.flight
          ? shape.flight.turn
            ? 135
            : 208
          : shape.global
            ? 213
            : shape.tip
              ? 137
              : shape.core
                ? 100
                : Math.min(195, Math.max(59, shape.range * 0.75)))
    actor.x = ranged ? 94 : 264
    target.x = actor.x + distance
    wind = actor.actions[entry.key].frames[0].t
    const hold = {
      crossfire: 12,
      riposte: 5,
      exposure: 24,
      skyfall: 5,
      snapshot: 18,
      fault: 14,
      cyclone: 14,
      brand: 6,
      crescent: 5,
      blaze: 8,
      snowball: 19,
    }
    peak = wind + (hold[entry.effect] ?? (shape.flight ? (shape.flight.fan ? 22 : 14) : 5))
    elapsed = 0
    game.demo = entry
    const scale = game.width / actor.world.width
    const reach =
      shape.flight || shape.summon || ['crescent', 'exposure'].includes(entry.effect)
        ? game.width
        : shape.range * scale
    const left = Math.max(0, actor.x * scale - Math.max(100, shape.front ? 0 : reach))
    const right = Math.min(game.width, Math.max(target.x * scale + 126, actor.x * scale + reach))
    game.demoView = { cam: (left + right) / 2, span: right - left + 90 }
    step(game, 1 / 60, { [entry.key]: true })
  }
  restart()
  return {
    get game() {
      return game
    },
    update(dt) {
      elapsed += dt
      // Show the active frame at full reach (or the bolt in flight) before resuming.
      const tick =
        elapsed < 0.4
          ? Math.max(1, Math.ceil((peak * elapsed) / 0.4))
          : peak + Math.max(0, Math.floor((elapsed - 1.24) * 45))
      if (tick > wind + 111) {
        restart()
        return
      }
      while (game.tick < tick && !game.end) step(game, 1 / 60)
      game.sounds.length = 0
    },
  }
}
