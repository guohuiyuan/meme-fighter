import { keyLabel } from './keymap.js'
import { plan, bounds, inStrike, focusPoint } from './reach.js'
import { placeField } from './fields.js'
import { properties } from './priorities.js'
import { heroStats } from './models.js'
import { extra } from './catalog.js'
// The same records drive action registration, AI, input, touch buttons and help.
const bindings = {
  skill: ['G F A', '防 前 攻'],
  ult: ['G J', '防 跳'],
  lift: ['G U A', '防 上 攻'],
  slam: ['G D A', '防 下 攻'],
}
// Recovery in 60 Hz frames, after the last active pose. No cooldown clock.
const recoveryFrames = {
  crossfire: 38,
  riposte: 26,
  skyfall: 32,
  snapshot: 25,
  exposure: 38,
  fault: 32,
  brand: 30,
  crescent: 28,
  blaze: 24,
  cyclone: 37,
  snowball: 32,
  pull: 26,
  pages: 20,
  copy: 32,
  query: 24,
  sleep: 32,
  spin: 24,
  return: 30,
  pierce: 36,
  seek: 30,
  spread: 24,
  cushion: 20,
  dash: 22,
  thrust: 26,
  rise: 32,
  spring: 32,
  break: 32,
  quake: 34,
  sweep: 26,
  pulse: 26,
  evade: 22,
  fan: 24,
  tide: 40,
  fire: 38,
  stars: 36,
  dream: 38,
  moon: 40,
  vortex: 36,
  meteor: 42,
  barrier: 34,
  chorus: 36,
  express: 38,
  flurry: 34,
}
function art(key, name, label, mp, effect) {
  const [sequence, command] = bindings[key]
  return {
    ...properties(name),
    key,
    name,
    label,
    mp: mp * 4,
    effect,
    recovery: name === '打卡盖章' ? 20 : recoveryFrames[effect],
    keys: sequence.split(' '),
    command,
    p1: keyLabel(undefined, 0, key),
    p2: keyLabel(undefined, 1, key),
  }
}
export const arts = [
  [
    art('skill', '回潮冲浪', '回潮', 20, 'pull'),
    art('ult', '算力海啸', '海啸', 80, 'tide'),
    art('lift', '鲸跃升流', '鲸跃', 25, 'rise'),
  ],
  [
    art('skill', '批注护页', '护页', 20, 'pages'),
    art('ult', '万卷星火', '星火', 100, 'fire'),
    art('lift', '平行草稿', '分身', 75, 'copy'),
    art('slam', '删改重印', '重印', 30, 'quake'),
  ],
  [
    art('skill', '追问弹幕', '追问', 20, 'query'),
    art('ult', '千问连星', '连星', 100, 'stars'),
    art('lift', '反问升空', '反问', 25, 'rise'),
    art('slam', '折扇散射', '散射', 35, 'fan'),
  ],
  [art('skill', '冬眠泡泡', '泡泡', 20, 'sleep'), art('ult', '极夜冬眠', '极夜', 65, 'dream')],
  [
    art('skill', 'X 斧回旋', '回旋', 20, 'spin'),
    art('ult', '蚀月交叉', '蚀月', 100, 'moon'),
    art('lift', '挑月斧', '挑月', 25, 'rise'),
    { ...art('slam', '赤脊裂地', '裂地', 35, 'fault'), damage: 68, range: 286, impulses: 4 },
  ],
  ...extra.map((d) =>
    d.moves.map(([key, name, label, mp, effect, damage, range, impulses = 1]) => ({
      ...art(key, name, label, mp / 4, effect),
      damage,
      range,
      impulses,
    })),
  ),
]
export const mana = arts.map(() => heroStats.mp)
export const copyLimit = 2
export function register(H, id, r, health, emit, isCopy = false) {
  const runSpeed = r.speed / 37
  const def = {
    id,
    name: r.name,
    reach: arts[id][0].range ?? [225, 100, 305, 255, 128][id],
    style: id === 4 ? 'heavy' : 'punch',
    hp: health,
    force: r.power,
    mp: mana[id],
    sp: 300,

    walkSpeed: r.speed / 88,
    runSpeed,
    zSpeed: 1.45,
    jumpPower: 10.4,
    actions: {},
    specialList: [],
  }
  let active, zone
  const hit = (dmg, vx = 5, vy = 0, extra = {}) => ({
    dmg,
    art: active.effect,
    priority: active.priority,
    pressure: active.pressure,
    vx,
    vy,
    fall: vy ? 200 : 44,
    knockdown: vy > 0,
    ...extra,
  })
  const area = (f, packet, effect, shape = zone) => {
    const box = bounds(shape)
    H.world.mark(f, active, shape)
    for (const v of H.world.fighters) {
      if (
        v.team === f.team ||
        v.ko ||
        packet.stamped?.has(v) ||
        !inStrike(box, f, v)
      )
        continue
      const h = typeof packet === 'function' ? packet(v) : packet
      if (v.takeHit(h, f, H.world)) {
        packet.stamped?.add(v)
        if (effect) emit(v, effect, f.slot)
      }
    }
  }
  const shot = (f, packet, extra = {}) =>
    H.shoot(f, {
      ...zone.flight,
      hit: packet,
      clash: true,
      ...extra,
      resistance: extra.resistance ?? active.resistance,
    })
  // Share impact primitives; direction, range, release cadence and follow-through belong to each art.
  function release(f, entry, n) {
    active = entry
    zone = plan(f, entry, n)
    if (zone.flight || zone.summon) H.world.mark(f, entry, zone)
    const { effect: e, damage: d, range, impulses } = entry
    if (!d) return fire(f, e, n)
    const end = n === impulses - 1
    const force = (packet, shape = 'ring') => {
      emit(f, shape, f.slot, '', { radius: zone.range * 1.62 })
      area(f, packet)
    }
    switch (e) {
      case 'riposte':
        if (!end) area(f, hit(d, 1, 0, { fall: 30 }))
        else if (zone.charged) area(f, hit(d * 5, 14, 10, { brk: 4, pressure: 210, burst: '镜返' }))
        else area(f, hit(d * 2, 7, 7))
        break
      case 'crossfire':
        if (!end) {
          f.mem.crossing = zone
          f.vx = f.vz = 0
          area(f, hit(d, 1, 0, { ranged: true, fall: 42 }))
        } else {
          if (f.ko || f.action.effect !== e) break
          f.x = zone.x
          f.z = zone.z
          f.facing = zone.dir
          area(f, hit(165, 13, 10, { brk: 4, pressure: 185, ranged: true }))
        }
        break
      case 'skyfall':
        if (!end) area(f, hit(d, 2, 10, { brk: 2 }))
        else {
          f.vy = -14
          area(f, (v) =>
            v.airborne()
              ? hit(d * 2, 8, -15, { brk: 4, burst: '坠击', knockdown: true })
              : hit(d, 6, 5, { brk: 2 }),
          )
        }
        break
      case 'snapshot':
        shot(f, end ? hit(d * 2, 8, 6, { pressure: 100 }) : hit(d, 1), { hits: end ? 3 : 1 })
        break
      case 'exposure':
        area(
          f,
          end
            ? hit(d * 3, 10, 11, { ranged: true, pressure: 160, brk: 4 })
            : hit(d, 1, 0, { shutter: !n, ranged: true, fall: 28 }),
        )
        break
      case 'fault': {
        if (!n) {
          f.mem.faultX = f.x
          f.mem.cracked = new Set()
        }
        area(f, hit(d, 7, 7, { stamped: f.mem.cracked, brk: 4, ranged: true, incoming: f.facing }))
        if (end) delete f.mem.cracked
        break
      }
      case 'brand':
        placeField(f, 'brand', zone)
        area(f, hit(d, 1, 0, { ranged: true }))
        break
      case 'crescent':
        area(f, hit(d, 5, 4))
        shot(f, hit(34, 6, 4, { pressure: 67 }), {
          art: 'crescent',
          hx: zone.range,
          hy: 52,
          vx: 9.5,
          r: 23,
          hits: 3,
          life: 28,
        })
        break
      case 'blaze':
        if (!n) f.mem.scorched = new Set()
        area(f, hit(d, 9, 4, { stamped: f.mem.scorched }))
        if (end) delete f.mem.scorched
        break
      case 'cyclone':
        area(f, end ? hit(d * 2, 9, 13) : hit(d, -2, 0, { pull: true, fall: 26, selfStun: 1 }))
        break
      case 'snowball':
        shot(f, hit(d, 8, 6), { hits: 4 })
        break
      case 'return':
        shot(f, hit(d, 1), {
          fox: id === 5,
          hits: 4,
        })
        break
      case 'pierce':
        shot(f, hit(d, 0, 0, { sleep: 66, ice: true }), { hits: 6 })
        break
      case 'spread':
        if (id === 8) placeField(f, 'moon')
        for (const vz of [-zone.flight.fan, 0, zone.flight.fan]) shot(f, hit(d, 3), { vz })
        break
      case 'seek':
        shot(f, hit(d, 2))
        break
      case 'barrier':
      case 'cushion':
        if (id === 15) {
          for (const ally of H.world.fighters) {
            if (ally.ko || ally.team !== f.team) continue
            const heal = Math.min(
              ally.maxhp - ally.hp,
              Math.round(ally.maxhp * (ally === f ? 0.013 : 0.1) * (ally.hp <= ally.maxhp / 2 ? 2 : 1)),
            )
            ally.hp += heal
            ally.status.shield = Math.max(
              ally.status.shield,
              ally === f ? 67 : ally.def.unit == null ? 105 : 35,
            )
            ally.shieldLife = Math.max(ally.shieldLife || 0, 240)
            emit(ally, 'tea', f.slot, heal ? '+' + heal : '护盾')
          }
        } else {
          f.status.shield = id === 7 ? 98 : 32
          f.shieldLife = id === 7 ? 300 : 91
          if (id === 19) f.counter = 91
        }
        force(hit(d, 7, 5))
        break
      case 'vortex':
        if (id === 10) {
          const crowd = H.world.fighters.filter((v) => v.team !== f.team && !v.ko && v.canBeHit()).length
          emit(f, 'echo')
          area(
            f,
            end
              ? hit(d * (2 + Math.min(4, crowd)), 14, 10, { burst: '共鸣', ranged: true })
              : hit(d, -3, 0, { pull: true, suction: true, ranged: true }),
          )
        } else force(end ? hit(d, 9, 9) : hit(d, -3, 0, { pull: true }))
        break
      case 'meteor':
        if (id === 19) {
          const power = zone.power
          emit(f, 'snow')
          force(
            hit(Math.round(d * power), 8 * power, 12, { brk: 3, burst: power === 3 ? '雪崩' : null }),
            'quake',
          )
          break
        }
        force(
          hit(d, id === 12 ? 16 : 9, id === 12 ? 13 : 10, {
            brk: 3,
            dive: f.fromLanding && (id === 6 || id === 12),
          }),
          'quake',
        )
        if (id === 6) {
          for (const facing of [-1, 1])
            shot(f, hit(72, 8, 6, { art: 'frost', pressure: 112 }), {
              facing,
              hx: 0,
              hy: 26,
              r: 19,
              vx: 11,
              life: 52,
              hits: 6,
              art: 'frost',
            })
        }
        break
      case 'chorus':
        if (id === 8) {
          area(f, hit(d, end ? 9 : 1, end ? 9 : 0, { moonlight: true, ranged: true }), 'luna')
        } else area(f, hit(d, end ? 7 : 1, end ? 8 : 0), 'star')
        break
      case 'spring':
        force(hit(d, 3, 11, { brk: 2 }), 'wave')
        break
      case 'evade':
        if (id === 18) {
          emit(f, 'flash')
          area(f, hit(d, 0, 0, { sleep: 82, flash: true }))
        } else force(hit(d, 7, 5))
        f.vx = -6 * f.facing
        break
      case 'break':
        if (id === 14 && f.fromLanding) {
          emit(f, 'shock')
          force(hit(d * 4, 10, 15, { brk: 4, burst: '雷降' }), 'quake')
        } else if (id === 13) {
          // The seal echoes after a roll, but cannot hit or break a guard twice.
          if (!n) f.mem.stamped = new Set()
          force(hit(d, 1, 0, { brk: 4, stun: 8, stamped: f.mem.stamped }), 'quake')
          if (end) delete f.mem.stamped
        } else force(hit(d, 7, 5, { brk: 4 }), 'quake')
        break
      case 'sweep':
      case 'pulse':
        if (id === 10) placeField(f, 'echo')
        force(hit(d, 6, 5), e === 'sweep' ? 'sweep' : 'ring')
        break
      case 'thrust':
      case 'dash':
      case 'express':
      case 'flurry':
        if (id === 7 && e === 'dash' && f.status.shield > 0) {
          const shield = f.status.shield
          f.status.shield = f.shieldLife = 0
          emit(f, 'rush', f.slot, '', { radius: zone.dash * 1.62 })
          f.x = zone.x
          force(hit(d + shield * 2, 16, 8, { brk: 4, burst: '盾撞' }), 'cut')
          break
        }
        if (id === 16 && e === 'express') {
          const dist = zone.travel
          emit(f, 'rush', f.slot, '', { radius: dist * 1.62 })
          force(
            hit(Math.round(d + dist * 0.46), end ? 16 : 5, end ? 8 : 0, {
              burst: dist > 160 ? '速递' : null,
            }),
            'cut',
          )
          f.x += f.facing * dist
          f.vx = 0
          break
        }
        // Keep both hits of the badge rush on the path swept since the first impact.
        if (id === 13 && e === 'express') {
          if (!end) f.mem.rushStart = f.x
          emit(f, 'rush', f.slot, '', { radius: range * 1.55 })
          area(
            f,
            hit(end ? d : 34, end ? 13 : 1, end ? 9 : 0, {
              last: end,
              incoming: f.facing,
            }),
          )
          break
        }
        if (zone.blink) {
          emit(f, 'blink')
          f.x = zone.x
          f.z = zone.z
          f.facing = zone.dir
          f.vx = f.vz = 0
          emit(f, 'blink')
        }
        force(
          hit(d, end ? 8 : 1, end ? 6 : 0, {
            brk: e === 'thrust' ? 4 : 1,
            tip: e === 'thrust',
            last: end,
            punches: e === 'flurry' && id === 9 ? f.mem.punches : null,
          }),
          'cut',
        )
        break
    }
  }
  function fire(f, e, n) {
    switch (e) {
      case 'pull':
        emit(f, 'wave')
        area(f, hit(96, -6, 0, { pull: true }))
        break
      case 'tide':
        emit(f, 'tide')
        area(f, hit(210, 11, 10))
        break
      case 'copy':
        if (!f.ko && f.actionId === 'lift') H.world.summon(f)
        break
      case 'pages':
      case 'fire':
        f.status.shield = e === 'pages' ? 40 : 80
        f.shieldLife = e === 'pages' ? 99 : 165
        emit(f, 'pages')
        area(f, e === 'pages' ? hit(42, 7, 4) : hit(120, 9, 7), 'pages')
        if (e === 'fire')
          for (const copy of f.copies || []) {
            if (copy.ko) continue
            emit(copy, 'pages', f.slot)
            area(
              copy,
              hit(110, 11, 8, { ranged: true, burst: '合著' }),
              'star',
              plan(copy, active, 0, copy.x, copy.z, true),
            )
          }
        break
      case 'query':
        if (f.mem.extra === 3) shot(f, hit(172, 13, 8, { query: true, burst: '终问' }), { hits: 8 })
        else shot(f, hit(14, 2, 0, { query: true }))
        break
      case 'fan':
        for (const vz of [-zone.flight.fan, 0, zone.flight.fan]) shot(f, hit(21, 4), { vz, hits: 2 })
        break
      case 'stars':
        area(f, hit(39, 3, n === 2 ? 9 : 0), 'star')
        break
      case 'sleep':
        shot(f, hit(96, 1, 0, { sleep: 90 }), {
          maxSpeed: 6.1,
        })
        break
      case 'dream':
        area(
          f,
          (v) => (v.status.freeze ? hit(420, 12, 11, { burst: '梦碎' }) : hit(195, 1, 0, { sleep: 85 })),
          'star',
        )
        break
      case 'spin':
        emit(f, 'spin')
        // The outer edge of the backswing catches targets pushed by the opener.
        area(f, n ? hit(38, 7, 6) : hit(31, 1))
        break
      case 'moon':
        emit(f, n ? 'eclipse' : 'moon')
        area(f, n ? hit(110, 11, 9) : hit(45, -12, 0, { pull: true }))
        break
      case 'rise':
        emit(f, 'wave')
        area(f, id === 2 ? hit(31, 6, 8, { brk: 1 }) : id === 4 ? hit(58, 3, 11, { brk: 2 }) : hit(70, 3, 12))
        break
      case 'quake':
        emit(f, 'quake')
        area(f, hit(id === 4 ? 68 : 42, 6, 5, { brk: id === 1 ? 4 : 2 }))
        break
    }
  }
  for (const entry of arts[id]) {
    const { key, keys, name, mp, effect: e } = entry
    if (isCopy && e === 'copy') continue
    const rising = e === 'rise' || e === 'spring' || e === 'skyfall'
    const ult = key === 'ult',
      start =
        e === 'copy'
          ? 15
          : ult
            ? 13
            : ['quake', 'break', 'fault', 'brand'].includes(e)
              ? 12
              : e === 'spin'
                ? 9
                : e === 'dash'
                  ? 5
                  : 6
    const count =
      entry.impulses ?? (['query', 'stars'].includes(e) ? 3 : ['spin', 'moon'].includes(e) ? 2 : 1)
    const frames = [
      {
        p: e === 'quake' ? 'upperWind' : 'crouch',
        t: start,
        sfx: ult ? 'ultimate' : 'skill',
        vx: e === 'blaze' ? 9 : e === 'pull' ? 14 : e === 'dash' ? 11 : e === 'thrust' ? 5 : 0,
      },
    ]
    for (let n = 0; n < count; n++)
      frames.push({
        p: e === 'rise' ? 'punch3' : e === 'quake' ? 'land' : 'cast',
        t:
          (e === 'riposte' || e === 'crossfire') && !n
            ? 9
            : e === 'skyfall'
              ? n
                ? 6
                : 10
              : e === 'exposure'
                ? 10
                : e === 'moon' || (id === 13 && n === 0 && count === 2)
                  ? 14
                  : e === 'spin' || e === 'vortex'
                    ? 10
                    : e === 'flurry' || e === 'blaze' || e === 'fault'
                      ? 4
                      : 6,
        vy:
          e === 'skyfall' && !n
            ? 10
            : e === 'cyclone' && n === count - 1
              ? 10
              : (e === 'rise' && id === 0) || e === 'spring'
                ? 10
                : undefined,
        vx:
          e === 'skyfall'
            ? n
              ? 1
              : 6
            : e === 'blaze'
              ? 16
              : e === 'cyclone'
                ? 5
                : e === 'fault'
                  ? 0
                  : e === 'express'
                    ? id === 16
                      ? 0
                      : n
                        ? 14
                        : 8
                    : e === 'flurry'
                      ? 4
                      : e === 'rise' && id === 2
                        ? -5
                        : undefined,
        // A rising strike sweeps from below the hands through the head, including the take-off frame.
        reflect:
          entry.reflect && !((e === 'skyfall' || e === 'riposte') && n)
            ? {
                x: -6,
                y: rising ? -16 : 6,
                w: rising ? 85 : 93,
                h: rising ? 147 : 105,
                power: entry.reflect,
              }
            : null,
        spawn: (f) => release(f, entry, n),
      })
    const recovery = { p: 'guard', t: entry.recovery }
    frames.push(recovery)
    if (e === 'query') {
      // A fresh attack in this window adds one projectile, never a new full cast.
      recovery.onTick = (f) => {
        if (f.ft < 4 || f.ft >= 12) return
        if (f.pad.pressed.A && !f.pad.held.G && f.mp >= 35 && f.mem.extra < 3) {
          f.mp -= 35
          f.mem.extra++
          f.pad.consume()
          f.setAction(key, { frame: 3 })
        }
      }
    }
    def.actions[key] = {
      tag: 'special',
      priority: entry.priority,
      mp,
      available:
        e === 'copy' ? (f) => !f.copies || f.copies.filter((c) => !c.ko).length < copyLimit : undefined,
      needGround: ['quake', 'break', 'meteor', 'fault', 'brand', 'snowball'].includes(e),
      frames,
      next: (e === 'rise' && id === 0) || e === 'spring' ? 'jumpFall' : 'stand',
      callout: name,
      effect: e,
      range: entry.range,
      aiRange:
        e === 'crescent'
          ? 340
          : e === 'fault' || e === 'snowball'
            ? entry.range
            : ult && (id === 8 || id === 10)
              ? Infinity
              : ult && id === 16
                ? 540
                : undefined,
      onStart(f) {
        if (e === 'riposte') f.mem.clawHP = f.hp
        if (e === 'exposure') f.mem.focus = focusPoint(f, entry.range)
        if (e === 'flurry' && id === 9) f.mem.punches = new Map()
        if (f.fi === 0) f.mem.extra = 0
        if (f.fi === 0) f.superArmor = entry.armor
        if (f.fi === 0) emit(f, ult ? 'banner' : 'call', f.slot, isCopy ? '分身 · ' + name : name)
      },
    }
    def.specialList.push({ id: key, keys })
    if (key === 'skill')
      def.specialList.push({
        id: key,
        keys: ['G', 'B', 'A'],
        cond: (f) => f.human,
      })
  }
  H.defineChar(def)
  return def
}
