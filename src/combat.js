import { enlist, formation } from './troops.js'
import { maps, mapId } from './maps.js'
import { heroStats } from './models.js'
import { extra } from './catalog.js'
import { initDuel, runDuel } from './duel.js'
import { advance, begin, definition } from './motion.js'
import { controller, intent, sample } from './input.js'
import { enemy, think, troop } from './brain.js'
import { contacts, hurtBox, projectileBox, overlaps } from './volumes.js'
export const roster = [
  {
    name: '鲸鱼娘',
    type: '突进',
    skill: '回潮冲浪',
    trait: '浪涌卷回敌人，海啸向两侧推进',
    ult: '算力海啸',
    color: '#9cedb1',
    ink: '#17724e',
    ...heroStats,
    cd: 4,
    range: 285,
    face: 0.44,
  },
  {
    name: 'Claude娘',
    type: '召唤',
    skill: '批注护页',
    ult: '万卷星火',
    trait: '双分身协战，护页吸伤，重印破防',
    color: '#ffb445',
    ink: '#ff442e',
    ...heroStats,
    cd: 4.6,
    range: 172,
    face: 0.48,
  },
  {
    name: '千问娘',
    type: '远程',
    skill: '追问弹幕',
    ult: '千问连星',
    trait: '折扇散射，追问可续射，星阵三连击',
    color: '#bfff57',
    ink: '#457e38',
    ...heroStats,
    cd: 4.4,
    range: 480,
    face: 0.5,
  },
  {
    name: '冬装鲸',
    type: '控场',
    skill: '冬眠泡泡',
    ult: '极夜冬眠',
    trait: '泡泡催眠，唤醒目标的第一击增伤',
    color: '#ffda89',
    ink: '#805a35',
    ...heroStats,
    cd: 4.5,
    range: 350,
    face: 0.41,
  },
  {
    name: 'Grok娘',
    type: '横扫',
    skill: 'X 斧回旋',
    ult: '蚀月交叉',
    trait: 'X 战斧来回两击，月蚀聚敌再劈开',
    color: '#ffe484',
    ink: '#922f20',
    ...heroStats,
    cd: 4.8,
    range: 218,
    face: 0.46,
  },
  ...extra,
]
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))

