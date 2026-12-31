import { createBattle, guardLimit } from './x-world.js'
import { arts, register } from './arts.js'

// Keep the engine's own coordinate system, tick counters and objects private to each match.
// Sprite drawing consumes a projection only. It never feeds world-space positions back.
const X = 1.62,
  Y = 1.6,
  Z = 2.74
const sessions = new WeakMap()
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
  if (tag === 'grab') return id === 'throw' ? 16 : 11
  if (strikes[id]) return fi === 2 && ft >= 5 ? (f.y ? 17 : 1) : strikes[id][fi]
  if (tag === 'special') {
    const lift = ['rise', 'spring'].includes(f.action.effect)
    if (!fi) return lift ? 15 : id === 'ult' ? 12 : 10
    if (fi === f.action.frames.length - 1) return ft < 5 ? 14 : 1
    const effect = f.action.effect
    if (effect === 'flurry') return fi % 2 ? 11 : 13
    if (effect === 'thrust' || effect === 'dash' || effect === 'express') return fi % 2 ? 13 : 11
    if (effect === 'spin' || effect === 'moon') return fi % 2 ? 13 : 14
    if (effect === 'break' || effect === 'quake') return 14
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
function project(g, f) {
  const v = g.fighters[f.slot],
    h = f.action.frames[f.fi].hit
  const attack =
    h && volume({ x: f.x + (f.facing > 0 ? h.x : -h.x - h.w), y: f.y + h.y, w: h.w, h: h.h }, f.z, 8)
  const frame = f.action.frames.slice(0, f.fi).reduce((a, k) => a + k.t, 0) + f.ft + 1
  const special = f.tag === 'special'
  const active = special || f.tag === 'attack' || f.tag === 'airAtk' || f.tag === 'grab'
  const move = active
    ? {
        name: f.actionId,
        kind: special ? f.actionId : f.tag === 'grab' ? 'throw' : 'attack',
        frame,
        air: f.tag === 'airAtk',
        rush: f.actionId === 'runAttack',
        fired: f.fi > 0,
        confirmed: f.confirmed,
      }
    : null
  Object.assign(v, {
    x: f.x * X,
    y: f.y * Y,
    z: (f.z - 50) * Z,
    vx: f.vx * 60 * X,
    vy: f.vy * 60 * Y,
    dir: f.facing,
    hp: Math.max(0, f.hp),
    max: f.maxhp,
    mp: f.mp,
    maxmp: f.maxmp,
    energy: (100 * f.mp) / f.maxmp,
    sp: f.sp,
    stamina: (100 * f.sp) / f.maxsp,
    sprite: sprite(f),
    action: f.actionId,
    tag: f.tag,
    move,
    guard: f.tag === 'guard' || f.tag === 'airGuard' || f.tag === 'guardHit',
    rising: (f.action.effect === 'spring' || f.action.effect === 'rise') && f.fi === 1,
    guardLoad: Math.min(1, f.pressure / guardLimit),
    broken: f.broken > 0,
    followHits: f.followHits,
    combo: f.combo,
    streak: f.comboTimer / 60,
    best: Math.max(v.best, f.combo),
    running: f.tag === 'run',
    roll: f.tag === 'roll' ? (f.action.frames[0].t - f.ft) / 60 : 0,
    sleep: f.status.freeze / 60,
    shield: f.status.shield,
    flash: f.flash / 42,
    immune: f.invul / 60,
    stun: f.tag === 'hurt' || f.tag === 'dizzy' ? 0.2 : 0,
    tumble: f.tag === 'fall',
    fallen: f.tag === 'lying' ? 0.4 : 0,
    caught: f.grabbedBy?.slot ?? null,
    down: f.koTimer / 60,
    hitstop: f.hitstop,
    weight: f.weight,
    phase: f.fi,
    phaseTime: f.ft,
    phaseLength: f.action.frames[f.fi].t,
    target: f.ai?.target?.slot ?? 1 - f.slot,
    boxes: { body: f.canBeHit() ? volume(f.bdy(), f.z, 8) : null, attack },
    chain: ['attack1', 'attack2', 'attack3'].indexOf(f.actionId) + 1,
  })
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
    dash: !!(raw.dash || press.dash),
    J: !!(raw.jump || press.jump),
  }
  const attackTap = tap('attack')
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
  if (wanted) f.buffer = { key: wanted.key, left: 14 }
  else if (tap('dash') && !f.airborne() && f.tag !== 'lying') {
    f.buffer = {
      key: 'rollGround',
      left: rolling ? 24 : 12,
      dir: Math.abs(raw.x) > 0.33 ? Math.sign(raw.x) : 0,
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
  if (attackTap) f.basicBuffer = 8
  f.last = raw
  if (f.hitstop > 0) return h
  const free = f.action.ctrl === 2 || f.tag === 'guard'
  if (free && h.dash && !f.basicBuffer && !h.A && !h.J && !f.buffer) f.buffer = { key: 'rollGround', left: 1 }
  const confirmed = f.tag === 'attack' && f.confirmed && f.fi === 2
  if (f.buffer && !f.ko) {
    const b = f.buffer
    if ((free || (confirmed && b.key !== 'rollGround')) && !f.grabbing && !f.airborne() && !f.status.freeze) {
      if (b.key === 'rollGround') f.facing = (Math.abs(raw.x) > 0.33 ? Math.sign(raw.x) : b.dir) || f.facing
      if (f.requestAction(b.key)) {
        f.pad.consume()
        f.basicBuffer = 0
      }
      f.buffer = null
    } else if (!raw[b.key] && --b.left <= 0) f.buffer = null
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
  if (f.grabbing && !attackTap && !h.J && !h.right && !h.left) h.A = false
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
      if (kind === 'shatter' || kind === 'reflect') {
        const f = opt.victim
        if (kind === 'shatter') g.punch = 1
        emit(f, kind, f.slot, kind === 'reflect' ? '反弹' : '破防', { x: x * X, y: y * Y, z: (z - 50) * Z })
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
        const heavy = kind === 'hitHeavy' || opt?.power > 1.45
        const dir = -(opt?.facing || 1)
        g.kick = dir
        if (heavy) g.punch = 0.8
        emit(f, kind === 'guard' ? 'block' : 'hit', opt.src.slot, kind === 'guard' ? '格挡' : '', {
          x: x * X,
          y: y * Y - 71 + (opt.src.actionId === 'attack3' ? 23 : 0),
          big: heavy,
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
      Keyboard: { heldFor: (i) => makePad(world.fighters[i], i ? input.second || {} : input) },
    },
    g.seed,
  )
  const world = new H.World({ stage: { width: g.width / X } })
  g.engine = 'arena-x'
  const defs = g.fighters.map((v) => register(H, v.id, roster[v.id], v.max, emit))
  function spawn(i) {
    const v = g.fighters[i],
      human = !g.auto && (i === 0 || g.local)
    const f = new H.Fighter(defs[i], { team: v.team, human, playerIdx: i })
    f.slot = i
    f.x = v.x / X
    f.z = v.z / Z + 50
    f.facing = v.dir
    if (!human) f.ai = new H.AI(f, g.difficulty)
    const take = f.takeHit
    f.takeHit = function (h, src, w) {
      const prev = this.hp,
        asleep = this.status.freeze > 0
      if (asleep && !h.sleep) h = { ...h, dmg: Math.round(h.dmg * 1.4) }
      const success = take.call(this, h, src, w)
      if (success && prev > this.hp) {
        const amount = Math.min(prev, prev - this.hp)
        const a = g.fighters[src?.slot]
        if (a) a.damage += amount
        this.status.freeze = 0
        v.recoil = Math.sign(this.x - src.x) * Math.min(11, amount / 4)
        const last = g.fx.at(-1)
        if (last?.kind === 'hit' && last.i === this.slot) last.text = String(Math.round(amount))
        if (!this.ko && this.tag !== 'guardHit' && this.actionId !== 'breakGuard') {
          if (h.sleep && !this.airborne() && !this.superArmor && !this.status.shield) {
            this.status.freeze = h.sleep
            this.setAction('sleep')
          }
          if (h.pull && !this.superArmor && !this.status.shield) {
            this.z += (src.z - this.z) * 0.58
            this.vx = (src.x - this.x) * 0.18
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
  world.onKO = (f, src) => {
    if (src?.slot != null) g.fighters[src.slot].kills++
    emit(f, 'call', f.slot, '击倒!')
  }
  sessions.set(g, {
    world,
    spawn,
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
  const { world, spawn, controls } = sessions.get(g)
  controls(a)
  g.elapsed += dt
  g.time = Math.max(0, g.time - dt)
  g.tick++
  g.fx = g.fx.filter((e) => (e.ttl -= dt) > 0)
  g.punch = Math.max(0, g.punch - dt * 4.2)
  g.shake = Math.max(0, g.shake - dt * 70)
  recovery(world)
  world.update()
  for (let f of world.fighters) {
    const v = g.fighters[f.slot]
    if (g.auto && f.ko && f.koTimer > 93) {
      v.x = [135, 785, 315, 605][v.i]
      v.z = 0
      f = world.fighters[v.i] = spawn(v.i)
      f.invul = 42
    }
    project(g, f)
  }
  g.shots = world.projs
    .filter((p) => !p.dead)
    .map((p) => ({
      i: p.team,
      id: p.originalId,
      reflected: !!p.reflected,
      owner: p.src.slot,
      x: p.x * X,
      y: p.y * Y,
      z: (p.z - 50) * Z,
      life: p.life / 60,
      delay: 0,
      dir: p.facing,
      art: p.art,
      box: volume(p.box(), p.z, 12),
    }))
  if (g.auto) {
    const xs = g.fighters.map((f) => f.x)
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
