import { pageSize } from './catalog.js'
// Keep only the selected fighters and the current page decoded.
export function loadout(state, images, get, drop) {
  const pending = new Map()
  let last = '',
    active = new Map()
  return () => {
    const ids = state.battle
      ? state.battle.fighters.slice(0, state.battle.captains).map((f) => f.id)
      : [state.first, state.second]
    const units = !!state.draft || state.battle?.fighters.some((f) => f.unit != null)
    const key = [!!state.battle, units, state.page, ...ids].join('/')
    if (last !== key) {
      last = key
      const needed = new Map([['heads.png', 'heads.png']])
      if (units) needed.set('troops.png', 'troops.png')
      for (const id of ids) {
        const file = 'pose' + id + '.png'
        needed.set(file, file)
      }
      if (!state.battle)
        for (const id of [...ids, ...Array.from({ length: pageSize }, (_, i) => state.page * pageSize + i)])
          needed.set(id, id + '.png')
      for (const [id, name] of active)
        if (!needed.has(id)) {
          pending.delete(name)
          drop(name)
          delete images[id]
        }
      active = needed
    }
    let ready = true
    for (const [id, name] of active) {
      if (images[id]) continue
      const now = performance.now()
      let wait = pending.get(name)
      if (!wait) {
        wait = { start: now, retry: now + 800, delay: 800 }
        pending.set(name, wait)
      }
      let img = get(name)
      // A failed image stays cached on both hosts. Release it before retrying.
      if (!img && now >= wait.retry) {
        drop(name)
        wait.delay = Math.min(15000, wait.delay * 3)
        wait.retry = now + wait.delay
        img = get(name)
      }
      if (img) {
        images[id] = img
        pending.delete(name)
      } else if (now - wait.start < 1500) ready = false
    }
    return ready
  }
}
