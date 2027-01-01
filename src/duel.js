import { bounds, copyPoint, windup, plan, laneDepth, inStrike } from './reach.js'
import { soldier, SoldierAI } from './troops.js'
import { createBattle, guardLimit } from './x-world.js'
import { arts, register } from './arts.js'
import { ready } from './finishers.js'

// Keep the engine's own coordinate system, tick counters and objects private to each match.
// Sprite drawing consumes a projection only. It never feeds world-space positions back.
const X = 1.62,
  Y = 1.6,
  Z = 2.74
const sessions = new WeakMap()
// Record actual flight in world space. Never extrapolate through a turn,
// parry, camera pan or homing correction. Soldier arrows use no trail.
const trails = new WeakMap()
function trailFor(p) {
  if (p.art === 'arrow') return
  let path = trails.get(p)
  if (!path || path[path.length - 1].dir !== p.facing) {
    path = []
    trails.set(p, path)
  }
  if (path.length >= 9) path.shift()
  path.push({ x: p.x * X, y: p.y * Y, z: (p.z - 50) * Z, dir: p.facing })
  return path
}
// Each cel is a full drawing. Footfalls follow distance, strikes follow active frames.
const strikes = {
  attack1: [10, 11, 10],
  attack2: [12, 13, 14],
  attack3: [15, 16, 14],
  finish: [12, 13, 14],
  runAttack: [10, 13, 14],
  airAttack: [17, 18, 17],
}
function sprite(f) {
  const { tag, actionId: id, fi, ft } = f
  if (tag === 'dizzy' && f.broken) return ft < 6 ? 3 : 15
  if (tag === 'lying') return 4
  if (tag === 'hurt' && f.weight === 3 && ft > 5) return 15
  if (tag === 'fall') return f.bounced && f.vy < 0 ? 4 : 3
  if (['hurt', 'dizzy', 'grabbed', 'sleep'].includes(tag)) return 3
  if (tag === 'guard' || tag === 'guardHit') return 2
  if (tag === 'walk' || tag === 'run') return 5 + (Math.floor(f.stride) % 5)
  if (tag === 'roll') {
    const t = ft / f.action.frames[0].t
    if (f.def.id === 7) return t < 0.12 ? 5 : t < 0.35 ? 6 : t < 0.78 ? 8 : 9
    return t < 0.09 ? 15 : t < 0.22 ? 9 : t < 0.78 ? 17 : t < 0.93 ? 15 : 1
  }
  if (tag === 'land' || tag === 'rise') return 15
  if (tag === 'jump' || tag === 'dash') return f.vy < -6 ? 15 : 17
  if (id === 'grabPunch') return fi === 1 ? (f.grabHits === 2 ? 11 : 13) : fi === 0 ? 12 : 10
  if (tag === 'grab') return id === 'throw' ? 16 : 11
  if (strikes[id]) return fi === 2 && ft >= 5 ? (f.y ? 17 : 1) : strikes[id][fi]
  if (tag === 'special') {
    const lift = ['rise', 'spring', 'skyfall'].includes(f.action.effect)
    if (!fi) return lift ? 15 : id === 'ult' ? 12 : 10
    if (fi === f.action.frames.length - 1) {
      const progress = ft / f.action.frames[fi].t
      if (progress < 0.28) return lift ? 16 : 14
      if (f.airborne()) return 17
      return progress < 0.76 ? (lift || id === 'slam' ? 15 : 10) : 1
    }
    const effect = f.action.effect
    if (effect === 'riposte') return fi === 1 ? 11 : 16
    if (effect === 'crossfire') return fi === 1 ? 13 : 18
    if (effect === 'skyfall') return fi === 1 ? 16 : 18
    if (effect === 'cyclone') return [15, 11, 13, 14, 16][fi]
    if (effect === 'blaze') return fi === 1 ? 11 : 13
    if (effect === 'flurry') return fi % 2 ? 11 : 13
    if (effect === 'thrust' || effect === 'dash' || effect === 'express') return fi % 2 ? 13 : 11
    if (effect === 'spin' || effect === 'moon') return fi % 2 ? 13 : 14
    if (effect === 'break' || effect === 'quake' || effect === 'fault' || effect === 'brand') return 14
    return lift ? 16 : id === 'slam' ? 13 : fi % 2 ? 19 : 12
  }
  return f.y ? 17 : f.ready ? 1 : 0
}
function volume(box, z, depth) {
  if (!box) return null
  return {
    left: box.x * X,
    right: (box.x + box.w) * X,
    bottom: box.y * Y,
    top: (box.y + box.h) * Y,
    z: (z - 50) * Z,
    depth: depth * Z,
  }
}
function projectCue(g, f, entry, shape, charge) {
  const { x, z, dir, flight } = shape
  const cue = {
    slot: f.slot,
    team: f.team,
    id: f.def.id,
    dir,
    effect: entry.effect,
    key: entry.key,
    x: x * X,
    z: (z - 50) * Z,
    altitude: shape.summon || shape.volley != null ? 0 : f.y * Y,
    plunge: shape.plunge,
    volley: shape.volley,
    charge,
    tick: g.tick,
    life: entry.key === 'ult' ? 21 : 16,
  }
  if (flight) {
    cue.life = 10
    cue.x += dir * flight.hx * X
    const t = Math.min(
      flight.turn ? flight.turn - 1 : flight.life - 1,
      (dir > 0 ? g.width - cue.x : cue.x) / (flight.vx * X),
      flight.homing ? 16 : Infinity,
    )
    cue.flight = {
      dx: dir * flight.vx * X * t,
      dz: (flight.fan || 0) * Z * t,
      depth: laneDepth * Z,
      turn: !!flight.turn && t === flight.turn - 1,
      seek: !!flight.homing,
    }
  } else if (shape.summon) cue.summon = true
  else {
    const box = bounds(shape)
    const { left, right, near, far } = box
    // A warning is a snapshot of the first strike, never a target lock.
    if (charge !== null && entry.key === 'ult') {
      for (const v of f.world.fighters)
        if (v.team !== f.team && v.def.unit == null && v.canBeHit() && inStrike(box, f, v))
          g.threatened.add(v.slot)
    }
    cue.left = Math.max(0, left * X)
    cue.right = Math.min(g.width, right * X)
    cue.top = (Math.max(4, near) - 50) * Z
    cue.bottom = (Math.min(96, far) - 50) * Z
    cue.front = shape.front
    cue.global = shape.global
    if (shape.mirror != null) cue.mirror = shape.mirror * X
    if (shape.second) cue.second = true
    if (shape.charged) cue.charged = true
    if (shape.tip) cue.tip = cue.x + dir * shape.tip * X
    if (shape.core) cue.core = { x: shape.core[0] * X, z: shape.core[1] * Z }
  }
  g.cues.push(cue)
}
function project(g, f) {
  const v = g.fighters[f.slot],
    h = f.action.frames[f.fi].hit
  const attack =
    (f.def.unit == null || g.debug) &&
    h &&
    volume(
      {
        x: f.x + (f.facing > 0 ? h.x : -h.x - h.w),
        y: f.y + h.y,
        w: h.w,
        h: h.h,
      },
      f.z,
      8,
    )
  let frame = f.ft + 1
  for (let i = 0; i < f.fi; i++) frame += f.action.frames[i].t
  const special = f.tag === 'special'
  if (special && (f.fi === 0 || (f.fi === 1 && f.enter))) {
    const entry = arts[f.def.id].find((a) => a.key === f.actionId)
    const charge = f.fi === 0 ? f.ft / f.action.frames[0].t : 1
    projectCue(g, f, entry, windup(f, entry), charge)
    if (entry.effect === 'fire')
      for (const copy of f.copies || []) {
        if (!copy.ko) projectCue(g, copy, entry, plan(copy, entry, 0, copy.x, copy.z, true), charge)
      }
  }
  const active = special || f.tag === 'attack' || f.tag === 'airAtk' || f.tag === 'grab'
  const move = active
    ? {
        name: f.actionId,
        kind: special ? f.actionId : f.tag === 'grab' ? 'throw' : 'attack',
        frame,
        air: f.tag === 'airAtk' || (special && f.airborne()),
        rush: f.actionId === 'runAttack',
        fired: f.fi > 0,
        confirmed: f.confirmed,
      }
    : null
  const immune = f.invul / 60
  // Reuse the projected body instead of allocating a large record per actor per tick.
  v.x = f.x * X
  v.y = f.y * Y
  v.z = (f.z - 50) * Z
  v.vx = f.vx * 60 * X
  v.vy = f.vy * 60 * Y
  v.dir = f.facing
  v.hp = Math.max(0, f.hp)
  v.max = f.maxhp
  v.mp = f.mp
  v.maxmp = f.maxmp
  v.energy = (100 * f.mp) / f.maxmp
  v.sp = f.sp
  v.stamina = (100 * f.sp) / f.maxsp
  v.sprite = sprite(f)
  v.stride = f.stride
  v.action = f.actionId
  v.tag = f.tag
  v.move = move
  v.guard = f.tag === 'guard' || f.tag === 'airGuard' || f.tag === 'guardHit'
  v.rising = (f.action.effect === 'spring' || f.action.effect === 'rise') && f.fi === 1
  v.guardLoad = Math.min(1, f.pressure / guardLimit)
  v.broken = f.tag === 'dizzy'
  v.followHits = f.followHits
  v.grabHits = f.grabbing ? f.grabHits : null
  v.combo = f.combo
  v.finisher = ready(f, g.tick)
  v.streak = f.comboTimer / 60
  v.best = Math.max(v.best, f.combo)
  v.running = f.tag === 'run'
  v.roll = f.tag === 'roll' ? (f.action.frames[0].t - f.ft) / 60 : 0
  v.sleep = f.status.freeze / 60
  v.stasis = f.status.stasis
  v.shield = f.status.shield
  v.counter = f.counter || 0
  v.flash = f.flash / 42
  // Refill the visual timer only when a new protection window starts.
  v.immuneSpan = !immune || immune > (v.immune || 0) ? immune : v.immuneSpan
  v.immune = immune
  v.stun = f.tag === 'hurt' || f.tag === 'dizzy' || f.grabbedBy ? 0.2 : 0
  v.tumble = f.tag === 'fall'
  v.fallen = f.tag === 'lying' ? 0.4 : 0
  v.caught = f.grabbedBy?.slot ?? null
  v.down = f.koTimer / 60
  v.hitstop = f.hitstop
  v.weight = f.weight
  v.phase = f.fi
  v.phaseTime = f.ft
  v.phaseLength = f.action.frames[f.fi].t
  v.target = f.ai?.target?.slot ?? 1 - f.slot
  v.boxes =
    f.def.unit != null && !g.debug ? null : { body: f.canBeHit() ? volume(f.bdy(), f.z, 8) : null, attack }
  v.chain = ['attack1', 'attack2', 'attack3'].indexOf(f.actionId) + 1
  if (!v.flash) v.damageTrail = Math.max(v.hp, v.damageTrail - 3)
}
function makePad(f, raw) {
  const press = raw.pressed || {}
  const tap = (k) => !!(press[k] || (raw[k] && !f.last?.[k]))
  const h = {
    right: raw.x > 0.33,
    left: raw.x < -0.33,
    up: raw.z < -0.33,
    down: raw.z > 0.33,
    A: !!(raw.attack || press.attack),
    G: !!(raw.guard || press.guard),
    J: !!(raw.jump || press.jump),
  }
  const attackTap = tap('attack'),
    jumpTap = tap('jump')
  // A held guard stays armed even when the player takes longer than the tap sequence window.
  const chord =
    h.G && tap('jump')
      ? 'ult'
      : h.G && attackTap
        ? h.up
          ? 'lift'
          : h.down
            ? 'slam'
            : h.left || h.right
              ? 'skill'
              : null
        : null
  const wanted = arts[f.def.id].find((k) => tap(k.key) || k.key === chord)
  const rolling = f.tag === 'roll'
  // Keep a short tap through hitstop, landing or the tail of a previous roll.
  if (wanted || attackTap || jumpTap) f.quickRoll = null
  else if (
    tap('roll') &&
    !f.ko &&
    !f.status.freeze &&
    !f.grabbedBy &&
    !f.grabbing &&
    (rolling || f.action.ctrl === 2 || f.action.ctrl === 1 || ['guard', 'lying', 'land'].includes(f.tag))
  ) {
    f.quickRoll = { x: Number(h.right) - Number(h.left), left: 8 }
    f.buffer = null
    f.basicBuffer = f.jumpBuffer = 0
  }
  if (wanted && f.tag !== 'special') {
    const landOnly = f.actions[wanted.key].needGround && (f.airborne() || h.J)
    f.buffer = { key: wanted.key, left: landOnly ? 54 : 14 }
    f.gripInput = null
    if (h.G) {
      h.A = h.J = false
    }
  }
  if (rolling && tap('jump') && !wanted) f.jumpBuffer = 9
  if (f.jumpBuffer > 0 && !f.hitstop) {
    f.jumpBuffer--
    if (f.rollExit) {
      h.J = true
      f.jumpBuffer = 0
    } else if (rolling) h.J = false
  }
  if (f.grabbing) {
    // Capture edges, including taps inside hitstop, without carrying held attack into a grab.
    if (!wanted && (attackTap || tap('jump'))) {
      const dir = Number(h.right) - Number(h.left)
      f.gripInput = { dir, toss: !!dir || tap('jump') }
      f.buffer = null
    }
    h.A = h.J = false
  } else if (attackTap && !wanted) f.basicBuffer = 8
  f.last = raw
  if (f.hitstop > 0) return h
  if (
    f.def.id === 14 &&
    f.buffer?.key === 'slam' &&
    f.y > 22 &&
    f.vy <= 0 &&
    f.mp >= f.actions.slam.mp &&
    f.action.ctrl === 1
  ) {
    f.vy = Math.min(f.vy, -15)
  }
  const free = f.action.ctrl === 2 || f.tag === 'guard'
  const confirmed = f.tag === 'attack' && f.confirmed && f.fi === 2
  if (f.buffer && !f.ko) {
    const b = f.buffer
    const jumping = free && jumpTap && !h.G && f.sp >= 8
    const grip =
      f.grabbing && (f.actionId === 'grabbing' || (f.actionId === 'grabPunch' && f.fi >= 1 && !f.enter))
    const inAir =
      f.airborne() &&
      !f.airCast &&
      !f.actions[b.key].needGround &&
      (f.action.ctrl === 1 || (f.tag === 'airAtk' && f.fi === 2))
    if (!jumping && !f.status.freeze && (free || confirmed || grip || inAir || f.tag === 'land')) {
      if (inAir && (h.left || h.right) && !h.G && f.mp >= f.actions[b.key].mp) f.facing = h.right ? 1 : -1
      if (f.requestAction(b.key)) {
        f.pad.consume()
        f.basicBuffer = 0
        h.A = h.J = false
      }
      f.buffer = null
    } else if (--b.left <= 0) f.buffer = null
  }
  const cancel = confirmed && f.action.cancelTo && f.fi >= f.action.cancelFrom && f.ft >= 2
  if (f.basicBuffer > 0) {
    f.basicBuffer--
    if (free || cancel || f.action.ctrl === 1) {
      h.A = true
      f.basicBuffer = 0
    }
  }
  // A held button repeats once when the next attack window opens.
  if (h.A && f.pad.held.A && !free && !cancel && !f.grabbing) h.A = false
  if (!f.grabbing && !free && !cancel && f.action.ctrl !== 1 && f.actionId !== 'skill') h.A = false
  if (f.actionId === 'skill') {
    h.A = attackTap
    f.basicBuffer = 0
  }
  if (f.tag === 'airAtk' && !attackTap) h.A = false
  return h
}
export function resetDuel(g) {
  const s = sessions.get(g)
  if (!s) return
  for (const f of s.world.fighters) {
    f.pad.reset()
    f.quickRoll = null
    f.gripInput = null
    f.buffer = null
    f.basicBuffer = 0
    f.last = null
    f.jumpBuffer = 0
  }
}
export function engineWorld(g) {
  return sessions.get(g)?.world
}
export function initDuel(g, roster) {
  const emit = (f, kind, source = f.slot, text = '', extra = {}) => {
    const dur = kind === 'banner' ? 0.76 : kind === 'call' ? 0.53 : 0.36
    const owner = g.fighters[source] || g.fighters[0]
    g.fx.push({
      kind,
      i: f.slot,
      id: owner.id,
      source: owner.id,
      text,
      dir: f.facing,
      dur,
      ttl: dur,
      x: f.x * X,
      y: f.y * Y,
      z: (f.z - 50) * Z,
      ...extra,
    })
  }
  const sound = {
    hitHeavy: 'impact',
    impact: 'impact',
    hitLight: 'hit',
    shieldHit: 'block',
    block: 'block',
    land: 'land',
    dash: 'swish',
    throw: 'impact',
    roll: 'swish',
    whoosh: 'swish',
    skill: 'skill',
    ultimate: 'ult',
    ko: 'ko',
    guardBreak: 'shatter',
    reflect: 'reflect',
    grab: 'hit',
  }
  let input = {}
  const VFX = {
    shake(n) {
      g.shake = Math.max(g.shake, n)
    },
    zoomPunch() {
      g.punch = 1
    },
    burst(kind, x, y, z, opt) {
      if (kind === 'counter') emit(opt.victim, 'counter')
      if (kind === 'shatter' || kind === 'reflect') {
        const f = opt.victim
        if (kind === 'shatter' && f.def.unit == null) g.punch = 1
        emit(f, kind, f.slot, opt.perfect ? '绝反 ×3' : kind === 'reflect' ? '反弹' : '破防', {
          x: x * X,
          y: y * Y,
          z: (z - 50) * Z,
          perfect: opt.perfect,
        })
      }
      if (kind === 'rebound') emit({ x, y: y - 58, z, slot: 0, facing: 1 }, 'star')
      if (kind === 'dust' || kind === 'clash')
        emit(
          { x, y, z, slot: 0, facing: 1 },
          kind === 'dust' ? 'dust' : 'block',
          0,
          kind === 'dust' ? '' : '抵消',
        )
      if (kind === 'hitHeavy' || kind === 'hit' || kind === 'guard') {
        const f = opt.victim
        if (f.actionId === 'breakGuard') return
        const heavy = kind === 'hitHeavy' || opt?.power > 1.45 || !!opt.finisher
        const dir = -(opt?.facing || 1)
        if (f.def.unit != null && g.fighters.length >= 12) {
          emit(f, 'spark', opt.src.slot, '', {
            x: x * X,
            y: y * Y,
            big: heavy,
            guard: kind === 'guard',
            dur: 0.17,
            ttl: 0.17,
          })
          return
        }
        g.kick = dir
        if (heavy) g.punch = 0.8
        if (opt.finisher && f.def.unit == null) {
          g.shake = Math.max(g.shake, 16)
          g.sounds.push('shatter')
        }
        emit(f, kind === 'guard' ? 'block' : 'hit', opt.src.slot, kind === 'guard' ? '格挡' : '', {
          x: x * X,
          y: y * Y - 71 + (opt.src.actionId === 'attack3' ? 23 : 0),
          big: heavy,
          finisher: opt.finisher,
          spell: opt.spell,
          type: opt.lift ? 'rise' : 'jab',
          dir,
        })
      }
    },
    popup(msg, x, y, z) {
      emit({ x, y: 0, z, slot: 0, facing: 1 }, 'call', 0, msg)
    },
  }
  const H = createBattle(
    {
      VFX,
      SFX: {
        play(k) {
          if (sound[k]) g.sounds.push(sound[k])
        },
      },
      Keyboard: {
        heldFor: (i) =>
          makePad(world.fighters[i], g.online ? input.players[i] : i ? input.second || {} : input),
      },
    },
    g.seed,
  )
  const world = new H.World({ stage: { width: g.width / X } })
  g.fields = []
  g.cues = []
  g.threatened = new Set()
  world.mark = (f, entry, shape) => {
    // Replace a preceding pulse from the same move instead of stacking fills.
    const last = g.cues.findIndex((c) => c.slot === f.slot && c.effect === entry.effect)
    if (last >= 0 && entry.effect !== 'fault' && entry.effect !== 'blaze') g.cues.splice(last, 1)
    projectCue(g, f, entry, shape, null)
  }
  g.engine = 'arena-x'
  const defs = g.fighters.map((v) =>
    v.unit != null ? soldier(H, v) : register(H, v.id, roster[v.id], v.max, emit),
  )
  function spawn(i) {
    const v = g.fighters[i],
      human = v.copyOf == null && !g.auto && v.unit == null && (i === 0 || g.local || (g.online && i < g.humans))
    const f = new H.Fighter(defs[i], {
      team: v.team,
      human,
      playerIdx: i,
      difficulty: g.difficulty,
    })
    f.slot = i
    f.x = v.x / X
    f.z = v.z / Z + 50
    f.facing = v.dir
    if (v.unit != null) f.ai = new SoldierAI(f, v.team || g.online ? g.difficulty : 2, v.lane, v.rank)
    else if (!human) {
      f.ai = new H.AI(f, g.difficulty)
      // Flank the solo player in separate lanes, then close for the hit.
      if (g.sides && i < g.captains) f.ai.approach = v.z / Z
      if (v.copyOf != null) {
        f.copyOf = v.copyOf
        f.ai.wait = 0
      }
    }
    const take = f.takeHit
    f.takeHit = function (h, src, w) {
      const prev = this.hp,
        asleep = this.status.freeze > 0
      // Another ice wave breaks the crystal instead of renewing the freeze.
      if (asleep && h.ice) h = { ...h, sleep: 0, knockdown: true, vy: 6, vx: 8, burst: '碎冰' }
      if (asleep && !h.sleep) h = { ...h, dmg: Math.round(h.dmg * 1.4) }
      const success = take.call(this, h, src, w)
      if (success && prev > this.hp) {
        const amount = Math.min(prev, prev - this.hp)
        const a = g.fighters[src?.copyOf ?? src?.slot]
        if (a) a.damage += amount
        this.status.freeze = 0
        v.recoil = Math.sign(this.x - src.x) * Math.min(11, amount / 4)
        const last = g.fx.at(-1)
        if (last?.kind === 'hit' && last.i === this.slot) {
          last.text = String(Math.round(amount))
          if (last.finisher && this.def.unit == null) {
            g.fx = g.fx.filter((e) => !(e.i === src.slot && (e.kind === 'banner' || e.kind === 'call')))
            emit(src, 'payoff', src.slot, last.text, { label: last.finisher, ttl: 0.64, dur: 0.64 })
            last.featured = true
          }
        }
        if (!this.ko && this.tag !== 'guardHit' && this.actionId !== 'breakGuard') {
          if (h.sleep && !this.airborne() && !this.superArmor && !this.status.shield) {
            this.status.stasis = h.ice ? 'ice' : h.flash ? 'flash' : null
            if (h.ice) this.vx = this.vz = 0
            if (h.flash) {
              this.vx = this.vz = 0
              emit(this, 'focus', src.slot, '', { ttl: 1.1, dur: 1.1 })
            }
            this.status.freeze = h.sleep
            this.setAction('sleep')
          }
          if (h.pull && !this.superArmor && !this.status.shield) {
            this.z += (src.z - this.z) * (h.suction ? 0.93 : 0.58)
            if (h.suction) this.x += (src.x - this.x) * 0.68
            this.vx = (src.x - this.x) * (h.suction ? 0.08 : 0.18)
          }
          if (h.query) {
            const other = w.fighters.find(
              (t) =>
                t !== this && !t.ko && t.team !== src.team && Math.hypot(t.x - this.x, t.z - this.z) < 136,
            )
            if (other) {
              emit(this, 'link', src.slot, '', { other: other.slot })
              other.takeHit({ dmg: 6, vx: 1 }, src, w)
            }
          }
        }
      }
      return success
    }
    f.actions.sleep = {
      tag: 'sleep',
      frames: [
        {
          p: 'hurtHi',
          t: 120,
          onTick: (t) => {
            if (!t.status.freeze) t.setAction('stand')
          },
        },
      ],
      next: 'stand',
    }
    return f
  }
  for (let i = 0; i < g.fighters.length; i++) world.add(spawn(i))
  world.summon = (owner) => {
    if (owner.ko || owner.copyOf != null || !owner.actions.lift?.available?.(owner)) return
    // Stable slots keep both simulations in the same order across knockouts and re-casts.
    const copies = (owner.copies ??= [])
    const index = copies.findIndex((c) => c.ko)
    const slot = index < 0 ? world.fighters.length : copies[index].slot
    const id = owner.def.id
    const def = register(H, id, roster[id], Math.round(owner.maxhp * 0.15), emit, true)
    defs[slot] = def
    const { x, z } = copyPoint(owner)
    g.fighters[slot] = {
      id: def.id,
      team: owner.team,
      i: slot,
      role: 'copy',
      copyOf: owner.slot,
      x: x * X,
      z: (z - 50) * Z,
      dir: owner.facing,
      best: 0,
      kills: 0,
      damage: 0,
      damageTrail: def.hp,
    }
    const copy = spawn(slot)
    copy.world = world
    copy.invul = 12
    copies[index < 0 ? copies.length : index] = copy
    world.fighters[slot] = copy
    emit(copy, 'pages')
  }
  function teamAlive(team) {
    for (let i = 0; i < g.captains; i++) {
      const hero = world.fighters[i]
      if (hero.team === team && !hero.ko) return true
    }
    return false
  }
  world.onKO = (f, src) => {
    if (f.copyOf != null) {
      emit(f, 'pages')
      return
    }
    for (const c of f.copies || []) if (!c.ko) c.killBy(null, world)
    const eliminated = f.def.unit == null && !teamAlive(f.team)
    if (eliminated && g.reserves) g.reserves[f.team].fill(0)
    if (eliminated && g.captains > 2 && !g.auto) {
      for (const ally of world.fighters)
        if (ally.team === f.team && ally.def.unit != null) ally.killBy(null, world)
      for (const p of world.projs) if (p.team === f.team) p.dead = true
    }
    if (!src && f.def.unit != null) return
    if (src?.slot != null) g.fighters[src.copyOf ?? src.slot].kills++
    emit(f, 'call', f.slot, '击倒!')
  }
  sessions.set(g, {
    world,
    reinforce(f) {
      const v = g.fighters[f.slot]
      const stock = g.reserves[f.team]
      if (!stock[v.unit] || !teamAlive(f.team)) return
      stock[v.unit]--
      const next = spawn(f.slot)
      next.world = world
      next.facing = v.spawnDir
      next.x = next.facing > 0 ? 30 : world.width - 30
      next.z = Math.max(6, Math.min(94, 50 + v.lane))
      next.invul = 24
      world.fighters[f.slot] = next
    },
    controls(a) {
      input = a
    },
  })
  for (const f of world.fighters) project(g, f)
}
// HFX normal battle: one shared pulse per three world ticks.
// Use the 33 ms nominal stage frame, independently of the 60 Hz action timeline.
function recovery(world) {
  const pulses = (tick) => Math.floor((tick * 1000) / (60 * 99))
  const due = pulses(world.time + 1) !== pulses(world.time)
  for (const f of world.fighters) {
    f.mpRegen = 0
    if (!due || f.ko || f.hp <= 0 || f.hitstop > 0) continue
    const injured = ['hurt', 'fall', 'lying', 'grabbed', 'dizzy', 'sleep'].includes(f.tag)
    if (f.hp >= 1.5 && f.hp < f.maxhp * 0.15 && !injured && f.invul <= 0) {
      f.hp = Math.min(f.maxhp * 0.15, f.hp + f.maxhp / 2000)
    }
    const missing = 1 - f.hp / f.maxhp
    f.mpRegen = (Math.max(3.5, 1 + 5 * missing) * f.maxmp) / 500
  }
}
export function runDuel(g, dt, a) {
  const { world, controls, reinforce } = sessions.get(g)
  controls(a)
  g.tick++
  g.threatened.clear()
  g.fx = g.fx.filter((e) => (e.ttl -= dt) > 0)
  g.punch = Math.max(0, g.punch - dt * 4.2)
  g.shake = Math.max(0, g.shake - dt * 70)
  if (g.cues.length) g.cues = g.cues.filter((c) => c.charge === null && g.tick - c.tick < c.life)
  recovery(world)
  world.update()
  g.fields.length = 0
  for (const [owner, zone] of world.fields) {
    if (owner.ko) continue
    const age = world.time - zone.start
    g.fields.push({
      x: zone.x * X,
      z: (zone.z - 50) * Z,
      team: owner.team,
      kind: zone.kind,
      rx: zone.radius * X,
      rz: zone.depth * Z,
      phase: (age % zone.interval) / zone.interval,
      left: 3 - Math.floor(age / zone.interval),
    })
  }
  for (const f of world.fighters) {
    if (f.ko && f.def.unit != null && f.koTimer >= 66) {
      if (f.koTimer === 96 + g.fighters[f.slot].rank * 8) reinforce(f)
      if (world.fighters[f.slot] === f) continue
    }
    project(g, world.fighters[f.slot])
    if (f.copies) g.fighters[f.slot].copyCount = f.copies.filter((c) => !c.ko).length
  }
  g.shots = world.projs
    .filter((p) => !p.dead)
    .map((p) => ({
      i: p.team,
      id: p.originalId,
      reflected: !!p.reflected,
      perfect: !!p.hit.perfect,
      owner: p.src.slot,
      x: p.x * X,
      y: p.y * Y,
      z: (p.z - 50) * Z,
      life: p.life / 60,
      delay: 0,
      dir: p.facing,
      art: p.art,
      trail: trailFor(p),
      radius: p.r * X,
      box: volume(p.box(), p.z, laneDepth),
    }))
  if (g.fighters.slice(2).some((v) => v.copyOf == null || v.hp)) {
    const xs = g.fighters.filter((f) => f.hp > 0).map((f) => f.x)
    if (!xs.length) return
    const near = Math.min(...xs),
      far = Math.max(...xs)
    g.view += (Math.max(630, far - near + 208) - g.view) * 0.054
    g.cam += ((near + far) * 0.5 - g.cam) * 0.09
  } else {
    const [a, b] = g.fighters
    g.view += (Math.max(728, Math.min(1150, Math.abs(a.x - b.x) + 330)) - g.view) * 0.08
    g.cam += ((a.x + b.x) * 0.5 - g.cam) * 0.1
  }
}
