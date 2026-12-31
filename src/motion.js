// All ranges are inclusive, in 60 Hz simulation ticks. Pose ids address the atlas.
// Volumes are local [back, front, bottom, top, halfDepth] measured from the feet.
function clip(kind, length, poses, strikes, options = {}) {
  const frames = [null]
  for (let n = 1; n <= length; n++) {
    const pose = poses.find(([end]) => n <= end)[1]
    const strike = strikes.find((s) => n >= s.begin && n <= s.end)
    frames.push({ pose, strike, event: options.events?.[n], cancel: n >= options.cancel })
  }
  return { kind, frames, length, impact: strikes[0]?.begin ?? options.impact, ...options }
}
const swing = (begin, end, box, damage, type, group = 0) => ({ begin, end, box, damage, type, group })
const jab = (axe, second) => {
  const reach = (axe ? 101 : 84) + (second ? 7 : 0)
  const pose = second ? (axe ? 11 : 9) : 8
  return clip(
    'attack',
    second ? 21 : 19,
    [
      [4, axe ? 9 : 1],
      [11, pose],
      [15, 1],
      [21, 0],
    ],
    [
      swing(5, 6, [12, reach - 8, 49, 112, 30], second ? 12 : 10, 'jab'),
      swing(7, 9, [15, reach, 40, 121, 34], second ? 12 : 10, 'jab'),
    ],
    { cancel: second ? 16 : 15, impulse: second ? 138 : 113, link: second ? 3 : 2 },
  )
}
const launch = clip(
  'attack',
  32,
  [
    [6, 14],
    [9, 8],
    [20, 10],
    [26, 2],
    [32, 1],
  ],
  [swing(10, 12, [4, 117, 15, 135, 38], 19, 'smash'), swing(13, 16, [12, 97, 82, 212, 35], 19, 'smash')],
  { cancel: 10, jumpCancel: true, impulse: 216 },
)
const rush = clip(
  'attack',
  29,
  [
    [5, 14],
    [18, 11],
    [23, 14],
    [29, 1],
  ],
  [swing(6, 15, [1, 102, 28, 123, 37], 24, 'smash')],
  { rush: true, impulse: 640 },
)
function dive(rush) {
  return clip(
    'attack',
    26,
    [
      [8, 2],
      [19, 13],
      [26, 2],
    ],
    [swing(10, 18, [2, rush ? 125 : 108, -44, 123, 36], rush ? 36 : 23, 'dive')],
    { air: true, rush, impulse: rush ? 640 : 310 },
  )
}
function mob(heavy) {
  return clip(
    'attack',
    33,
    [
      [9, 1],
      [12, 14],
      [20, 8],
      [33, 1],
    ],
    [swing(13, 18, [4, 85, 24, 94, 29], heavy ? 24 : 14, 'jab')],
    { impulse: 125 },
  )
}
export const moves = {
  light: jab(false, false),
  cross: jab(false, true),
  axe: jab(true, false),
  heel: jab(true, true),
  launch,
  rush,
  dive: dive(false),
  flying: dive(true),
  mob: mob(false),
  heavy: mob(true),
  arc: clip(
    'attack',
    26,
    [
      [4, 1],
      [17, 12],
      [26, 1],
    ],
    [],
    { impact: 5, events: { 5: 'arc' }, impulse: 110 },
  ),
  rise: clip(
    'rise',
    32,
    [
      [7, 14],
      [18, 10],
      [32, 2],
    ],
    [swing(8, 14, [-106, 112, -15, 179, 45], 34, 'rise')],
    { events: { 8: 'rise' } },
  ),
  burst: clip(
    'burst',
    32,
    [
      [6, 10],
      [20, 14],
      [32, 1],
    ],
    [swing(8, 9, [-95, 95, 0, 84, 52], 31, 'skill'), swing(10, 14, [-169, 169, 0, 84, 78], 31, 'skill')],
    { events: { 8: 'quake' } },
  ),
  hold: clip('hold', 38, [[38, 8]], [], { impact: 1 }),
  throw: clip(
    'throw',
    30,
    [
      [5, 14],
      [13, 10],
      [19, 8],
      [30, 1],
    ],
    [],
    { impact: 10, events: { 10: 'throw' } },
  ),
}
const skills = [10, 15, 9, 12, 18].map((impact, id) => {
  const axe = id === 4
  return clip(
    'skill',
    axe ? 46 : 37,
    axe
      ? [
          [17, 9],
          [28, 12],
          [31, 9],
          [40, 10],
          [46, 1],
        ]
      : [
          [impact - 1, id === 0 ? 14 : 1],
          [28, 12],
          [37, 1],
        ],
    axe
      ? [
          swing(18, 21, [-185, 185, 0, 152, 79], 21, 'sweep'),
          swing(32, 35, [-189, 189, 0, 163, 79], 22, 'skill', 1),
        ]
      : id === 0
        ? [swing(10, 15, [-154, 154, 0, 120, 79], 43, 'pull')]
        : id === 1
          ? [swing(15, 19, [-140, 140, 0, 128, 79], 35, 'skill')]
          : [],
    {
      impact,
      events: axe ? { 18: 'spin', 32: 'spin' } : { [impact]: 'skill' },
      impulse: id === 0 ? 1020 : 0,
    },
  )
})
const finishers = [false, true].map((axe) =>
  clip(
    'ult',
    63,
    [
      [9, 14],
      [16, axe ? 9 : 10],
      [32, 12],
      [49, axe ? 10 : 12],
      [63, 1],
    ],
    [],
    { impact: 17, events: { 17: 'ult' } },
  ),
)
export function begin(f, name, victim) {
  const clip = name === 'skill' ? skills[f.id] : name === 'ult' ? finishers[Number(f.id === 4)] : moves[name]
  f.move = {
    name,
    kind: clip.kind,
    frame: 0,
    air: !!clip.air,
    rush: !!clip.rush,
    victim,
    hits: [],
    confirmed: false,
  }
  if (clip.impulse) f.vx = clip.impulse * f.dir
  return f.move
}
export function definition(f) {
  const m = f.move
  if (!m) return null
  return m.kind === 'skill' ? skills[f.id] : m.kind === 'ult' ? finishers[Number(f.id === 4)] : moves[m.name]
}
export function advance(f) {
  const m = f.move
  if (!m) return
  const clip = definition(f)
  const key = clip.frames[++m.frame]
  m.pose = key.pose
  m.fired = m.frame >= clip.impact
  m.cancel = key.cancel && m.confirmed
  return key.event
}
export function pose(f) {
  if (f.fallen || (!f.hp && !f.y)) return f.hp && f.fallen < 0.16 ? 14 : 15
  if (f.tumble || f.stun || !f.hp || f.caught != null) return 3
  if (f.roll) return 14
  if (f.guard) return 1
  if (f.move) return f.move.pose
  if (f.y > 0) return 2
  if (Math.abs(f.walk) + Math.abs(f.drift) > 10) return 4 + (Math.floor(f.stride * 0.94) % 4)
  return 0
}
