import { compact } from './catalog.js'
import { rank, models } from './models.js'
export const levels = ['', '简单', '普通', '困难', '极难']
export const winPoints = [0, 2, 3, 4, 6]
const prices = { B: 0, A: 6, S: 12, SS: 24 }
export const gifts = ['A', 'S']
export const starter = models.findIndex((_, id) => rank(id) === 'B')
const valid = (id) => Number.isInteger(id) && id >= 0 && id < models.length
export const freePick = (s, id) => gifts.includes(rank(id)) && !s.claimed?.includes(rank(id))
export const canVerify = (s, id) => compact(id) && ['follow', 'triple'].includes(s.gate)
export const price = (id) => prices[rank(id)]
export function locked(s, id) {
  if (!valid(id)) return true
  if (!price(id) || s.owned?.includes(id) || (s.gate === 'open' && compact(id))) return false
  return !(s.verified && canVerify(s, id))
}
export function redeem(s, id) {
  if (!valid(id) || !locked(s, id) || s.loadingProgress || !Number.isSafeInteger(s.points)) return false
  if (freePick(s, id)) {
    // Remember the tier at claim time, even if the fighter's rank changes later.
    s.claimed.push(rank(id))
  } else {
    const cost = price(id)
    if (s.points < cost) return false
    s.points -= cost
  }
  s.owned.push(id)
  return true
}
export function settle(s, g) {
  if (!g.end || g.reward || g.auto || g.local || g.online || g.raid || g.debugUsed || !g.participated) return
  const points = g.winner === (g.sides?.[0] ?? 0) ? winPoints[g.difficulty] : 1
  s.points += points
  g.reward = { points }
}
export function snapshot(s) {
  return JSON.stringify({
    v: 2,
    owned: s.owned ?? [],
    claimed: s.claimed ?? [],
    points: s.points,
    difficulty: s.difficulty,
    mute: s.mute,
    musicOff: s.musicOff,
  })
}
export function restore(s, text, changed = new Set()) {
  const v = JSON.parse(text)
  if (
    (v?.v !== 1 && v?.v !== 2) ||
    (v.v === 2 &&
      (!Array.isArray(v.owned) ||
        !v.owned.every(valid) ||
        new Set(v.owned).size !== v.owned.length ||
        !Array.isArray(v.claimed) ||
        !v.claimed.every((t) => gifts.includes(t)) ||
        new Set(v.claimed).size !== v.claimed.length ||
        v.claimed.length > v.owned.length)) ||
    !Number.isSafeInteger(v.points) ||
    v.points < 0 ||
    !Number.isSafeInteger(v.points + s.points) ||
    !Number.isInteger(v.difficulty) ||
    !levels[v.difficulty] ||
    typeof v.mute !== 'boolean' ||
    typeof v.musicOff !== 'boolean'
  )
    throw Error('Invalid save')
  s.points += v.points
  if (v.v === 2) {
    s.owned = [...new Set([...(s.owned ?? []), ...v.owned])]
    s.claimed = [...new Set([...(s.claimed ?? []), ...v.claimed])]
  }
  for (const k of ['difficulty', 'mute', 'musicOff']) if (!changed.has(k)) s[k] = v[k]
}
export function initProgress(s) {
  s.owned ??= []
  s.claimed ??= []
  s.points ??= 0
  s.difficulty ??= 2
  s.mute ??= false
  s.musicOff ??= false
}