function fighter(id, i, x, z, team = i, role = 'hero', hp = roster[id].hp) {
  return {
    id,
    i,
    x,
    z,
    team,
    role,
    max: hp,
    damageTrail: hp,
    hp,
    dir: team === 0 || team === 2 ? 1 : -1,
    y: 0,
    vx: 0,
    vy: 0,
    walk: 0,
    drift: 0,
    stride: 0,
    energy: 48,
    stamina: 100,
    running: false,
    runDir: 0,
    pad: controller(),
    caught: null,
    sleep: 0,
    shield: 0,
    shieldTime: 0,
    wasGuard: false,
    stagger: 0,
    liftCD: 0,
    airRun: false,
    airStrike: false,
    cool: 0,
    stun: 0,
    armor: 0,
    flash: 0,
    recoil: 0,
    wall: false,
    bounced: false,
    slam: false,
    guard: false,
    down: 0,
    move: null,
    combo: 0,
    chain: 0,
    window: 0,
    streak: 0,
    best: 0,
    damage: 0,
    kills: 0,
    brain: { next: 0, act: {}, wait: 0.28 + i * 0.045 },
    target: -1,
    roll: 0,
    dashCD: 0,
    fallen: 0,
    tumble: false,
    immune: 0,
  }
}
export function match(...args) {
  const g = createScenario(...args)
  if (!g.raid) initDuel(g, roster)
  return g
}
export function createScenario(
  first = 0,
  second = 1,
  auto = false,
  seed = 1,
  raid = false,
  local = false,
  difficulty = 2,
  setup,
) {
  const map = raid ? 0 : mapId(setup?.map)
  const width = raid ? 2450 : maps[map].width
  const g = {
    fighters: [],
    difficulty,
    seed,
    auto,
    raid,
    local: local && !auto && !raid,
    time: raid ? 80 : null, // null = unlimited, 0 = expired
    fx: [],
    shots: [],
    pulses: [],
    sounds: [],
    freeze: 0,
    shake: 0,
    kick: 0,
    punch: 0,
    end: false,
    winner: -1,
    wave: 0,
    second,
    map,
    width,
    cam: raid ? 410 : width / 2,
    view: raid ? 988 : width + 68,
    tick: 0,
    elapsed: 0,
  }
  if (raid) {
    const allies = roster.map((_, id) => id).filter((id) => id !== first && id !== second)
    g.fighters.push(
      fighter(first, 0, 338, 0, 0),
      fighter(allies[0], 1, 203, -89, 0, 'guard', 495),
      fighter(allies[1], 2, 133, 94, 0, 'guard', 495),
    )
    g.fighters[0].energy = 62
    wave(g)
  } else {
    const options = roster.map((_, id) => id).filter((id) => id !== first && id !== second)
    const ids = auto
      ? [first, second, options[seed % options.length], options[(seed + 7) % options.length]]
      : [first, second]
    if (!auto && !local && setup) {
      const plan = formation(setup)
      const slots = plan.sides.length
      for (let i = 2; i < slots; i++) {
        const id = plan.captains[i]
        ids.push(Number.isInteger(id) && roster[id] ? id : options.find((n) => !ids.includes(n)))
      }
      if (plan.sides.some((side, i) => side !== i)) g.sides = plan.sides
      if (setup.online) {
        g.online = true
        g.humans = Math.min(slots, setup.humans ?? slots)
      }
    }
    g.captains = ids.length
    const inset = Math.min(255, Math.round((width * 245) / 920))
    const starts = auto
      ? [120, 800, 340, 580].map((x) => (x * width) / 920)
      : ids.length === 4
        ? [0.19, 0.81, 0.34, 0.66].map((x) => Math.round(width * x))
        : [inset, width - inset, width / 2]
    if (g.sides) {
      // Seat order is stable for input packets. Position by team, even with gaps in the colours.
      const teams = [...new Set(g.sides)]
      g.fighters = ids.map((id, i) => {
        const side = g.sides[i],
          team = teams.indexOf(side)
        const rank = g.sides.slice(0, i).filter((t) => t === side).length
        const size = g.sides.filter((t) => t === side).length
        const base = teams.length > 2 ? width * (team < 2 ? 0.19 : 0.34) : inset
        const span = Math.min(base - 47, (size - 1) * 32)
        const offset = size === 1 ? 0 : span * (0.45 - rank / (size - 1))
        const x = team % 2 ? width - base - offset : base + offset
        const lane =
          teams.length > 2
            ? (team < 2 ? -65 : 65) + (((rank * 37) % 91) - 45)
            : [0, -66, 66, -34, 34, -98, 98, -16, 16, -82, 82][rank]
        const v = fighter(id, i, x, lane, side)
        v.dir = team % 2 ? -1 : 1
        return v
      })
    } else
      g.fighters = ids.map((id, i) =>
        fighter(
          id,
          i,
          starts[i],
          auto
            ? [-64, 64, 77, -77][i]
            : ids.length === 2
              ? 0
              : ids.length === 3
                ? [-52, -52, 95][i]
                : i < 2
                  ? -65
                  : 65,
          i,
          'hero',
          roster[id].hp,
        ),
      )
  }
  if (!raid && !auto && !local) enlist(g, setup, fighter)
  return g
}
function wave(g) {
  g.wave++
  const base = Math.min(1830, Math.max(670 + (g.wave - 1) * 435, g.fighters[0].x + 380))
  g.gate = [0, 1040, 1630, 2396][g.wave]
  const add = (id, x, z, role, hp) => g.fighters.push(fighter(id, g.fighters.length, x, z, 1, role, hp))
  for (let j = 0; j < 3 + g.wave; j++) {
    add(
      1,
      base + j * 73,
      [0, -105, 100, -42, 63, -125][j],
      j === 3 ? 'heavy' : 'guard',
      (j === 3 ? 178 : 104) + g.wave * 17,
    )
  }
  if (g.wave === 3) add(g.second, base + 449, 20, 'boss', 740)
  g.waveClock = 2
}
function enemyNear(g, f, first) {
  let distance = 230,
    pick
  for (const v of g.fighters) {
    if (v === first || v.team === f.team || !v.hp || v.immune) continue
    const d = Math.hypot(v.x - first.x, v.z - first.z)
    if (d < distance) {
      pick = v
      distance = d
    }
  }
  return pick
}
function fx(g, f, kind, text = '', dur = 0.5, extra = {}) {
  g.fx.push({ x: f.x, y: f.y, z: f.z, kind, text, dur, ttl: dur, i: f.i, id: f.id, dir: f.dir, ...extra })
}
function release(g, f) {
  const v = g.fighters[f.move?.victim]
  if (v?.caught === f.i) v.caught = null
}
function grab(g, f, v, side, immediate) {
  f.move = null
  f.stamina -= 14
  f.dir = side || Math.sign(v.x - f.x) || f.dir
  f.vx = 0
  f.chain = f.window = 0
  v.caught = f.i
  v.move = null
  v.stun = v.stagger = v.vx = v.vy = 0
  v.guard = false
  begin(f, immediate ? 'throw' : 'hold', v.i)
  fx(g, f, 'call', immediate ? '背摔' : '擒拿', 0.4)
}
function start(g, f, action, v, side) {
  const r = roster[f.id]
  if (side && !f.move) f.dir = side
  if (action === 'ult') {
    f.energy = 0
    f.armor = 1.08
    begin(f, 'ult')
    fx(g, f, 'banner', r.ult, 0.8)
    g.sounds.push('ult')
  } else if (action === 'skill') {
    f.energy -= 20
    f.cool = r.cd
    begin(f, 'skill')
    if (f.id === 1 || f.id === 4) f.armor = f.id === 1 ? 0.33 : 0.26
    fx(g, f, 'call', r.skill, 0.54)
    g.sounds.push('skill')
  } else if (action === 'rise' || action === 'burst') {
    f.energy -= 25
    f.liftCD = 1.15
    begin(f, action)
    fx(g, f, 'call', action === 'rise' ? '腾空击' : '震地', 0.45)
    g.sounds.push('skill')
  } else if (action === 'throw') {
    grab(g, f, v, side, true)
  } else if (action === 'attack') {
    const air = f.y > 0 || f.vy > 0
    const rush = (f.running || f.airRun) && f.stamina >= 8
    const follow = f.window > 0 ? (f.chain % 3) + 1 : 1
    const name = troop(f)
      ? f.role === 'heavy'
        ? 'heavy'
        : 'mob'
      : air
        ? rush
          ? 'flying'
          : 'dive'
        : rush
          ? 'rush'
          : f.dashCD > 0.84
            ? 'arc'
            : follow === 3
              ? 'launch'
              : follow === 2
                ? f.id === 4
                  ? 'heel'
                  : 'cross'
                : f.id === 4
                  ? 'axe'
                  : 'light'
    f.chain = follow
    f.window = 0
    begin(f, name)
    if (name === 'arc') fx(g, f, 'call', f.id === 4 ? '破风斩' : '破风波', 0.44)
    if (rush) {
      f.stamina -= 8
      fx(g, f, 'call', air ? '凌空飞踢' : '冲肩', 0.36)
    }
    if (air) {
      f.airStrike = true
      if (f.vy < 0) f.vy = 42
    }
    if (!troop(f)) g.sounds.push('swish')
  }
  f.running = false
  f.runDir = 0
}
function drive(g, f, v, dt) {
  const pad = f.pad,
    a = pad.last
  if (f.move && f.move.frame >= definition(f).length) {
    release(g, f)
    f.move = null
  }
  const { side, depth, action: requested } = intent(f, human(g, f))
  let action = requested
  const take = () => {
    pad.pending = null
  }
  f.running = !!f.runDir && !f.y && !f.move && !f.stun && !f.roll
  const speed = troop(f) ? (f.role === 'heavy' ? 111 : 158) : roster[f.id].speed * (f.running ? 1.63 : 1)
  f.stamina = clamp(
    f.stamina + dt * (f.running ? -19 : f.roll || f.y || f.stun ? 0 : a.guard ? 4 : 16),
    0,
    100,
  )
  if (f.caught != null) return
  if ((f.tumble || f.fallen) && action === 'jump' && f.stamina >= 24) {
    take()
    f.stamina -= 24
    f.stun = f.fallen = f.runDir = 0
    f.tumble = false
    f.immune = 0.29
    f.vy = 335
    f.vx = (side || -f.dir) * 384
    f.roll = 0.21
    fx(g, f, 'call', '受身', 0.44)
    return
  }
  if (f.stun || f.tumble || f.roll) return
  let m = f.move
  if (m?.kind === 'hold') {
    if (pad.side) f.dir = pad.side
    if (action === 'command' || action === 'attack') {
      take()
      begin(f, 'throw', m.victim)
      fx(g, f, 'call', '背摔', 0.47)
    }
    return
  }
  const canGrab =
    !f.y &&
    v?.stagger &&
    !v.immune &&
    !v.y &&
    v.caught == null &&
    Math.abs(v.x - f.x) < 137 &&
    Math.abs(v.z - f.z) < 55 &&
    f.stamina >= 14
  const chain = m?.confirmed && !!definition(f)?.link
  if (canGrab && a.guard && pad.side && !action && (!m || chain)) {
    grab(g, f, v, pad.side, false)
    return
  }
  if (action === 'command')
    action = canGrab ? 'throw' : depth ? (depth < 0 ? 'rise' : 'burst') : side ? 'skill' : null
  if (
    (action === 'attack' && f.airStrike && f.y) ||
    (action === 'skill' && (f.cool || f.energy < 20)) ||
    (action === 'ult' && f.energy < 100) ||
    ((action === 'rise' || action === 'burst') && (f.liftCD || f.energy < 25 || f.y)) ||
    (action === 'dash' && (f.dashCD || f.stamina < 21 || f.y)) ||
    (action === 'jump' && (f.stamina < 14 || f.y)) ||
    !action
  ) {
    take()
    action = null
  }
  const jumping = m?.cancel && definition(f).jumpCancel && action === 'jump'
  if (
    m &&
    !(
      jumping ||
      (chain &&
        (action === 'throw' || (m.cancel && ['attack', 'skill', 'ult', 'rise', 'burst'].includes(action))))
    )
  ) {
    if (m.kind === 'attack') {
      f.walk = (a.x || 0) * speed * (m.air ? 0.69 : 0.3)
      f.drift = (a.z || 0) * speed * 0.38
    }
    return
  }
  if (!m && !f.y && !f.wasGuard) {
    if (pad.side) f.dir = pad.side
    else if (v && !action && !a.guard) f.dir = Math.sign(v.x - f.x) || f.dir
  }
  if (action) {
    take()
    if (action === 'dash') {
      f.stamina -= 21
      f.runDir = 0
      pad.prefix = -1
      f.roll = 0.22
      f.immune = 0.17
      f.dashCD = 1.35
      f.vx = (side || f.dir) * 998
      f.dir = Math.sign(f.vx)
      fx(g, f, 'dust', '', 0.32)
      g.sounds.push('swish')
      return
    }
    if (action === 'jump') {
      f.move = null
      f.stamina -= 14
      f.airRun = f.running
      f.vx = f.running ? f.runDir * 570 : jumping ? f.dir * 310 : (a.x || 0) * 115
      f.runDir = 0
      f.vy = jumping ? 757 : f.running ? 702 : 641
      fx(g, f, 'dust', '', 0.26)
      if (a.attack) start(g, f, 'attack', v, side)
    } else start(g, f, action, v, side)
  } else if (a.guard && f.stamina >= 6) {
    f.guard = true
    f.runDir = 0
    return
  }
  if (!f.move || f.move.air) {
    const len = Math.max(1, Math.hypot(a.x || 0, a.z || 0))
    f.walk = (speed * (a.x || 0)) / len
    f.drift = (speed * (a.z || 0) * 0.84) / len
  }
}
function footprints(g, f, dt) {
  const dist = Math.hypot(f.walk, f.drift) * dt
  if (dist) {
    const old = Math.floor(f.stride / Math.PI)
    f.stride += dist * 0.059
    if (!f.y && old !== Math.floor(f.stride / Math.PI)) fx(g, f, 'dust', '', 0.24)
  }
  if ((f.roll || f.running || f.move?.rush || (f.move?.kind === 'skill' && f.id === 0)) && g.tick % 3 === 0)
    fx(g, f, 'trail', '', 0.22)
}
function hit(g, f, v, base, kind, dir) {
  if (!v.hp || v.immune > 0 || v.fallen > 0.19) return false
  const defending = v.guard && v.dir === -dir && !['ult', 'throw'].includes(kind)
  const cost = ['rise', 'smash', 'skill', 'dive'].includes(kind) ? 22 : 10
  const blocked = defending && v.stamina >= cost
  if (defending) {
    v.stamina = Math.max(0, v.stamina - cost)
    if (!blocked) fx(g, v, 'call', '破防', 0.47)
  }
  const wake = v.sleep > 0
  if (wake) {
    v.sleep = 0
    v.stun = 0
    fx(g, v, 'call', '惊醒!', 0.4)
  }
  const total = Math.round(base * roster[f.id].power * (blocked ? 0.21 : wake ? 1.75 : 1))
  const absorbed = Math.min(total, v.shield)
  if (absorbed) {
    v.shield -= absorbed
    fx(g, v, 'block', '护页', 0.35)
    if (absorbed === total) return false
  }
  const damage = Math.min(v.hp, total - absorbed)
  v.hp -= damage
  f.damage += damage
  if (!blocked) {
    f.combo = f.streak > 0 ? f.combo + 1 : 1
    f.streak = 1.18
    f.best = Math.max(f.best, f.combo)
  }
  f.energy = Math.min(100, f.energy + damage * (kind === 'ult' || kind === 'final' ? 0.11 : 0.36))
  v.energy = Math.min(100, v.energy + damage * 0.24)
  const big = ['ult', 'smash', 'skill', 'dive', 'throw', 'rise'].includes(kind)
  if (!blocked && (v.armor <= 0 || !v.hp)) {
    release(g, v)
    v.stun = defending ? 0.53 : kind === 'sleep' ? 1.05 : big ? 0.34 : 0.23
    if (kind === 'sleep') v.sleep = v.stun
    v.move = null
    v.guard = false
    v.stagger = kind === 'jab' && f.chain === 2 ? 0.66 : 0
    if (v.stagger) v.stun = Math.max(0.34, v.stun)
    v.window = 0
    v.runDir = 0
    v.vx = dir * (kind === 'ult' ? 830 : kind === 'smash' ? 286 : big ? 500 : 112)
    if (big || !v.hp) {
      v.vy =
        kind === 'rise' ? 635 : kind === 'ult' ? 570 : kind === 'dive' ? -840 : kind === 'smash' ? 705 : 364
      if (kind === 'throw') {
        v.vx = dir * 850
        v.vy = 450
      }
      v.slam = kind === 'throw' || kind === 'dive' || kind === 'ult' || kind === 'rise'
      v.bounced = false
      v.wall = false
      v.tumble = true
    } else if (v.y > 15) {
      v.vy = 213
      v.tumble = true
    }
  } else if (blocked) v.vx = dir * 110
  const heavy = big && !blocked
  const power = troop(f) ? 2 : blocked ? 3 : heavy ? (kind === 'ult' ? 16 : 12) : f.chain === 2 ? 6 : 4
  v.flash = blocked ? 0.08 : heavy ? 0.22 : 0.14
  v.recoil = dir * power
  if (power >= g.shake) {
    g.shake = power
    g.kick = dir
  }
  if (!troop(f)) {
    const stops = blocked
      ? 2
      : heavy
        ? kind === 'ult' || kind === 'throw'
          ? 8
          : 6
        : kind === 'jab'
          ? f.chain === 2
            ? 4
            : 3
          : 2
    g.freeze = Math.max(g.freeze, stops)
    if (heavy) g.punch = Math.max(g.punch, kind === 'ult' ? 1 : 0.78)
  }
  fx(g, v, blocked ? 'block' : 'hit', blocked ? '格挡' : String(damage), 0.42, {
    big: heavy,
    dir,
    source: f.id,
    type: kind,
    x: v.x - dir * 22,
    y: v.y + (kind === 'smash' ? 22 : 11),
  })
  if (kind === 'sleep' && !blocked) fx(g, v, 'call', 'Z Z Z', 0.8)
  if (!v.hp) {
    v.move = null
    f.kills++
    fx(g, v, 'call', '击倒!', 0.68)
  }
  if (!troop(f) || v.i === 0) g.sounds.push(blocked ? 'block' : heavy ? 'impact' : 'hit')
  return !blocked && v.armor <= 0
}
function shieldTeam(g, f, amount, duration) {
  for (const v of g.fighters) {
    if (v.team !== f.team || !v.hp) continue
    v.shield = Math.max(v.shield, amount)
    v.shieldTime = duration
    fx(g, v, 'pages', '', 0.65)
  }
}
function cast(g, f, ultimate) {
  const later = (v, time, amount, kind, art) =>
    g.pulses.push({ owner: f.i, victim: v.i, time, amount, kind, art, x: f.x, z: f.z })
  if (!ultimate) {
    if (f.id === 2 || f.id === 3) {
      for (let k = 0; k < (f.id === 2 ? 3 : 1); k++)
        g.shots.push({ i: f.i, id: f.id, x: f.x, y: f.y + 76, z: f.z, dir: f.dir, life: 1, delay: k * 0.125 })
    } else {
      if (f.id === 1) shieldTeam(g, f, 9, 2.1)
      fx(g, f, f.id === 0 ? 'wave' : 'pages', '', 0.47)
    }
    return
  }
  if (f.id === 1) shieldTeam(g, f, 18, 3.3)
  if (f.id === 4) fx(g, f, 'moon', '', 0.58)
  if (f.id === 0) {
    for (const dir of [-1, 1])
      for (let j = 0; j < 6; j++)
        fx(g, f, 'tide', '', 0.48, { x: f.x + dir * (36 + j * 88), dir, ttl: 0.48 + j * 0.047 })
  }
  for (const v of g.fighters) {
    if (!v.hp || v.team === f.team) continue
    const dx = v.x - f.x,
      dir = Math.sign(dx) || f.dir
    if (Math.abs(dx) > (f.id === 2 ? 680 : 480) || Math.abs(v.z - f.z) > 164 || Math.abs(v.y - f.y) > 260)
      continue
    if (f.id === 0) later(v, Math.abs(dx) / 1920, 94, 'ult', 'wave')
    else if (f.id === 1) {
      fx(g, v, 'pages', '', 0.72)
      hit(g, f, v, troop(v) ? 106 : 76, 'ult', dir)
    } else if (f.id === 2) {
      for (let k = 0; k < 3; k++)
        later(v, 0.105 * k, g.auto && g.fighters.length > 2 ? 27 : 32, k === 2 ? 'ult' : 'final', 'star')
    } else if (f.id === 3) {
      if (hit(g, f, v, 79, 'final', dir) && v.hp) {
        v.sleep = v.stun = 1.85
        v.vx = 0
        v.vy = 0
        fx(g, v, 'call', 'Z Z Z', 1.4)
      }
    } else if (f.id === 4) {
      if (hit(g, f, v, 26, 'final', dir) && v.hp) {
        v.vx = -dir * Math.min(2100, Math.abs(dx) * 7)
        v.z += (f.z - v.z) * 0.6
        v.stun = 0.43
      }
      later(v, 0.245, 64, 'ult', 'eclipse')
    }
  }
}
function delayedHits(g, dt) {
  g.pulses = g.pulses.filter((event) => {
    if ((event.time -= dt) > 0) return true
    const f = g.fighters[event.owner],
      v = g.fighters[event.victim]
    if (!v.hp || !f.hp || v.team === f.team) return false
    if (event.art === 'wave' && Math.abs(v.z - event.z) > 164) return false
    const dir = Math.sign(v.x - event.x) || f.dir
    fx(g, f, event.art, '', 0.35, { x: v.x, y: v.y, z: v.z, dir })
    hit(g, f, v, event.amount, event.kind, dir)
    return false
  })
}

