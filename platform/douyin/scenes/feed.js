import { menu } from '../src/menu.js'
import { starter } from '../src/progress.js'
import { hit } from '../src/paint.js'
import { createAssetScope } from '../asset-scope.js'
export function createScene(h) {
  const scope = createAssetScope(),
    images = []
  const s = h.store
  s.first ??= starter
  s.second ??= 1
  for (const i of [s.first, s.second]) scope.image('assets/' + i + '.png').then((img) => (images[i] = img))
  let zones = [],
    press,
    now = 0
  return {
    draw() {
      zones = menu(h, s, images, now, true, press ? 'enter' : '')
    },
    update(dt) {
      now += dt
    },
    cancel() {
      press = null
    },
    pointer(type, p, id) {
      if (type === 'pointerdown' && hit(zones[0], p)) press = { ...p, id, time: now }
      if (!press || press.id !== id) return
      if (type === 'pointercancel' || Math.hypot(p.x - press.x, p.y - press.y) > 16) press = null
      if (type === 'pointerup' && press) {
        const valid = now - press.time < 0.48 && hit(zones[0], p)
        press = null
        if (valid) return 'enter'
      }
    },
    dispose() {
      scope.dispose()
    },
  }
}
