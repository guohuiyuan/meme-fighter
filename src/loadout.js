import { pageSize } from './catalog.js'
// Keep only the selected fighters and the current page decoded.
export function loadout(state, images, get, drop) {
  let last = '',
    active = new Map()
  return () => {
    const ids = state.battle ? state.battle.fighters.map((f) => f.id) : [state.first, state.second]
    const key = [!!state.battle, state.page, ...ids].join('/')
    if (last !== key) {
      last = key
      const needed = new Map([['heads.png', 'heads.png']])
      for (const id of ids) {
        const file = 'pose' + id + '.png'
        needed.set(file, file)
      }
      if (!state.battle)
        for (const id of [...ids, ...Array.from({ length: pageSize }, (_, i) => state.page * pageSize + i)])
          needed.set(id, id + '.png')
      for (const [id, name] of active)
        if (!needed.has(id)) {
          drop(name)
          delete images[id]
        }
      active = needed
    }
    let ready = true
    for (const [id, name] of active) {
      if (!images[id]) images[id] = get(name)
      if (!images[id]) ready = false
    }
    return ready
  }
}