function onFrame(g, f, event) {
  if (event === 'throw') {
    const v = g.fighters[f.move.victim]
    if (v?.caught === f.i) {
      release(g, f)
      hit(g, f, v, 43, 'throw', f.dir)
      fx(g, v, 'dust')
    }
  } else if (event === 'arc') {
    g.shots.push({
      i: f.i,
      id: f.id,
      x: f.x + f.dir * 45,
      y: 75,
      z: f.z,
      dir: f.dir,
      life: 0.59,
      delay: 0,
      arc: true,
      hit: [],
    })
    g.sounds.push('skill')
  } else if (event === 'skill' || event === 'ult') cast(g, f, event === 'ult')
  else if (event === 'rise') {
    f.vy = 508
    fx(g, f, 'wave', '', 0.38)
  } else fx(g, f, event, '', 0.38)
}
function resolve(g, { f, v, m, strike, dir }) {
  const damage = f.id === 1 && m.kind === 'skill' && troop(v) ? 56 : strike.damage
  if (!hit(g, f, v, damage, strike.type, dir)) return
  m.confirmed = true
  if (f.move === m && definition(f).link) f.window = 0.62
  if (strike.type === 'dive' && f.move === m) f.vy = -372
  if (strike.type === 'pull' && v.hp) {
    v.vx = -dir * 470
    v.stun = 0.31
    v.vy = 215
    v.z += (f.z - v.z) * 0.72
    fx(g, v, 'tide', '', 0.37, { dir: -dir })
  }
}
function ground(g, f, dt) {
  const was = f.y
  f.x = clamp(f.x + (f.walk + f.vx) * dt, 54, f.team === 0 && g.raid ? g.gate : g.width - 54)
  if (
    f.tumble &&
    f.slam &&
    !f.wall &&
    f.y > 16 &&
    ((f.x <= 54 && f.vx < -315) || (f.x >= g.width - 54 && f.vx > 315))
  ) {
    f.vx *= -0.57
    f.vy = Math.max(f.vy, 225)
    f.wall = true
    fx(g, f, 'wall', '', 0.28)
    g.shake = Math.max(8, g.shake)
    g.sounds.push('land')
  }
  f.z = clamp(f.z + f.drift * dt, -140, 140)
  f.vx *= Math.exp(-(f.roll > 0 ? 2 : f.move?.kind === 'skill' && f.id === 0 ? 3.3 : f.tumble ? 2.8 : 8) * dt)
  f.vy -= 1640 * dt
  f.y = Math.max(0, f.y + f.vy * dt)
  if (!f.y) {
    f.airRun = false
    f.airStrike = false
    if (f.tumble) {
      if (!troop(f) && f.vy < -310) {
        fx(g, f, 'crash', '', 0.32)
        g.sounds.push('land')
        g.shake = Math.max(g.shake, 6)
        if (f.slam && !f.bounced) {
          f.bounced = true
          f.vy = 228
          f.vx *= 0.59
          return
        }
      }
      f.tumble = false
      f.fallen = 0.48
      f.stun = Math.max(f.stun, 0.48)
      f.vx *= 0.46
      fx(g, f, 'dust', '', 0.38)
    } else if (was > 0) {
      if (f.move?.air) f.move = null
      fx(g, f, 'dust', '', 0.21)
    }
    f.vy = 0
  }
}
function human(g, f) {
  return !g.auto && (f.i === 0 || (g.local && f.i === 1))
}
function finish(g, winner) {
  g.end = true
  g.winner = winner
  g.sounds.push('ko')
}
function status(g) {
  const alive = g.fighters.filter((f) => f.hp > 0 && f.unit == null && f.copyOf == null)
  if (g.raid) {
    if (!g.fighters[0].hp || g.time === 0) return finish(g, alive.find((v) => v.team)?.i ?? -1)
    if (!alive.some((v) => v.team)) {
      if (g.wave === 3) return finish(g, 0)
      if (!g.wait) g.wait = g.elapsed + 1.15
      if (g.elapsed >= g.wait) {
        g.wait = 0
        wave(g)
      }
    }
  } else if (g.sides) {
    if (!alive.some((f) => f.team !== alive[0].team)) return finish(g, alive[0]?.team ?? -1)
    if (g.time !== 0) return
    const total = [0, 0, 0, 0],
      hp = [0, 0, 0, 0]
    for (const [i, side] of g.sides.entries()) {
      hp[side] += g.fighters[i].hp
      total[side] += g.fighters[i].max
    }
    const scores = hp.map((v, i) => (total[i] ? v / total[i] : 0))
    const best = Math.max(...scores)
    finish(g, scores.filter((v) => Math.abs(v - best) < 1e-9).length === 1 ? scores.indexOf(best) : -1)
  } else if (alive.length <= 1 || g.time === 0) {
    const score = (f) => f.hp / f.max
    alive.sort((a, b) => score(b) - score(a))
    finish(g, alive.length && (!alive[1] || score(alive[0]) > score(alive[1])) ? alive[0].i : -1)
  }
}
export function step(g, dt, input = {}) {
  if (g.end) return
  g.elapsed += dt
  if (g.time !== null) g.time = Math.max(0, g.time - dt)
  if (g.engine) {
    runDuel(g, dt, input)
    status(g)
    return
  }
  if (g.waveClock > 0) g.waveClock -= dt
  g.fx = g.fx.filter((e) => (e.ttl -= dt) > 0)
  g.shake = Math.max(0, g.shake - dt * 68)
  g.punch = Math.max(0, g.punch - dt * 4.2)
  if (g.raid) g.cam += (g.fighters[0].x + 80 - g.cam) * (1 - Math.exp(-6 * dt))
  if (!g.raid && g.fighters.length === 2) {
    const [a, b] = g.fighters
    const k = 1 - Math.exp(-5 * dt)
    g.view += (clamp(Math.abs(a.x - b.x) + 365, 735, 988) - g.view) * k
    g.cam += ((a.x + b.x) / 2 - g.cam) * k
  }
  // Poll both controllers even on a stopped frame.
  for (const f of g.fighters) if (human(g, f)) sample(f, f.i === 1 ? input.second || {} : input, g.tick)
  if (g.freeze > 0 && g.time !== 0) {
    g.freeze--
    return
  }
  g.tick++
  for (const f of g.fighters) {
    if (!f.hp) continue
    const v = enemy(g, f)
    f.target = v?.i ?? -1
    f.brain.next -= dt
    f.brain.wait -= dt
    if (!human(g, f)) sample(f, v ? think(g, f, v, roster[f.id]) : {}, g.tick)
  }
  for (const f of g.fighters) {
    f.wasGuard = f.guard
    f.walk = f.drift = 0
    f.guard = false
    if (!f.hp) {
      f.down += dt
      if (f.down < 1.1) ground(g, f, dt)
      continue
    }
    for (const k of [
      'stun',
      'cool',
      'streak',
      'flash',
      'armor',
      'window',
      'roll',
      'dashCD',
      'fallen',
      'immune',
      'stagger',
      'liftCD',
      'shieldTime',
      'sleep',
    ])
      f[k] = Math.max(0, f[k] - dt)
    if (!f.flash) f.damageTrail = Math.max(f.hp, f.damageTrail - dt * 170)
    if (!f.shieldTime) f.shield = 0
    if (!f.window && !f.move) f.chain = 0
    f.energy = Math.min(100, f.energy + dt * 4.8)
    drive(g, f, g.fighters[f.target], dt)
    footprints(g, f, dt)
    if (f.caught == null) ground(g, f, dt)
  }
  for (const f of g.fighters)
    for (const v of g.fighters) {
      if (
        !f.hp ||
        !v.hp ||
        f.i >= v.i ||
        f.caught != null ||
        v.caught != null ||
        f.roll ||
        v.roll ||
        Math.abs(f.y - v.y) > 82 ||
        Math.abs(f.z - v.z) > 32
      )
        continue
      const dx = v.x - f.x,
        d = (g.raid ? 65 : 73) - Math.abs(dx)
      if (d > 0) {
        const push = (Math.sign(dx) || 1) * d * 0.5
        v.x = clamp(v.x + push, 54, g.width - 54)
        f.x = clamp(f.x - push, 54, g.width - 54)
        if (g.raid) {
          const dz = Math.sign(v.z - f.z) || 1
          f.z = clamp(f.z - dz * 0.8, -140, 140)
          v.z = clamp(v.z + dz * 0.8, -140, 140)
        }
      }
    }
  const events = []
  for (const f of g.fighters) {
    if (!f.hp || !f.move) continue
    const v = g.fighters[f.move.victim]
    if (v?.caught === f.i) {
      v.x = clamp(f.x + f.dir * 54, 54, g.width - 54)
      v.z = f.z
      v.dir = -f.dir
      v.y = f.move.kind === 'throw' ? Math.sin((Math.PI * f.move.frame) / 11) * 88 : 0
    }
    const key = advance(f)
    if (key) events.push([f, key])
  }
  const strikes = contacts(g.fighters)
  for (const [f, key] of events) onFrame(g, f, key)
  for (const contact of strikes) resolve(g, contact)
  delayedHits(g, dt)
  for (let i = 0; i < g.shots.length; i++) {
    const a = g.shots[i]
    if (a.delay > 0 || a.cancelled) continue
    for (const b of g.shots.slice(i + 1)) {
      if (b.delay > 0 || b.cancelled || a.dir === b.dir || g.fighters[a.i].team === g.fighters[b.i].team)
        continue
      if (Math.abs(a.x - b.x) < 52 && Math.abs(a.y - b.y) < 52 && Math.abs(a.z - b.z) < 44) {
        a.cancelled = b.cancelled = true
        fx(g, g.fighters[a.i], 'block', '抵消', 0.43, { x: a.x, z: a.z, y: a.y - 76 })
        g.sounds.push('hit')
        break
      }
    }
  }
  g.shots = g.shots.filter((s) => {
    if (s.cancelled) return false
    if ((s.delay -= dt) > 0) return true
    s.x += s.dir * (s.arc ? 800 : 610) * dt
    s.life -= dt
    const owner = g.fighters[s.i]
    if (s.arc) {
      for (const v of g.fighters) {
        if (v.team === owner.team || !v.hp || v.immune || s.hit.includes(v.i)) continue
        if (overlaps(projectileBox(s), hurtBox(v))) {
          s.hit.push(v.i)
          hit(g, owner, v, 27, 'skill', s.dir)
        }
      }
      return s.life > 0 && s.x > 0 && s.x < g.width
    }
    const goal = g.fighters[owner.target]
    if (s.id === 3 && goal?.hp) s.z += clamp(goal.z - s.z, -175 * dt, 175 * dt)
    for (const v of g.fighters) {
      if (v.team !== owner.team && v.hp && !v.immune && overlaps(projectileBox(s), hurtBox(v))) {
        const landed = hit(g, owner, v, s.id === 2 ? 14 : 42, s.id === 2 ? 'query' : 'sleep', s.dir)
        if (s.id === 2 && landed) {
          const next = enemyNear(g, owner, v)
          if (next) {
            fx(g, owner, 'link', '', 0.26, { x: v.x, z: v.z, y: v.y, other: next.i })
            hit(g, owner, next, 4, 'echo', Math.sign(next.x - v.x) || s.dir)
          }
        }
        return false
      }
    }
    return s.life > 0 && s.x > 0 && s.x < g.width
  })
  status(g)
}
