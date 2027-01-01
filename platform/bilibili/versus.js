import { roomArmies, validSides } from '../../src/troops.js'
import { models } from '../../src/models.js'
import { maps } from '../../src/maps.js'

const version = 'arena-4-v15'
const windowSize = 75
const validRating = (n) => Number.isInteger(n) && n >= 400 && n <= 2600
export const strength = (elo) => elo
const storageKey = 'pk_v1'
export const saveProfile = (toy, stats) => toy.setCloudStorage({ [storageKey]: JSON.stringify(stats) })
export async function profile(toy) {
  const data = await toy.getCloudStorage([storageKey])
  const saved = JSON.parse(data[storageKey] || '{}')
  return {
    elo: validRating(saved.elo) ? saved.elo : 1200,
    streak:
      Number.isSafeInteger(saved.streak) && saved.streak > 0 && saved.streak < 16777215 ? saved.streak : 0,
  }
}
export async function score(toy, me, id, against, outcome) {
  const expected = 1 / (1 + 10 ** ((against - strength(me.elo, id)) / 400))
  const elo = Math.min(2600, Math.max(400, me.elo + Math.round(32 * (outcome - expected))))
  const streak = outcome === 1 ? me.streak + 1 : 0
  await saveProfile(toy, { elo, streak })
  if (streak) await toy.submitScore({ board: 1, score: streak, scoreNote: models[id].family })
  return { elo, streak }
}
export function closest(rooms, power) {
  return rooms
    .filter(
      (r) =>
        r.members === 1 &&
        r.maxMembers === 2 &&
        r.props?.mode === version &&
        Number.isInteger(r.props.power) &&
        Math.abs(r.props.power - power) <= windowSize,
    )
    .sort((a, b) => Math.abs(a.props.power - power) - Math.abs(b.props.power - power))[0]
}
export async function findMatch(api, power, map) {
  const where = { mode: version, power: { gte: power - windowSize, lte: power + windowSize } }
  const { rooms } = await api.list({ where, limit: 50, order: 'asc' })
  const best = closest(rooms, power)
  if (best) {
    try {
      return await api.join({ roomId: best.roomId })
    } catch (e) {
      if (!['room_full', 'room_closed', 'room_not_found', 'not_found', 'room_lost'].includes(e.code)) throw e
    }
  }
  // Atomic join-or-create covers simultaneous searches.
  return api.join({
    match: where,
    createIfNone: { open: true, visible: true, maxMembers: 2, props: { mode: version, power, map, army: 0 } },
  })
}
export const privateOptions = (map, army) => ({
  maxMembers: 4,
  open: true,
  visible: false,
  props: { mode: version + '-seats', map, army },
})
export function validSeats(sides, bots, humans) {
  return (
    validSides(sides) &&
    Array.isArray(bots) &&
    sides.length === humans + bots.length &&
    bots.every((id) => Number.isInteger(id) && !!models[id])
  )
}
export function validRoom(room, ranked, power) {
  const { mode, map, army, power: host } = room.props
  if (
    !Number.isInteger(map) ||
    !maps[map] ||
    !Number.isInteger(army) ||
    army < 0 ||
    army >= roomArmies.length
  )
    return false
  return ranked
    ? mode === version &&
        room.maxMembers === 2 &&
        army === 0 &&
        Number.isInteger(host) &&
        Math.abs(power - host) <= windowSize
    : mode === version + '-seats' && room.maxMembers === 4
}
const actions = ['attack', 'jump', 'guard', 'skill', 'lift', 'slam', 'ult', 'roll']
const pressOffset = 4 + actions.length
const frameLimit = 2 ** (pressOffset + actions.length)
function pack(input) {
  const axis = (n) => (n > 0.33 ? 2 : n < -0.33 ? 0 : 1)
  let bits = axis(input.x) + 3 * axis(input.z)
  actions.forEach((key, i) => {
    if (input[key]) bits |= 1 << (i + 4)
    if (input.pressed?.[key]) bits |= 1 << (i + pressOffset)
  })
  return bits
}
function unpack(bits) {
  const raw = { x: ((bits & 15) % 3) - 1, z: Math.floor((bits & 15) / 3) - 1, pressed: {} }
  actions.forEach((key, i) => {
    raw[key] = !!(bits & (1 << (i + 4)))
    raw.pressed[key] = !!(bits & (1 << (i + pressOffset)))
  })
  return raw
}
// Peers run the same 60 Hz simulation. Only inputs cross the relay, four frames per message.
export function lockstep(room, ids, seed, onTimeout) {
  const me = ids.indexOf(room.myId)
  const queues = ids.map(() => new Map())
  let batch = [],
    last = Date.now(),
    tick = 0
  function receive(from, data) {
    const slot = ids.indexOf(from)
    if (slot < 0 || slot === me || data?.seed !== seed || data.type !== 'keys') return
    const { at, frames } = data
    if (
      !Number.isInteger(at) ||
      at % 4 ||
      at < 8 ||
      at < tick ||
      at > tick + 48 ||
      !Array.isArray(frames) ||
      frames.length !== 4 ||
      !frames.every((v) => Number.isInteger(v) && v >= 0 && v < frameLimit && (v & 15) < 9)
    )
      return
    if (!queues[slot].has(at)) frames.forEach((v, i) => queues[slot].set(at + i, v))
  }
  function next(input) {
    if (tick >= 8 && queues.some((q) => !q.has(tick))) {
      if (Date.now() - last > 10000) onTimeout()
      return null
    }
    last = Date.now()
    const players = queues.map((q) => {
      const raw = unpack(tick < 8 ? 4 : q.get(tick))
      q.delete(tick)
      return raw
    })
    const bits = pack(input)
    queues[me].set(tick + 8, bits)
    batch.push(bits)
    if (batch.length === 4) {
      room.send({ type: 'keys', seed, at: tick + 5, frames: batch })
      batch = []
    }
    tick++
    return { players }
  }
  return { receive, next }
}
export function eligible(players) {
  return (
    players.length === 2 &&
    players.every((p) => validRating(p.elo) && Number.isInteger(p.id) && !!models[p.id]) &&
    Math.abs(strength(players[0].elo, players[0].id) - strength(players[1].elo, players[1].id)) <= windowSize
  )
}
