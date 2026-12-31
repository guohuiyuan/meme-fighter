import { compact } from './catalog.js'
export const levels = ['', '简单', '普通', '困难', '极难']
export const winPoints = [0, 2, 3, 4, 6]
export const locked = (s, id) => !!s.gate && s.gate !== 'open' && !s.verified && compact(id)
export function settle(s, g) {
  if (!g.end || g.reward || g.auto || g.local || g.raid || g.debugUsed || !g.participated) return
  const points = g.winner === 0 ? winPoints[g.difficulty] : 1
  s.points += points
  g.reward = { points }
}
export function snapshot(s) {
  return JSON.stringify({
    v: 1,
    points: s.points,
    difficulty: s.difficulty,
    mute: s.mute,
    musicOff: s.musicOff,
  })
}
export function restore(s, text, changed = new Set()) {
  const v = JSON.parse(text)
  if (
    v?.v !== 1 ||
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
  for (const k of ['difficulty', 'mute', 'musicOff']) if (!changed.has(k)) s[k] = v[k]
}
export function initProgress(s) {
  s.points ??= 0
  s.difficulty ??= 2
  s.mute ??= false
  s.musicOff ??= false
}
