// Fixed 60 Hz. Source timings are nominal 33 ms units. Never pause the whole scene for a hit.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const ticks = (n) => Math.round(n * 1.98)
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
const body = (tag, p, t = 1, next = 'stand', ctrl = 0) => ({ tag, frames: [{ p, t }], next, ctrl })
// Guard load is independent of stamina, decaying once per nominal 33 ms.
export const guardLimit = 180
const pressure = (h) => h.pressure ?? [h.ranged ? 42 : 55, 72, 95, 135, 200][h.brk || 0]
function basics(def) {
  const axe = def.id === 4
  function strike(p, t, dmg, fall, range, vx, vy, cancelTo, tag = 'attack') {
    const heavy = fall > 60
    const hit = {
      x: 5,
      y: tag === 'airAtk' ? -12 : 20,
      w: range + (axe ? 10 : 0),
      h: 65,
      dmg: dmg + (axe ? 3 : 0),
      fall,
      pressure: (heavy ? 102 : p === 'punch3' ? 91 : p === 'punch2' ? 65 : 54) + (axe ? 9 : 0),
      vx,
      vy,
      brk: heavy ? 2 : axe ? 1 : 0,
      stun: heavy ? 5 : 4,
      selfStun: heavy ? 3 : 2,
    }
    return {
      tag,
      frames: [
        {
          p: heavy ? 'kickWind' : 'punchWind',
          t: t + (axe ? 2 : 0),
          sfx: 'whoosh',
          vx: tag === 'airAtk' ? undefined : 0,
        },
        { p, t: 5, hit, vx: tag === 'airAtk' ? undefined : heavy ? 5 : 2.8 },
        { p: 'guard', t: heavy ? 14 : 8 },
      ],
      next: tag === 'airAtk' ? 'jumpFall' : 'stand',
      cancelTo,
      cancelFrom: 2,
    }
  }
  const gait = (tag, t) => ({ tag, ctrl: 2, frames: [1, 2, 3, 4].map((n) => ({ p: tag + n, t })), next: tag })
  return {
    stand: body('stand', 'stand', 60, 'stand', 2),
    walk: gait('walk', 6),
    run: gait('run', 4),
    jumpFall: body('jump', 'jumpFall', 120, 'jumpFall', 1),
    jump: body('jump', 'jumpUp', 15, 'jumpFall', 1),
    dash: body('dash', 'jumpDash', 17, 'jumpFall', 1),
    guard: body('guard', 'guard', 90, 'guard'),
    guardHit: body('guardHit', 'guard', 7, 'guard'),
    rollSide: body('roll', 'crouch', 14),
    rollGround: body('roll', 'crouch', 24),
    land: body('land', 'land', 3),
    hurt1: body('hurt', 'hurtHi', 11),
    hurt2: body('hurt', 'hurtHi', 15),
    hurt3: body('hurt', 'hurtHi', 9, 'dizzy'),
    breakGuard: body('dizzy', 'hurtHi', 58),
    breakJab: body('dizzy', 'hurtHi', 34),
    breakGrab: body('dizzy', 'hurtHi', 42),
    dizzy: body('dizzy', 'hurtHi', 35),
    fall: body('fall', 'hurtHi', 150, 'fall'),
    lying: body('lying', 'land', 24, 'rise'),
    rise: body('rise', 'crouch', 9),
    ko: body('lying', 'land', 600, 'ko'),
    grabbing: body('grab', 'grabbing', 42, 'throw'),
    grabbed: body('grabbed', 'hurtHi', 60),
    throw: body('grab', 'throwOut', 17),
    attack1: strike('punch1', 4, 18, 60, 49, 1.5, 0, 'attack2'),
    attack2: strike('punch2', 4, 21, 60, 54, 1.9, 0, 'attack3'),
    attack3: strike('punch3', 6, 28, 70, 60, 2.8, 0, 'finish'),
    finish: strike('kickHigh', 8, 38, 145, 69, 8, 8),
    runAttack: strike('kickHigh', 4, 35, 190, 64, 8, 6),
    airAttack: strike('airKick', 3, 29, 126, 59, 6, 5, null, 'airAtk'),
  }
}
class Pad {
  constructor() {
    this.reset()
  }
  reset() {
    this.held = {}
    this.pressed = {}
    this.frame = 0
    this.taps = {}
    this.consume()
  }
  consume() {
    this.events = []
  }
  step(h, dir) {
    this.frame++
    this.pressed = {}
    for (const k in h) if (h[k] && !this.held[k]) this.pressed[k] = true
    this.held = h
    this.x = +!!h.right - +!!h.left
    this.z = +!!h.down - +!!h.up
    const vertical = this.pressed.up || this.pressed.down
    this.sideTap = vertical && this.frame - this.taps['z' + this.z] <= 13
    if (vertical) this.taps['z' + this.z] = this.frame
    const turn = this.pressed.left || this.pressed.right
    this.sprint = turn && this.frame - this.taps[this.x] <= 13
    if (turn) this.taps[this.x] = this.frame
    this.events = this.events.filter((e) => this.frame - e.at <= 16)
    for (const [key, on] of [
      ['G', this.pressed.G],
      ['U', this.pressed.up],
      ['D', this.pressed.down],
      [this.x * dir > 0 ? 'F' : 'B', turn],
      ['A', this.pressed.A],
      ['J', this.pressed.J],
    ])
      if (on) this.events.push({ key, at: this.frame })
  }
  match(keys) {
    return keys.every((k, i) => this.events[this.events.length - keys.length + i]?.key === k)
  }
}
export function createBattle({ VFX, SFX, Keyboard }, seed) {
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const H = {
    defineChar(d) {
      Object.assign(d.actions, basics(d))
    },
    shoot(src, s) {
      const p = {
        ...s,
        src,
        originalId: src.def.id,
        x: src.x + src.facing * s.hx,
        y: src.y + s.hy,
        z: src.z,
        vx: s.vx * src.facing,
        vz: s.vz || 0,
        team: src.team,
        facing: src.facing,
        hits: s.hits || 1,
        touched: new Set(),
        box() {
          return { x: this.x - this.r, y: this.y - this.r, w: 2 * this.r, h: 2 * this.r }
        },
      }
      H.world.projs.push(p)
    },
  }
  class Fighter {
    constructor(def, { team, human, playerIdx }) {
      Object.assign(this, {
        def,
        team,
        human,
        slot: playerIdx,
        actions: { ...def.actions },
        pad: new Pad(),
        mem: {},
        status: { freeze: 0, shield: 0 },
        hp: def.hp,
        maxhp: def.hp,
        mp: def.mp,
        maxmp: def.mp,
        sp: def.sp,
        maxsp: def.sp,
        rest: 0,
        mpRegen: 0,
        x: 0,
        y: 0,
        z: 50,
        facing: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        stride: 0,
        airUsed: false,
        airStrike: false,
        fall: 0,
        dizzy: 0,
        pressure: 0,
        broken: 0,
        followHits: 0,
        hitstop: 0,
        weight: 0,
        flash: 0,
        invul: 0,
        superArmor: 0,
        combo: 0,
        comboTimer: 0,
        ko: false,
        koTimer: 0,
        grabbedBy: null,
        grabbing: null,
      })
      this.setAction('stand')
    }
    airborne() {
      return this.y > 0 || this.vy > 0
    }
    bdy() {
      return { x: this.x - 15, y: this.y, w: 30, h: this.tag === 'roll' ? 40 : 96 }
    }
    canBeHit() {
      return !this.invul && !this.ko && this.tag !== 'lying' && !this.grabbedBy
    }
    isGuarding(x) {
      return (
        !this.broken && (this.tag === 'guard' || this.tag === 'guardHit') && (x - this.x) * this.facing >= 0
      )
    }
    spend(n) {
      if (this.sp < n) return false
      this.sp -= n
      this.rest = 0
      return true
    }
    drop() {
      if (this.grabbing) {
        const v = this.grabbing
        this.grabbing = v.grabbedBy = null
        v.setAction('stand')
      }
    }
    setAction(key, { frame = 0 } = {}) {
      if (this.grabbing && key !== 'throw' && key !== 'grabbing') this.drop()
      this.rollExit = this.tag === 'roll' && key === 'stand'
      if (this.rollExit) {
        this.ready = 36
        this.vx = 0
        if (!this.pad.x && !this.pad.held.dash) {
          let opponent,
            distance = Infinity
          for (const v of H.world.fighters) {
            if (v.team === this.team || v.ko) continue
            const d = Math.abs(this.x - v.x) + Math.abs(this.z - v.z) * 2
            if (d < distance) {
              distance = d
              opponent = v
            }
          }
          if (opponent) this.facing = Math.sign(opponent.x - this.x) || this.facing
        }
      }
      if (this.broken && ['stand', 'rise', 'fall', 'grabbed', 'sleep'].includes(key)) {
        this.pressure = this.broken = this.followHits = 0
      }
      this.actionId = key
      this.action = this.actions[key]
      if (
        this.action.tag === 'attack' ||
        this.action.tag === 'special' ||
        this.tag === 'hurt' ||
        this.tag === 'guard'
      )
        this.ready = 95
      this.tag = this.action.tag
      this.fi = frame
      this.ft = 0
      this.hitList = {}
      this.confirmed = false
      this.enter = true
      this.superArmor = 0
      this.action.onStart?.(this)
      if (key === 'rise') {
        this.invul = 33
        this.fall = this.dizzy = 0
      }
      if (this.tag === 'roll') {
        // A tired fighter may still escape, but exposes their recovery earlier.
        const side = key === 'rollSide'
        const cost = side ? 20 : 36
        const tired = this.sp < cost
        this.sp = Math.max(0, this.sp - cost)
        this.rest = 0
        this.invul = side ? (tired ? 9 : 13) : tired ? 12 : 19
        this.vx = this.vz = 0
        this.rollZ = side ? this.pad.z : 0
        this.pad.consume()
        VFX.burst('dust', this.x, 0, this.z)
        SFX.play('roll')
      }
      if (key === 'throw' && this.grabbing) {
        const v = this.grabbing
        this.drop()
        v.takeHit({ dmg: 52, fall: 205, vx: 8, vy: 8, stun: 4, selfStun: 2 }, this, H.world)
      }
    }
    requestAction(key) {
      const a = this.actions[key]
      if (!a || this.ko || this.mp < (a.mp || 0) || (a.needGround && this.airborne())) return false
      if (a.tag === 'roll' && (this.airborne() || this.tag === 'roll')) return false
      if (key === 'rollGround' && this.x <= 25) this.facing = 1
      if (key === 'rollGround' && this.x >= H.world.width - 25) this.facing = -1
      this.mp -= a.mp || 0
      this.setAction(key)
      return true
    }
    killBy(src, w) {
      if (this.ko) return
      this.ko = true
      this.hp = 0
      this.drop()
      this.status.freeze = 0
      this.setAction('fall')
      this.vy = 7
      this.vx = (src?.facing || 1) * 6
      w.onKO?.(this, src)
    }
    takeHit(h, src, w) {
      if (!this.canBeHit()) return false
      // Projectiles approach independently of their owners.
      const dir = h.incoming || Math.sign(this.x - src.x) || src.facing
      const guard = this.isGuarding(this.x - dir)
      if (guard) this.pressure += pressure(h)
      const brokenNow = guard && this.pressure > guardLimit
      const block = guard && !brokenNow
      const follow =
        this.broken &&
        this.followHits < 2 &&
        !h.ranged &&
        !h.knockdown &&
        src.tag === 'attack' &&
        (h.fall ?? 60) < 120 &&
        !this.airborne()
      // Sustained strings scale per victim, never across a crowd or a new exchange.
      const scale = 1 - Math.min(0.48, Math.max(0, (this.string || 0) - 2) * 0.18)
      const raw = Math.round((h.dmg || 0) * (src.def?.force ?? 1) * scale),
        absorb = guard ? 0 : Math.min(raw, this.status.shield)
      this.status.shield -= absorb
      const damage = guard ? Math.ceil(raw * 0.1) : raw - absorb
      const armored = this.superArmor > 0 && (h.priority ?? 1) <= (this.action.priority ?? 1) && h.brk !== 4
      const resist = !damage || guard || armored
      this.hp = Math.max(0, this.hp - damage)
      const fall = h.fall ?? 60
      if (!resist) {
        this.fall = Math.min(fall < 120 && this.fall < 120 ? 180 : 240, this.fall + fall)
        this.dizzy += h.dizzy ?? 30
      }
      const launch =
        !resist &&
        !follow &&
        (this.fall > 180 || h.knockdown || this.airborne() || this.tag === 'fall' || !this.hp)
      const heavy = brokenNow || launch || (!resist && (fall >= 120 || this.fall > 120))
      this.weight = launch ? 4 : resist ? 0 : this.fall <= 60 ? 1 : this.fall <= 120 ? 2 : 3
      this.hitstop = Math.max(
        this.hitstop,
        ticks(armored ? 1 : brokenNow ? 7 : block ? (h.stun ?? 4) + 1 : (h.stun ?? (heavy ? 5 : 4))),
      )
      if (!h.ranged)
        src.hitstop = Math.max(
          src.hitstop,
          ticks(brokenNow ? 3 : block ? 2 : (h.selfStun ?? (heavy ? 3 : 2))),
        )
      if (!this.hp) this.killBy(src, w)
      else if (brokenNow) {
        this.setAction('breakGuard')
        this.broken = 120
        this.followHits = this.fall = this.string = 0
        this.weight = 3
        this.flash = 12
        this.vx = dir * 3.35
        this.pad.consume()
        this.basicBuffer = 0
        this.buffer = null
        VFX.burst('shatter', this.x - dir * 20, this.y + 54, this.z, { victim: this, src })
        VFX.zoomPunch()
      } else if (block) {
        this.setAction('guardHit')
        this.vx = dir * Math.max(0.5, Math.abs(h.vx ?? 2) / 2)
      } else if (!resist) {
        this.facing = -dir
        const push = dir * (h.vx ?? 2)
        // Keep same-direction momentum, and let an opposing hit subtract from it.
        this.vx = this.vx * push < 0 ? this.vx + push : Math.abs(this.vx) > Math.abs(push) ? this.vx : push
        if (follow) {
          this.followHits++
          this.setAction(this.followHits === 1 ? 'breakJab' : 'breakGrab')
          this.vx = dir * 0.85
        } else if (launch) {
          this.setAction('fall')
          this.vy = h.vy || 6
          this.bounced = false
          this.wall = false
        } else {
          this.broken = this.followHits = 0
          this.setAction('hurt' + this.weight)
        }
        this.flash = 12
      }
      if (!block && damage) {
        src.combo++
        src.comboTimer = 54
        this.string = (this.string || 0) + 1
        this.stringTime = 50
      }
      VFX.burst(
        block || !damage ? 'guard' : heavy ? 'hitHeavy' : 'hit',
        this.x - dir * 11,
        this.y + 52,
        this.z,
        { facing: -dir, victim: this, src, lift: launch },
      )
      VFX.shake(block ? 2 : launch ? 12 : heavy ? 8 : 4)
      SFX.play(brokenNow ? 'guardBreak' : block || !damage ? 'block' : heavy ? 'hitHeavy' : 'hitLight')
      if (launch) VFX.zoomPunch()
      return true
    }
    input() {
      const p = this.pad,
        h = p.held,
        x = p.x,
        z = p.z
      if (this.ko || this.status.freeze || this.grabbedBy) return
      if (this.grabbing) {
        if (h.A || h.J) {
          if (x) this.facing = x
          this.setAction('throw')
        }
        return
      }
      if (this.tag === 'fall' && this.vy < 0 && p.pressed.J && this.spend(18)) {
        this.airUsed = true
        this.invul = 20
        this.vy = 3
        this.setAction('jumpFall')
        this.fall = 0
        return
      }
      if (
        this.tag === 'lying' &&
        (p.sprint || p.sideTap || ((x || z) && (h.G || h.dash)) || p.pressed.dash)
      ) {
        this.fall = this.dizzy = 0
        if (x) this.facing = x
        this.requestAction(z && !p.sprint ? 'rollSide' : 'rollGround')
        return
      }
      if (this.tag === 'lying' && p.pressed.J && this.spend(18)) {
        this.setAction('rise')
        return
      }
      if (this.action.ctrl === 1) {
        if (!this.airUsed && (p.pressed.J || p.sprint || p.pressed.dash)) {
          const back = x * this.facing < 0
          if (this.spend(back ? 8 : 16)) {
            this.airUsed = true
            this.setAction('dash')
            this.vx = (x || this.facing) * (back ? 3.6 : 5.8)
            this.vz = z * 1.75
            this.vy = back ? 6.3 : 3.8
            SFX.play('dash')
            return
          }
        }
        if (h.A && !this.airStrike) {
          this.airStrike = true
          this.setAction('airAttack')
        }
        return
      }
      if (
        this.action.cancelTo &&
        this.confirmed &&
        this.fi >= this.action.cancelFrom &&
        this.ft >= 2 &&
        h.A
      ) {
        this.setAction(this.action.cancelTo)
        return
      }
      if (this.action.ctrl !== 2 && this.tag !== 'guard') return
      const command = this.def.specialList.find((a) => p.match(a.keys) && (!a.cond || a.cond(this)))
      if (command) {
        p.consume()
        this.requestAction(command.id)
        return
      }
      const running = (this.tag === 'run' && x === this.facing) || p.sprint || (this.rollExit && x)
      if (this.rollExit && x) this.facing = x
      if (h.G) {
        if (running && (p.pressed.G || this.rollExit)) {
          if (x) this.facing = x
          if (this.requestAction('rollGround')) return
        }
        if (this.tag !== 'guard') this.setAction('guard')
        this.vx = 0
        return
      }
      if (x) this.facing = x
      if (p.pressed.J && this.spend(running ? 20 : 8)) {
        this.setAction(running ? 'dash' : 'jump')
        this.vy = this.def.jumpPower
        this.vx = x * (running ? 6 : 3.1)
        this.vz = z * this.def.zSpeed
        SFX.play('dash')
        return
      }
      if (h.A) {
        if (!x) {
          const v = H.world.fighters.find(
            (t) =>
              !t.ko && t.team !== this.team && Math.abs(t.x - this.x) < 90 && Math.abs(t.z - this.z) < 16,
          )
          if (v) this.facing = Math.sign(v.x - this.x) || this.facing
        }
        this.setAction(running ? 'runAttack' : 'attack1')
        return
      }
      if (x || z) {
        const v = H.world.fighters.find(
          (v) =>
            v.team !== this.team &&
            (v.tag === 'dizzy' || v.actionId === 'hurt3') &&
            v.canBeHit() &&
            ((v.x - this.x) * x > 0 || (v.z - this.z) * z > 0) &&
            Math.abs(v.x - this.x) < 49 &&
            Math.abs(v.z - this.z) < 12,
        )
        if (v) {
          this.facing = Math.sign(v.x - this.x) || this.facing
          this.setAction('grabbing')
          v.setAction('grabbed')
          this.grabbing = v
          v.grabbedBy = this
          v.hitstop = 0
          this.vx = v.vx = 0
          SFX.play('grab')
          return
        }
      }
      const key = running ? 'run' : x || z ? 'walk' : 'stand'
      if (this.actionId !== key) this.setAction(key)
      if (
        key === 'stand' &&
        H.world.fighters.some((v) => v.team !== this.team && !v.ko && Math.abs(this.x - v.x) < 117)
      )
        this.ready = 42
      this.vx = x * (running ? this.def.runSpeed : this.def.walkSpeed)
      this.stride = (this.stride + Math.hypot(this.vx, z * this.def.zSpeed) / 16) % 5
      this.z = clamp(this.z + z * this.def.zSpeed, 4, 96)
    }
    advanceRoll() {
      const side = this.actionId === 'rollSide'
      const end = this.action.frames[0].t
      const remaining = end - this.ft
      // A forward roll commits to a heading. Depth can be steered on every tick.
      const x = side ? this.pad.x : this.facing
      const z = side ? this.rollZ : this.pad.z
      const diagonal = x && z ? 0.7 : 1
      const drive = Math.min(1, (this.ft + 2) / 3, remaining / 5)
      this.vx = x * this.def.runSpeed * drive * diagonal
      const depth = side ? this.def.zSpeed * 1.5 : this.def.walkSpeed * 0.5
      this.z = clamp(this.z + z * depth * drive * diagonal, 4, 96)
      if (this.ft % 6 === 4 && remaining > 4) VFX.burst('dust', this.x - x * 9, 0, this.z)
    }
    update(pulse) {
      if (this.ko) this.koTimer++
      if (pulse) {
        if (this.pressure > 0) this.pressure--
        if (this.broken > 0) this.broken--
      }
      if (this.hitstop > 0) {
        this.hitstop--
        return
      }
      if (this.ready) this.ready--
      if (this.flash) this.flash--
      if (this.invul) this.invul--
      if (this.comboTimer && !--this.comboTimer) this.combo = 0
      if (this.stringTime && !--this.stringTime) this.string = 0
      if (this.shieldLife && !--this.shieldLife) this.status.shield = 0
      if (this.status.freeze) this.status.freeze--
      if (this.superArmor) this.superArmor--
      if (this.ko && this.tag === 'lying') return
      if (pulse && !this.ko) {
        if (!this.grabbedBy) this.fall = Math.max(0, this.fall - 1)
        this.dizzy = Math.max(0, this.dizzy - 1)
        this.sp = Math.min(this.maxsp, this.sp + 2.5 + this.rest ** 2 / 800)
        this.rest = Math.min(160, this.rest + 1)
      }
      this.mp = Math.min(this.maxmp, this.mp + this.mpRegen)
      this.input()
      this.rollExit = false
      const a = this.action,
        k = a.frames[this.fi]
      if (this.enter) {
        this.enter = false
        if (k.vx != null) this.vx = k.vx * this.facing
        if (k.vy != null) this.vy = k.vy
        if (k.sfx) SFX.play(k.sfx)
        if (k.spawn) H.world.pending.push({ src: this, fire: k.spawn })
      }
      k.onTick?.(this)
      if (this.grabbedBy) {
        this.x = this.grabbedBy.x + this.grabbedBy.facing * 32
        this.z = this.grabbedBy.z
        return
      }
      if (this.tag === 'roll') this.advanceRoll()
      const end = H.world.width - 25
      const x = this.x + this.vx
      this.x = clamp(x, 25, end)
      if (this.tag === 'fall' && this.x !== x && !this.wall && Math.abs(this.vx) > 3) {
        this.vx *= -0.58
        this.vy = Math.max(4, this.vy)
        this.wall = true
        VFX.burst('rebound', this.x, this.y + 40, this.z)
        this.hitstop = 4
        VFX.shake(9)
        SFX.play('impact')
      }
      if (this.airborne() || this.tag === 'fall') {
        this.z = clamp(this.z + this.vz, 4, 96)
        this.y += this.vy
        this.vy -= 0.59
        if (this.y <= 0) {
          this.y = this.vy = this.vz = 0
          this.airUsed = this.airStrike = false
          VFX.burst('dust', this.x, 0, this.z)
          if (this.tag === 'fall') {
            VFX.shake(7)
            SFX.play('land')
            if (!this.bounced && this.weight === 4) {
              this.bounced = true
              this.vy = 4.1
              this.vx *= 0.55
              this.hitstop = 3
              return
            }
            this.setAction(this.ko ? 'ko' : 'lying')
            this.fall = 0
          } else if (this.pad.held.G) {
            if (this.pad.x) this.facing = this.pad.x
            this.requestAction('rollGround')
          } else this.setAction('land')
          return
        }
      } else if (this.action.ctrl !== 2 && this.tag !== 'roll') this.vx *= 0.79
      if (this.action !== a || this.enter) return
      if (++this.ft >= k.t) {
        this.ft = 0
        this.enter = true
        if (++this.fi >= a.frames.length) this.setAction(a.next)
      }
    }
  }
  class AI {
    constructor(f, level = 2) {
      this.level = level
      this.f = f
      this.wait = 24 + Math.floor(random() * 13)
      this.guard = 0
    }
    // Decisions use current visible actions and projectile positions only.
    defend(t, x, d, z) {
      const f = this.f,
        master = this.level === 4
      if (this.guard > 0 || f.sp < 24) return false
      const shot = H.world.projs.some(
        (p) =>
          !p.dead &&
          p.team !== f.team &&
          Math.abs(p.z - f.z) < 14 &&
          (f.x - p.x) * p.vx > 0 &&
          Math.abs(p.x - f.x) < Math.abs(p.vx) * 6 + 22,
      )
      const swing =
        Math.abs(z) < 15 && d < 83 && (t.tag === 'attack' || t.tag === 'airAtk') && t.fi === 0 && t.ft >= 1
      const cast =
        t.tag === 'special' &&
        t.fi === 0 &&
        t.ft >= 3 &&
        d < (t.action.range || t.def.reach || 116) + 24 &&
        Math.abs(z) < 28
      if (!(shot || swing || cast) || random() > (master ? 0.96 : 0.16)) return false
      f.facing = x || f.facing
      this.wait = 0
      if (
        cast &&
        (t.actionId === 'ult' || t.action.effect === 'break') &&
        f.sp >= 36 &&
        f.requestAction('rollGround')
      )
        return true
      this.guard = shot ? 8 : cast ? 12 : master ? 3 : 6
      return true
    }
    read() {
      const easy = this.level === 1,
        strong = this.level >= 3,
        master = this.level === 4
      const f = this.f,
        dist = (v) => Math.abs(v.x - f.x) + Math.abs(v.z - f.z) * 3
      const t = (this.target = H.world.fighters
        .filter((v) => v.team !== f.team && !v.ko)
        .sort((a, b) => dist(a) - dist(b))[0])
      if (!t || f.ko || f.hitstop) return {}
      if (this.guard-- > 0 && (f.tag === 'guard' || f.tag === 'guardHit')) return { G: true }
      const d = Math.abs(t.x - f.x),
        z = t.z - f.z,
        x = Math.sign(t.x - f.x)
      const h = { right: x > 0, left: x < 0, up: z < -6, down: z > 6 }
      if (f.grabbing) return { ...h, A: true }
      if (f.tag === 'lying' && f.ft === 9 && d < 98 && random() < (easy ? 0.1 : strong ? 0.9 : 0.55))
        return { G: true, down: f.z < 50, up: f.z >= 50 }
      if (f.action.ctrl === 1) return { A: d < 72 && f.vy < 0 && f.y < 68 }
      if (f.tag === 'hurt' || f.tag === 'dizzy' || f.tag === 'rise') this.wait = 0
      if (f.tag === 'fall') return { J: random() < (strong ? 0.18 : easy ? 0 : 0.035) }
      if (f.action.cancelTo && t.broken) return { A: t.followHits < 2 && f.fi === 2 }
      if (f.action.cancelTo) {
        if (
          f.confirmed &&
          f.fi === 2 &&
          f.ft === 2 &&
          f.mp >= f.actions.skill.mp &&
          random() < (strong ? 0.57 : easy ? 0 : 0.27)
        ) {
          const finisher = f.actions.slam
          f.requestAction(master && finisher && f.mp >= finisher.mp && d < 82 ? 'slam' : 'skill')
          return {}
        }
        return { A: f.fi === 2 && random() < (strong ? 1 : easy ? 0.09 : 0.77) }
      }
      if (f.action.ctrl !== 2 && f.tag !== 'guard') return {}
      if (t.broken && Math.abs(z) < 12) {
        if (strong && t.followHits < 2 && d < 65) return { ...h, A: true }
        return h
      }
      if (strong) {
        const lift = f.actions.lift
        const shot =
          lift?.priority === 3 &&
          f.mp >= lift.mp &&
          !f.airborne() &&
          H.world.projs.find(
            (p) =>
              p.team !== f.team &&
              p.resistance &&
              Math.abs(f.z - p.z) < 13 &&
              p.vx * (f.x - p.x) > 0 &&
              Math.abs(f.x - p.x) > Math.abs(p.vx) * 6 + p.r + 14 &&
              Math.abs(f.x - p.x) < Math.abs(p.vx) * 6 + 76,
          )
        if (shot && random() < (master ? 0.84 : 0.23)) {
          f.facing = -shot.facing
          f.requestAction('lift')
          return {}
        }
        if (master && d < 75 && Math.abs(z) < 14 && t.tag === 'attack' && t.fi === 1 && f.sp > 24) {
          f.facing = x || f.facing
          this.wait = 0
          return { G: true }
        }
        if (this.defend(t, x, d, z)) return f.tag === 'roll' ? {} : { G: true }
        if (t.tag === 'roll' && t.invul > 4) return Math.abs(z) > 10 ? { up: z < 0, down: z > 0 } : {}
        if (
          master &&
          d < 66 &&
          Math.abs(z) < 13 &&
          (t.tag === 'walk' || t.tag === 'run' || t.tag === 'stand') &&
          t.canBeHit()
        ) {
          this.wait = 0
          return { ...h, A: true }
        }
        if (
          Math.abs(z) < 13 &&
          d < 68 &&
          t.canBeHit() &&
          (t.tag === 'hurt' || t.tag === 'sleep' || (t.fi === 2 && t.tag === 'attack') || t.tag === 'roll')
        ) {
          f.facing = x || f.facing
          return { ...h, A: true }
        }
      }
      if (
        master &&
        t.tag === 'guardHit' &&
        d < 78 &&
        f.mp >= f.actions.skill.mp &&
        f.actions.skill.effect === 'thrust'
      ) {
        f.facing = x || f.facing
        f.requestAction('skill')
        return {}
      }
      if (!easy && H.world.time > 90) {
        // Turn and punish a long recovery. Advance off-axis to get around repeated jabs.
        if (
          d < 78 &&
          Math.abs(z) < 14 &&
          t.tag === 'attack' &&
          t.fi === 2 &&
          !t.confirmed &&
          random() < 0.38
        ) {
          f.facing = x || f.facing
          this.wait = 8
          return { A: true }
        }
        if (t.tag === 'lying' || t.tag === 'rise') return d < 72 ? { left: x > 0, right: x < 0 } : h
        if (this.flank > 0) {
          this.flank--
          return { up: this.side < 0, down: this.side > 0 }
        }
        if (d < 114 && d > 61 && t.tag === 'attack' && Math.abs(z) < 8 && random() < 0.08) {
          this.flank = 12
          this.side = f.z < 50 ? 1 : -1
          return {}
        }
        if (!master && d > 105 && d < 180 && Math.abs(z) < 10 && f.sp > 54 && random() < 0.022) {
          f.facing = x
          return { ...h, J: true }
        }
      }
      if (this.wait-- > 0) {
        if (!easy && d < 76 && t.tag === 'attack' && t.fi === 0 && random() < 0.1) {
          this.guard = 9
          return { G: true }
        }
        return d > 58 || Math.abs(z) > 10 ? h : {}
      }
      f.facing = x || f.facing
      if (t.tag === 'dizzy' && d < 65) return h
      if (!easy && !master && H.world.time > 85 && d < 86 && t.tag === 'attack' && random() < 0.27) {
        this.guard = 10
        return { G: true }
      }
      if (!master && !easy && H.world.time > 70 && d < 88 && random() < 0.09) {
        f.requestAction('rollGround')
        this.wait = 17
        return {}
      }
      const opts = Object.entries(f.actions).filter(
        ([key, a]) =>
          a.tag === 'special' &&
          a.mp <= f.mp &&
          (key === 'ult'
            ? d < (a.range || 210)
            : key === 'lift'
              ? d < 66
              : key === 'slam'
                ? d < 112
                : d < (a.range || f.def.reach)),
      )
      if (
        H.world.time > 80 &&
        opts.length &&
        Math.abs(z) < 15 &&
        random() < (easy ? 0.09 : master ? 0.87 : strong ? 0.39 : 0.26)
      ) {
        const favorite =
          strong &&
          opts.find(([k, a]) =>
            t.tag === 'guard' ? a.effect === 'break' : k === 'ult' && (d > 74 || t.hp < 165),
          )
        const [key] = favorite || opts[Math.floor(random() * opts.length)]
        f.requestAction(key)
        this.wait = strong ? (master ? 3 : 26) : (easy ? 51 : 35) + Math.floor(random() * 18)
        return {}
      }
      if (d < 59 && Math.abs(z) < 12) {
        this.wait = strong ? 4 : (easy ? 26 : 12) + Math.floor(random() * 14)
        return { ...h, A: true }
      }
      return h
    }
  }
  class World {
    constructor({ stage }) {
      this.width = stage.width
      this.fighters = []
      this.projs = []
      this.time = 0
      H.world = this
    }
    add(f) {
      this.fighters.push(f)
    }
    reflect(p) {
      let winner,
        best = Infinity
      for (const f of this.fighters) {
        if (f.team === p.team || f.ko || f.broken || f.facing * p.vx >= 0 || Math.abs(f.z - p.z) > 13)
          continue
        const frame = f.action.frames[f.fi]
        const area = frame.reflect || frame.hit
        if (!area || (area.power ?? (area.brk ? 2 : 1)) < p.resistance) continue
        const dx = (p.x - f.x) * f.facing
        if (
          dx < 0 ||
          dx >= best ||
          !overlap(p.box(), {
            x: f.x + (f.facing > 0 ? area.x : -area.x - area.w),
            y: f.y + area.y,
            w: area.w,
            h: area.h,
          })
        )
          continue
        winner = f
        best = dx
      }
      if (!winner) return false
      VFX.burst('reflect', p.x, p.y, p.z, { victim: winner })
      SFX.play('reflect')
      VFX.shake(5)
      winner.hitstop = Math.max(winner.hitstop, 3)
      // Keep enough flight time to reach the former owner, even at maximum cast range.
      p.life = Math.max(p.life, Math.ceil(Math.abs(p.x - p.src.x) / Math.abs(p.vx)) + 2)
      p.src = winner
      p.team = winner.team
      p.vx = -p.vx
      p.facing = -p.facing
      p.x += 2 * p.vx
      p.z += 2 * p.vz
      p.touched.clear()
      p.hits = 1
      p.resistance = 1
      p.turn = 0
      p.returning = false
      p.reflected = true
      return true
    }
    update() {
      const pulse = Math.floor(((this.time + 1) * 50) / 99) !== Math.floor((this.time * 50) / 99)
      this.time++
      for (const f of this.fighters) f.pad.step(f.ai ? f.ai.read() : Keyboard.heldFor(f.slot), f.facing)
      this.pending = []
      for (const f of this.fighters) f.update(pulse)
      // Commit releases after both fighters have moved, so slot order cannot shorten hitstop.
      for (const { src, fire } of this.pending) fire(src)
      for (let i = 0; i < this.fighters.length; i++)
        for (const b of this.fighters.slice(i + 1)) {
          const a = this.fighters[i]
          if (Math.abs(a.z - b.z) > 15 || a.ko || b.ko || a.grabbedBy || b.grabbedBy) continue
          const hit = (f) => {
            const h = f.action.frames[f.fi].hit
            return h && { ...h, x: f.x + (f.facing > 0 ? h.x : -h.x - h.w), y: f.y + h.y }
          }
          const u = hit(a),
            v = hit(b)
          if (u && v && !a.hitList[b.slot] && !b.hitList[a.slot] && overlap(u, v)) {
            if (u.brk <= v.brk) a.hitList[b.slot] = true
            if (v.brk <= u.brk) b.hitList[a.slot] = true
            if (u.brk === v.brk) {
              a.hitstop = b.hitstop = 5
              a.vx = -3 * a.facing
              b.vx = -3 * b.facing
              VFX.burst('clash', (a.x + b.x) / 2, 58, a.z)
              VFX.shake(5)
              SFX.play('block')
            }
          }
          const connect = (f, t, h) => {
            if (h && !f.hitList[t.slot] && overlap(h, t.bdy()) && t.takeHit(h, f, this)) {
              f.hitList[t.slot] = true
              f.confirmed = t.actionId !== 'breakGuard'
            }
          }
          connect(a, b, u)
          if (hit(b)) connect(b, a, v)
          const delta = b.x - a.x
          if (Math.abs(delta) < 44 && a.canBeHit() && b.canBeHit() && !a.airborne() && !b.airborne()) {
            const shift = (44 - Math.abs(delta)) * (Math.sign(delta) || 1) * 0.5
            a.x = clamp(a.x - shift, 25, this.width - 25)
            b.x = clamp(b.x + shift, 25, this.width - 25)
          }
        }
      for (const p of this.projs) {
        if (p.dead) continue
        if (p.homing) {
          const t = this.fighters.find((f) => f.team !== p.team && f.canBeHit() && (f.x - p.x) * p.facing > 0)
          if (t) p.vz = clamp(p.vz + Math.sign(t.z - p.z) * p.homing, -1.8, 1.8)
        }
        if (p.turn && !--p.turn) {
          p.vx = -p.vx
          p.facing *= -1
          p.touched.clear()
          p.homing = 0.19
          p.returning = true
        }
        if (p.returning) p.vz = clamp((p.src.z - p.z) * 0.15, -1.7, 1.7)
        p.x += p.vx
        p.z += p.vz
        if (--p.life <= 0 || p.x < 0 || p.x > this.width) {
          p.dead = true
          continue
        }
        if (p.resistance && this.reflect(p)) continue
        const enemy = this.projs.find(
          (q) =>
            !q.dead &&
            p.clash &&
            q.clash &&
            q.team !== p.team &&
            Math.abs(q.z - p.z) < 12 &&
            overlap(q.box(), p.box()),
        )
        if (enemy) {
          enemy.dead = p.dead = true
          VFX.burst('clash', p.x, p.y, p.z)
          SFX.play('block')
          continue
        }
        for (const t of this.fighters) {
          if (t.team === p.team || p.touched.has(t) || Math.abs(t.z - p.z) > 13 || !overlap(p.box(), t.bdy()))
            continue
          if (t.takeHit({ ...p.hit, incoming: p.facing, ranged: true }, p.src, this)) {
            p.touched.add(t)
            if (!--p.hits) {
              p.dead = true
              break
            }
          }
        }
      }
      this.projs = this.projs.filter((p) => !p.dead)
    }
  }
  return Object.assign(H, { World, Fighter, AI })
}
