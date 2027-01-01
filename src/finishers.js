import { tipStart, diveCore } from './reach.js'
// All windows use simulation ticks. Each hit must connect with the same opponent.
const routes = {
  0: {
    opener: 'pull',
    hits: 1,
    end: 'tide',
    key: 'ult',
    title: '怒潮',
    factor: 2,
  },
  11: {
    opener: 'seek',
    hits: 2,
    end: 'dash',
    key: 'slam',
    title: '追星',
    factor: 2.5,
  },
  13: { opener: 'break', hits: 1, end: 'express', key: 'ult', title: '下班', factor: 4 },
}
export const tips = {
  0: '回潮卷中后 2 秒内接海啸，同一目标受 2 倍伤害',
  1: '最多两个分身，各有本体 15% 生命。本体星火引爆所有分身所在位置',
  2: '追问收招时点攻，连追三次射出贯穿重炮，每次 35 MP',
  3: '先用泡泡催眠，睡着时接极夜冬眠引爆噩梦',
  4: '挑月斧反弹窗前 5 帧触发绝反，三倍伤害贯穿六人',
  5: '狐火去程穿过敌人，再用回程命中同一人引爆狐印',
  6: '霜白吐息冻住对手，近身接升坠，空中砸落打双倍',
  7: '六角共振开盾，轮侧突进消耗余盾打出双倍盾值的额外伤害',
  8: '泛音在前方留下三拍月阵，拉远后满月终章伤害翻倍',
  9: '灵感爆发前四拳打中三拳，末拳重击并返还 55 MP',
  10: '快讯留下三次震波破防，扩音聚拢越多人末段越强',
  11: '双星两发命中后 2 秒内接星尾，闪到背后打 2.5 倍',
  12: '翻天贴身命中伤害翻倍，跳起贴身砸地打四倍',
  13: '盖章有二次余震，命中后 2 秒内接准点下班，末段四倍伤害',
  14: '空中按急降，俯冲落地震飞一圈敌人，伤害四倍',
  15: '午茶时刻给全队回血加盾，半血以下治疗翻倍',
  16: '全城直送沿直线冲出两段，冲得越远撞得越重',
  17: '焦脆突刺用棍尖命中打四倍伤害，贴身只能破防',
  18: '闪光后撤定住近敌，接天幕显影，首拍三倍',
  19: '绒球橙盾反破近身轻击，三成血以下雪崩打三倍',
}
const windowTicks = 120
const current = (f, v, tick) => {
  const mark = f.marks?.get(v.slot)
  if (mark?.target === v && mark.until >= tick && !v.ko) return mark
}
export function recordContact(f, v, hit, tick) {
  // Only unblocked HP damage reaches this point.
  v.marks?.clear()
  v.armed?.clear()
  if (hit.punches) {
    const hits = hit.punches
    if (!hit.last) hits.set(v, (hits.get(v) || 0) + 1)
    else if (hits.get(v) >= 3 && !hits.refunded) {
      f.mp = Math.min(f.maxmp, f.mp + 55)
      hits.refunded = true
    }
  }
  const route = routes[f.def.id]
  if (!route || hit.art !== route.opener || hit.reflected || v.ko) return
  const count = (current(f, v, tick)?.count || 0) + 1
  f.marks ??= new Map()
  f.marks.set(v.slot, { target: v, until: tick + windowTicks, count })
}
export function ready(f, tick, target) {
  if (f.ko) return 0
  if (!target) {
    if (f.action.effect === 'query' && f.fi === 4 && f.ft < 12 && f.mem.extra < 3 && f.mp >= 35)
      return {
        key: 'attack',
        remaining: (12 - f.ft) / 12,
        live: f.ft >= 4,
        label: f.mem.extra === 2 ? '终问' : '续射',
      }
    if (f.def.id === 7 && f.status.shield > 0 && f.shieldLife)
      return { key: 'skill', remaining: f.shieldLife / 300, label: '盾撞' }
    if (f.def.id === 3 || f.def.id === 18) {
      const frozen = f.world.fighters.find(
        (v) =>
          !v.ko &&
          v.team !== f.team &&
          v.status.freeze > 13 &&
          Math.abs(v.x - f.x) <= (f.actions.ult.range ?? 310),
      )
      if (frozen) return { key: 'ult', remaining: Math.min(1, (frozen.status.freeze - 13) / 61) }
    }
  }
  if (!f.marks?.size) return 0
  let left = 0
  const route = routes[f.def.id]
  for (const mark of f.marks.values()) {
    if (mark.target.ko || (target && mark.target !== target)) continue
    if (mark.count >= route.hits) left = Math.max(left, mark.until - tick)
  }
  return left ? { key: route.key, remaining: left / windowTicks } : 0
}
// Commit at input, so the last visible tick still works even with a long windup.
export function commit(f, key) {
  const route = routes[f.def.id]
  if (!f.marks?.size || key !== route?.key) return
  for (const mark of f.marks.values()) {
    if (mark.until >= f.world.time && mark.count >= route.hits && !mark.target.ko) {
      f.armed ??= new Set()
      f.armed.add(mark.target)
    }
  }
  f.marks.clear()
}
export function bonus(f, v, hit) {
  if (hit.perfect) return { title: '绝反', factor: 3 }
  if (hit.reflected || !hit.art) return
  if (hit.burst) return { title: hit.burst, factor: 1 }
  if (hit.punches && hit.last && hit.punches.get(v) >= 3) return { title: '爆拳', factor: 4.5 }
  if (hit.tip && Math.abs(f.x - v.x) >= tipStart) return { title: '锋尖', factor: 4 }
  if (hit.moonlight && Math.abs(f.x - v.x) >= 200) return { title: '远月', factor: 2 }
  if (hit.art === 'meteor') {
    const dx = Math.abs(f.x - v.x),
      dz = Math.abs(f.z - v.z)
    const [rx, rz] = diveCore(f.def.id)
    if (dx <= rx && dz <= rz) {
      if (f.def.id === 12) return { title: '炸场', factor: hit.dive ? 4 : 2 }
      if (hit.dive) return { title: '震心', factor: 2 }
    }
  }
  if (hit.shutter && v.status.freeze) return { title: '显影', factor: 3 }
  const route = routes[f.def.id]
  if (route && hit.art === route.end && hit.last !== false && f.armed?.delete(v)) return route
}
