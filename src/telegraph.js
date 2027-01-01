// The same terms are used on the move sheet and the ultimate banner.
const styles = {
  fault: '向前逐段破土',
  brand: '持续灼烧',
  crescent: '横扫接飞刃',
  blaze: '带火突进',
  cyclone: '聚拢挑空',
  snowball: '越滚越大',
  pull: '周身牵引',
  tide: '双向巨浪',
  rise: '近身挑空',
  pages: '近身推开',
  fire: '周身引爆',
  copy: '分身落点',
  quake: '周身震地',
  query: '前方连射',
  stars: '广域三段',
  fan: '三线扇射',
  sleep: '追踪',
  dream: '广域催眠',
  spin: '两侧回旋',
  moon: '周身聚拢',
  pierce: '贯穿冰封',
  crossfire: '镜像夹击',
  riposte: '反弹强袭',
  skyfall: '挑空砸落',
  snapshot: '三连追踪',
  exposure: '定点光雨',
  return: '折返',
  vortex: '范围吸附',
  break: '周身破防',
  meteor: '范围砸地',
  spring: '近身挑空',
  sweep: '两侧横扫',
  dash: '前方突进',
  barrier: '周身护盾',
  evade: '近身撤步',
  seek: '追踪',
  chorus: '范围连击',
  spread: '三线扇射',
  flurry: '前方连击',
  pulse: '周身震波',
  express: '直线突进',
  thrust: '棍尖高伤',
  cushion: '近身反制',
}
const custom = {
  1: { fire: '本体与分身' },
  6: { meteor: '双向冰浪' },
  7: { dash: '前方盾撞' },
  8: { chorus: '全场远月', spread: '前方月阵' },
  10: { vortex: '全场聚拢', pulse: '原地回声' },
  11: { dash: '突进背袭' },
  12: { meteor: '中心高伤' },
  13: { break: '周身余震' },
  14: { break: '落地震圈' },
  15: { barrier: '全队治疗' },
  18: { evade: '周身定格' },
  19: { meteor: '残血扩大' },
}
export const reachLabel = (id, effect) => custom[id]?.[effect] || styles[effect]

const demoHints = {
  fault: '四段地刺依次破土，每个对手只吃一次重击',
  brand: '在前方留下三次焰爆，持续压制格挡',
  crescent: '先扫身边，再向前甩出可反弹的月刃',
  blaze: '迎面冲穿敌群，一次冲拳能击飞多个对手',
  cyclone: '卷入近敌，最后一段将对手挑上空中',
  snowball: '雪球越滚越重，远处命中更容易破防',
  pull: '潮水从两侧回卷，命中后接海啸',
  tide: '回潮命中后 2 秒内接海啸，伤害翻倍',
  rise: '近身上挑，能打到身后的对手',
  pages: '书页向两侧推开敌人，同时获得护盾',
  fire: '本体和分身各自引爆一片火海',
  copy: '召唤一个能独立施法的分身，最多两个',
  quake: '落地震开两侧的敌人',
  query: '收招时点攻追问，第三次射出贯穿重炮',
  stars: '星雨连续落下三次，最后一击挑空',
  fan: '三发沿不同方向飞出，距离越远间隔越大',
  sleep: '泡泡会追踪目标，命中后使对方沉睡',
  dream: '泡泡催眠后再出手，能引爆噩梦',
  spin: '回旋扫过身前身后，第二斧更远',
  moon: '先把敌人拉近，再交叉斩飞',
  pierce: '贯穿六人，冻结地面敌人，再中吐息会碎冰',
  crossfire: '先扫前方，和镜像换位后从另一侧打回',
  riposte: '首爪反弹光波，受伤或反弹后第二爪 2.5 倍',
  skyfall: '展翼反弹光波，挑空后俯冲砸落，空中双倍',
  snapshot: '连射三次追踪光弹，末发重击贯穿三人',
  exposure: '锁定落点，三轮光雨破防，先闪光再显影',
  return: '去程与回程都能命中',
  vortex: '将周围敌人吸近，最后一击震飞',
  break: '近身重击，适合对付正在防御的敌人',
  meteor: '贴身命中金色震心，跳起砸地伤害更高',
  spring: '从身边向上挑起敌人',
  sweep: '横扫身前和背后的敌人',
  dash: '朝面前突进，尽量与对手站在同一线',
  barrier: '获得护盾，同时震开附近的敌人',
  evade: '近身出手后向后撤步',
  seek: '弹体飞行时会向敌人转向',
  chorus: '连续打击周围敌人，最后一击挑空',
  spread: '扇形散射，可打到纵深错开的敌人',
  flurry: '对身前连续出手，最后一击打飞',
  pulse: '震波向两侧扩散，将近身敌人推开',
  express: '沿前方连续冲撞两次',
  thrust: '棍尖命中造成四倍伤害，贴身只能破防',
  cushion: '弹开近敌，橙盾能反制近身轻击',
}
export function demoHint(id, entry, tips) {
  const e = entry.effect
  if (
    (e === 'meteor' && id === 19) ||
    (id === 4 && e === 'rise') ||
    (id === 8 && e !== 'seek') ||
    (id === 10 && e !== 'return') ||
    (id === 15 && e === 'barrier') ||
    (id === 11 && e === 'dash') ||
    (id === 18 && e === 'evade') ||
    (id === 13 && e !== 'return') ||
    (id === 14 && e === 'break')
  )
    return tips[id]
  if (id === 6 && e === 'meteor') return '砸地放出双向冰浪，跳起砸中近敌伤害翻倍'
  return demoHints[e]
}

// Coordinates are relative to the strike, in sprite pixels. Width and depth
// come from the projected hit, including terrain limits and displaced attacks.
const light = '#fffde6'
const flame = ['#b51e19', '#ff8028', '#ffdf67']
const surf = ['#075345', '#0cb795', '#a6ffdc']
const frost = ['#23575c', '#73dbc5', '#e0fff1']
const sun = ['#b84d12', '#ffa820', '#fff38d']
const rose = ['#601630', '#ec3d4b', '#ffbe69']
const leaf = ['#26714d', '#81d255', '#efffa0']
const palettes = [
  surf,
  flame,
  sun,
  frost,
  rose,
  flame,
  frost,
  sun,
  leaf,
  flame,
  sun,
  sun,
  frost,
  flame,
  flame,
  surf,
  leaf,
  sun,
  surf,
  sun,
]

// A tapered brush stroke along a quadratic curve. Sample both edges together,
// so it also works on the mini-app's canvas without path or filter extensions.
function stroke(p, x, y, u, v, X, Y, width, color) {
  const n = 12,
    path = new Array(4 * (n + 1))
  for (let j = 0; j <= n; j++) {
    const t = j / n,
      b = 1 - t
    const dx = (u - x) * b + (X - u) * t,
      dy = (v - y) * b + (Y - v) * t
    const r = (width * 2 * t * b) / Math.max(0.001, Math.sqrt(dx * dx + dy * dy))
    const a = x * b * b + 2 * u * t * b + X * t * t,
      h = y * b * b + 2 * v * t * b + Y * t * t
    const i = j * 2,
      k = path.length - i - 2
    path[i] = a - dy * r
    path[i + 1] = h + dx * r
    path[k] = a + dy * r
    path[k + 1] = h - dx * r
  }
  p.poly(path, color)
}
function glint(p, x, y, r, col, turn = 0) {
  p.burst(x, y, r, col, 4, 0.29, turn)
  p.burst(x, y, r * 0.8, light, 4, 0.14, turn)
}
function curl(p, x, y, rx, ry, angle, arc, w, col) {
  const n = 20,
    path = []
  for (let j = -n; j <= n; j++) {
    const t = Math.abs(j) / n,
      a = angle + arc * t
    const f = j < 0 ? 0 : w * 4 * t * (1 - t)
    path.push(x + (rx - f) * Math.cos(a), y + (ry - f * 0.64) * Math.sin(a))
  }
  p.poly(path, col)
}
function charge(p, c, t, pal) {
  const x = c.summon || c.flight ? 0 : c.dir * 27
  const y = c.summon ? -40 : c.effect === 'snowball' ? -30 : -78
  for (let j = 0; j < 6; j++) {
    const a = j * 1.047 + t * 1.7
    const r = 26 + (1 - t) * 51 + 10 * Math.sin(j * 3)
    stroke(
      p,
      x + r * Math.cos(a),
      y + r * Math.sin(a),
      x + r * 0.55 * Math.cos(a + 0.35),
      y + r * 0.55 * Math.sin(a + 0.35),
      x,
      y,
      3 + t * 3,
      pal[2],
    )
  }
  glint(p, x, y, 7 + 21 * t, pal[1], t)
}
// Backwash, breaking lip and detached spindrift. The outer tip travels to the
// last reachable point while the inner foam flows back towards the caster.
function breaker(p, w, y, h, t, back) {
  const m = w * (0.73 + 0.12 * t),
    lip = y - h
  const sea = p.gradient(0, lip, 0, y, '#95ffdd', '#0085749c')
  sea.addColorStop(0.38, back ? '#009277' : '#14c59c')
  const edge = [
    0,
    y,
    w * 0.22,
    y - h * 0.16,
    w * 0.44,
    y - h * 0.36,
    m - w * 0.15,
    lip + h * 0.19,
    m - w * 0.05,
    lip + h * 0.04,
    m,
    lip,
    m + w * 0.09,
    lip + h * 0.015,
    w * 0.96,
    lip + h * 0.13,
    w,
    lip + h * 0.29,
    w * 0.92,
    lip + h * 0.22,
    m + w * 0.025,
    lip + h * 0.23,
    m,
    lip + h * 0.36,
    m + w * 0.022,
    lip + h * 0.62,
    w * 0.94,
    y - h * 0.05,
    w,
    y,
    w * 0.69,
    y + h * 0.06,
    w * 0.32,
    y + h * 0.02,
  ]
  p.poly(edge, sea, 2, '#075649')
  stroke(p, 0, y, w * 0.55, y - h * 0.18, m, lip + h * 0.03, h * 0.14, '#9cffde')
  stroke(p, w * 0.3, y, m, y - h * 0.21, m + w * 0.02, lip + h * 0.2, h * 0.085, '#047968')
  stroke(p, w * 0.15, y, m - w * 0.05, lip - h * 0.31, w, lip + h * 0.29, h * 0.07, '#ccfff1')
  stroke(p, w * 0.45, y - h * 0.35, m, lip - h * 0.43, w, lip + h * 0.29, h * 0.14, light)
  stroke(p, m, lip + h * 0.48, m - w * 0.09, lip, w, lip + h * 0.29, h * 0.06, light)
  // Turbulent foam follows the crest. Larger drops separate, rise and fall.
  for (let j = 0; j < 22; j++) {
    const q = (j + 0.4) / 22
    const xx = w * (0.51 + 0.48 * q),
      top = lip + h * (1.67 * (q - 0.55) ** 2 + 0.018)
    const radius = (3 + 8 * Math.sin(j * 4.6 + t * 10) ** 2) * (back ? 0.72 : 1)
    p.disc(xx, top, radius, j % 5 ? light : '#afffdd')
    if (j % 2) {
      const s = (q + t * 0.8) % 1
      p.disc(xx, top - 11 - 34 * 4 * s * (1 - s), radius * 0.45, light)
    }
  }
  for (let j = 0; j < 5; j++) {
    const x = w * (0.16 + 0.16 * j)
    const b = y + h * (0.04 * Math.sin(t * 11 + j * 3) + 0.024)
    stroke(p, x - w * 0.14, b, x, b - 16, w * 0.09 + x, b - 7, 4 + j, light)
  }
}
function surge(p, w, near, far, t) {
  const height = Math.min(158, w * 0.71) * (0.64 + 0.36 * Math.sin(Math.min(1, t * 1.7) * Math.PI))
  breaker(p, w * 0.87, near * 0.63, height * 0.68, t, true)
  breaker(p, w, far * 0.34, height, t, false)
  for (let i = 0; i < 3; i++) {
    const n = (i * 0.33 + t * 0.8) % 1
    stroke(
      p,
      0,
      far * n,
      w * 0.7,
      far * (1.65 - n),
      w,
      far * 0.43 - 25 * (1 - n),
      8 + 14 * n,
      i === 1 ? light : '#84ffde',
    )
  }
}
function shards(p, w, near, far, t, pal, c) {
  const ice = c.effect === 'meteor' && c.id !== 19
  const count = Math.max(2, Math.min(11, Math.ceil(w / 44)))
  const glow = c.core?.width
  for (let j = count - 1; j >= 0; j--) {
    const u = (j + 0.45) / count,
      x = w * u,
      deep = j % 2
    const y = (deep ? near : far) * (0.42 + 0.35 * Math.sin(j * 17) ** 2)
    const r = Math.min((w / count) * 0.72, 46)
    const center = x < glow && Math.abs(y) <= c.core.depth
    const h =
      (center ? 147 : ice ? 108 : 86) * (0.55 + 0.58 * Math.cos(j * 2.05 + t * 1.3) ** 2) * (1 - 0.83 * t * t)
    const dx = Math.min(w, x + r * (0.42 + u * 0.8)),
      tip = y - h
    const color = center ? sun : pal
    if (c.id === 19) {
      const rad = Math.min(34, r)
      p.disc(x, tip, rad, '#ffe4ae', 3, light)
      p.disc(x - rad * 0.15, tip - rad * 0.28, rad * 0.74, light)
      stroke(p, x - r, y, x, tip, x, tip - rad, 12, '#ffedd3aa')
      continue
    }
    const crack = [
      Math.max(0, x - r),
      y,
      x - r * 0.22,
      y - h * 0.38,
      dx,
      tip,
      x + r * 0.62,
      y - h * 0.34,
      Math.min(w, x + r),
      y,
    ]
    p.poly(crack, p.gradient(x, tip, x, y, color[2], color[0]), 2, color[0])
    p.poly([x - r * 0.75, y, dx, tip, x + r * 0.22, y - h * 0.3, x + r * 0.45, y], color[1])
    p.poly([x - r * 0.75, y, dx, tip, x, y - h * 0.24], light)
    p.poly([dx - 7, tip - 6, dx, tip - 15 - (j % 3) * 9, dx + 3, tip - 8], color[2], 1, light)
    if (center || j % 3 === 0) glint(p, dx, tip, center ? 24 : 12, color[2], t)
  }
  stroke(p, 0, near * 0.4, w * 0.34, far * 1.7, w, 0, 22, pal[1])
  stroke(p, 0, far * 0.5, w * 0.53, far * 1.39, w, 0, 9, light)
}
function fire(p, w, near, far, t) {
  const n = Math.max(3, Math.ceil(w / 44))
  for (const back of [true, false]) {
    const scale = back ? 1 : 0.67
    const y = back ? near * 0.46 : far * 0.54
    const slope = back ? 1 : -1
    const edge = (u) => y + slope * (Math.abs(y) * 0.72 * u * u + 11 * Math.sin(9 * u + t * 6))
    const grad = p.gradient(0, y - 120, 0, y, '#ab1009', '#fff89d')
    grad.addColorStop(0.44, '#fd470c')
    const path = [0, edge(0)]
    for (let i = 0; i <= n * 4; i++) {
      const x = (w * i) / (n * 4)
      const h = scale * (16 + 17 * Math.sin(i * 1.15 + t * 6) ** 2) * (1 - 0.65 * t)
      path.push(x, edge(x / w) - h)
    }
    for (let j = n; j >= 0; j--) path.push((w * j) / n, edge(j / n) + 9)
    p.poly(path, grad, 2, '#f5621f')
    for (let i = 0; i < n; i++) {
      const x = (w * (i + 0.48)) / n,
        r = w / n
      const h = scale * (59 + 91 * Math.sin(i * 2.07 + t * 6 + (back ? 1 : 0)) ** 2) * (1 - t * 0.54)
      const tip = x + r * (0.1 + 0.45 * Math.cos(t * 9 + i * 4))
      const foot = edge(x / w) + 5 * Math.sin(i * 12 + t * 4)
      p.poly(
        [
          x - r * 0.7,
          foot,
          x - r * 0.35,
          foot - h * 0.5,
          x - r * 0.28,
          foot - h * 0.28,
          x - r * 0.22,
          foot - h * 0.67,
          tip,
          foot - h,
          x + r * 0.12,
          foot - h * 0.6,
          x + r * 0.56,
          foot - h * 0.73,
          x + r * 0.3,
          foot - h * 0.44,
          x + r * 0.54,
          foot - h * 0.5,
          x + r * 0.67,
          foot,
        ],
        grad,
      )
      stroke(
        p,
        x - r * 0.44,
        foot + 4,
        x + r * 0.08,
        foot - h * 0.15,
        tip,
        foot - h * 0.85,
        r * 0.73,
        '#ffbc22',
      )
      stroke(p, x - r * 0.15, foot + 5, x + r * 0.32, foot - h * 0.18, tip, foot - h * 0.7, r * 0.54, light)
      p.disc(tip, foot - h - 10 - (i % 3) * t * 56, 2 + (i % 3), '#ffd972')
    }
    stroke(p, 0, edge(0), w * 0.64, edge(0.45), w, edge(1), 9, light)
  }
}

// One side of a sweeping blow. The leading edge stays solid while the
// trailing edge splits into thinner streaks and airborne fragments.
function blade(p, w, near, far, t, pal, c, dir) {
  const rise = c.effect === 'spring' || c.effect === 'rise'
  const spin = c.effect === 'crescent' || c.effect === 'spin' || c.effect === 'sweep' || c.effect === 'moon'
  const facing = dir * c.dir
  const h = rise ? 184 : spin ? 95 : 74
  const twist = spin ? facing * (0.76 - t) * h : 0
  const a = rise ? far : near * 0.75 - h * 0.53 + twist
  const b = rise ? -h - 54 * t : far * 0.8 - h * 0.41 - twist
  const y = rise ? -h * 0.54 : -56
  const thick = rise ? 48 : spin ? 42 : 26
  for (let j = 0; j < 3; j++) {
    const dx = w * (1 - j * 0.043),
      inset = j * 8
    const grad = p.gradient(0, 0, dx, 0, pal[0] + '00', j === 2 ? light : pal[j])
    grad.addColorStop(0.64, j === 2 ? pal[2] : pal[j])
    stroke(p, 0, a + inset, dx, y + (a - y) * 0.85, dx, y, thick * (1 - j * 0.36), grad)
    stroke(p, dx, y, dx, y + (b - y) * 0.87, 0, b - inset, thick * (1 - j * 0.36), grad)
  }
  curl(p, 0, y, w, Math.max(36, (b - a) * 0.55), -0.8, 1.6, 16, pal[2])
  curl(p, 0, y, w, Math.max(36, (b - a) * 0.55), -0.87, 1.72, 6, light)
  if (rise) {
    for (let i = 1; i <= 3; i++) {
      const x = (w * i) / 4,
        y = -32 - 160 * ((t + i * 0.31) % 1)
      if (c.id === 0 || c.id === 15) p.disc(x, y, 6 + i * 2, pal[1] + '84', 2, light)
      else glint(p, x, y, 9 + i * 3, pal[2], t + i)
    }
  }
  if (c.effect === 'moon') {
    stroke(p, 0, -74, w * 0.6, -80, w, -180, 28, '#c90d39')
    stroke(p, 0, -74, w * 0.6, -80, w, -180, 10, light)
  }
}
function rush(p, w, near, far, t, pal, c, tip) {
  const combo = c.effect === 'flurry',
    travel = c.effect === 'blaze' || c.effect === 'express' || c.effect === 'dash'
  const phase = (c.tick % 7) * 0.95 + t * 7
  const y = -74 + (combo ? 26 * Math.sin(phase) : 0)
  const core = tip != null && tip < w
  for (let j = -2; j <= 2; j++) {
    const d = j / 2,
      y0 = y + d * (45 + far * 0.52)
    const end = w * (1 - 0.074 * Math.abs(j)),
      vy = y + d * 26
    const bend = combo ? Math.sin(phase + j) * 31 : 0
    const x0 = Math.abs(j) * w * 0.07
    const fill = p.gradient(0, y, w, y, pal[0] + '00', pal[2])
    fill.addColorStop(0.62, pal[1])
    stroke(p, x0, y0, w * 0.59, y0 + bend, end, vy, j ? 17 : 46, fill)
    stroke(p, x0, y0, w * 0.59, y0 + bend, end, vy, j ? 6 : 19, light)
  }
  if (core) {
    stroke(p, tip, y, w * 0.76, y, w, y, 32, '#fff682')
    stroke(p, tip, y, w * 0.76, y, w, y, 17, light)
  }
  const r = core ? 41 : 26
  glint(p, w - r * 0.56, y, r, pal[1], 0.36 + t)
  glint(p, w - r * 0.56, y, r * 0.77, light, t)
  if (travel) {
    const count = Math.min(9, Math.ceil(w / 49))
    for (let i = 0; i < count; i++) {
      const x = (i * w) / count,
        r = w / count
      const h = (23 + 27 * Math.cos(i * 5 + t * 7) ** 2) * (1 - t * 0.76),
        base = far * (0.15 + 0.35 * (i % 2))
      p.poly(
        [
          x,
          base,
          x + r * 0.35,
          base - h * 0.66,
          x + r * 0.32,
          base - h * 0.21,
          x + r * 0.9,
          base - h,
          x + r * 0.72,
          base - h * 0.37,
          x + r,
          base,
        ],
        pal[1],
        2,
        pal[0],
      )
      stroke(p, x, base, x + r * 0.55, base - h * 0.22, x + r * 0.8, base - h * 0.75, r * 0.39, light)
    }
  }
  stroke(p, 0, near, w * 0.5, near * 0.54, w, y, 7, pal[2])
  stroke(p, 0, far, w * 0.66, far * 0.84, w, y, 10, pal[2])
}
function shower(p, w, near, far, t, pal, c) {
  const moon = c.id === 8,
    dream = c.effect === 'dream',
    n = Math.max(2, Math.ceil(w / 88))
  for (let i = 0; i < n; i++) {
    const q = (i * 0.618 + 0.19 + c.tick * 0.075) % 1
    const h = 19 + q * 69
    const r = Math.min((w / n) * 0.48, (dream ? 18 : 12) + q * 22)
    const x = ((i + 1) * w) / n - r
    const y = (i % 2 ? near : far) * 0.66 - h + (dream ? -72 : 45) * t
    if (dream) {
      p.disc(x, y, r, p.gradient(x, y - r, x, y + r, '#c4ffe943', '#30ad8edd'), 2.4, light)
      p.disc(x - r * 0.32, y - r * 0.51, r * 0.18, light)
      curl(p, x, y, r * 0.86, r * 0.86, 0.29, 1.52, 5, '#9fffcf')
      glint(p, x + r * 0.8, y + r * 0.48, 10, light, t)
    } else {
      const trail = moon ? 83 : 43
      stroke(
        p,
        x - trail,
        y - 120,
        x - 13,
        y - 68,
        x,
        y,
        r * 1.2,
        p.gradient(x, y - 120, x, y, pal[0] + '00', pal[1]),
      )
      stroke(p, x - trail * 0.75, y - 100, x - 8, y - 62, x, y, 9, light)
      if (moon) {
        curl(p, x, y, r, r, -1.72, 3.71, r * 0.67, pal[1])
        curl(p, x, y, r, r, -1.72, 3.71, r * 0.4, light)
      } else {
        glint(p, x, y, r * 1.2, pal[0], q + t)
        glint(p, x, y, r, pal[2], q + t)
      }
    }
  }
  for (let j = 0; j < n; j++) {
    const x = (w * (j + 0.6)) / n
    const y = far * (0.56 + 0.35 * Math.cos(j * 4 + t * 3))
    glint(p, x, y - 32 * t, 6 + (j % 3) * 4, pal[2], t + j)
  }
}
function vortex(p, w, near, far, t, pal, c) {
  const inward = c.effect === 'vortex' || c.effect === 'pull'
  for (let j = 0; j < 3; j++) {
    const v = j === 0 ? 1 : 0.17 + 0.78 * ((j * 0.43 + (inward ? 1 - t : t)) % 1)
    const y = -13 - j * 19
    const radius = w * v,
      ry = Math.max(24, (far - near) * 0.5 * v)
    const a = -1.7 + 0.27 * Math.sin(t * 8 + j)
    curl(p, 0, y, radius, ry, a, 3.24, Math.min(40, radius * 0.31), pal[0] + 'bf')
    curl(p, 0, y, radius, ry, a, 3.24, Math.min(30, radius * 0.25), pal[1])
    curl(p, 0, y, radius, ry, a, 3.24, Math.min(12, radius * 0.1), light)
    if (c.id === 10) {
      for (let i = 0; i < 6; i++) {
        const x = (w * (i + 1)) / 7
        const h = 13 + 36 * Math.sin(i * 8 + t * 6 + j) ** 2
        p.line(x, y, x, y - h, pal[2], 4)
      }
    }
  }
  if (c.id === 19 && c.effect === 'cushion') {
    for (let j = 0; j < 6; j++) {
      const a = (j + 0.5) * 0.52
      p.disc(
        w * Math.sin(a) * 0.9,
        -28 - 75 * Math.cos(a),
        11 + 6 * Math.sin(j * 7 + t * 3) ** 2,
        '#ffdda9',
        2,
        light,
      )
    }
  }
  if (c.effect === 'barrier' || c.effect === 'cushion') {
    for (let i = 1; i <= 4; i++) {
      const x = (w * i) / 5,
        y = -32 - Math.sin((Math.PI * i) / 5) * 117 * (1 - t * 0.55)
      if (c.id === 7) p.burst(x, y, 24, pal[2] + '8c', 6, 0.86, t)
      else glint(p, x, y, 17, pal[2], 0)
    }
    curl(p, 0, -9, w, 152 - t * 60, -1.64, 1.76, 24, pal[1])
    curl(p, 0, -9, w, 152 - t * 60, -1.64, 1.76, 9, light)
  }
}
function splinters(p, w, t, pal, inward) {
  for (let j = 0; j < 7; j++) {
    const u = (j * 0.387 + 0.14) % 1
    const x = w * (inward ? 1 - t * u : 0.22 + 0.78 * (u + (1 - u) * t))
    const y = -13 - (40 + 34 * (j % 4)) * 4 * t * (1 - t) - 17 * Math.sin(j * 3.6)
    const r = 3 + (j % 4)
    p.poly([x - r, y, x - r * 2, y - r * 2, x + r, y, x + r, y + r], j % 2 ? pal[2] : light)
  }
}

// The funnel wraps the fighter. Its bright leading edge crosses in front of
// the legs, while the tall back edge stays behind the silhouette.
function funnel(p, w, near, far, t, dir, c, front) {
  const turn = c.tick * 0.37 + t * 6.8
  const y = front ? far : near
  for (let j = 0; j < 4; j++) {
    const h = j * 45 + 7,
      r = w * (0.61 + 0.13 * j)
    const wave = Math.sin(turn + j * 0.67) * dir
    const end = -h + wave * 29
    const top = front && j > 1
    if (top && dir * wave < 0) continue
    const x = top ? r * 0.46 : 0
    const a = -h + (front ? y * 0.91 : y * 0.6) - wave * 26
    stroke(p, x, a, r * 0.83, a + wave * 38, r, end, 23, front ? '#ff741dc7' : '#c74614')
    stroke(p, x, a, r * 0.83, a + wave * 38, r, end, 11, '#ffe459')
    stroke(p, x, a + 2, r * 0.83, a + wave * 38, r, end, 5, light)
    if (!front) {
      stroke(p, r * 0.28, -3, r * 0.68, -66, r * 0.97, -171, 17, '#ff9d235e')
      glint(p, r * 0.94, end, 9 + j * 2, light, t)
    }
  }
}
export function shotBody(p, s, x, y, px, elapsed) {
  const snow = s.art === 'snowball'
  const r = s.radius * px
  p.c.save()
  p.c.translate(x, y)
  p.c.scale(s.dir * r, r)
  if (snow) {
    p.c.rotate(13 * elapsed)
    p.disc(0, 0, 1, '#edd5a7', 0.08, '#a35a2d')
    for (let j = 0; j < 8; j++) {
      const a = j * 0.785
      p.disc(0.67 * Math.cos(a), 0.67 * Math.sin(a), 0.35, j % 2 ? '#fff5d9' : light)
    }
    p.disc(-0.12, -0.07, 0.72, light)
    curl(p, 0, 0, 0.66, 0.67, 0.36, 3.6, 0.28, '#ebc188')
    curl(p, 0.09, 0.06, 0.36, 0.43, 3.2, 3.3, 0.15, '#ebc188')
  } else {
    for (let j = 0; j < 3; j++) {
      const q = 0.13 * j
      curl(p, -0.34 - q, 0, 1.33 - q, 1.18 - q, -1.92, 3.84, 0.62 - q, [frost[0], frost[1], light][j])
    }
    glint(p, 0.72, 0, 0.41, light, elapsed * 5)
  }
  p.c.restore()
}

// Packet-specific projectiles keep the same silhouette on the return trip.
// Work in units of the actual radius so reflections and zoom stay in sync.
export function sigil(p, s, t) {
  const a = t * s.dir * 7
  const { c, disc, line, poly } = p
  if (s.id === 5) {
    c.scale(s.dir, 1)
    for (let j = -1; j <= 1; j++) {
      const bend = j * 17 + Math.sin(t * 17 + j) * 7
      stroke(p, -43, bend * 1.7, -14, -bend, 12, 0, 25, flame[1])
      stroke(p, -38, bend * 1.7, -14, -bend, 12, 0, 12, flame[2])
    }
    disc(3, 0, 16, light, 2, flame[0])
    curl(p, 0, 0, 26, 26, a, 4, 8, flame[2])
    glint(p, 3, 0, 15, flame[1], a)
  } else if (s.id === 10) {
    disc(0, 0, 22, '#c63a1d', 2, light)
    for (let j = 0; j < 3; j++)
      curl(p, 0, 0, 27 - j * 7, 27 - j * 7, a + j * 2, 4.7, 7, j === 1 ? sun[1] : light)
    for (let j = 0; j < 2; j++)
      curl(p, 0, 0, 32 + j * 9, 32 + j * 9, s.dir > 0 ? -0.94 : 2.2, 1.88, 4, sun[2])
  } else if (s.id === 13) {
    c.rotate(a * 1.9)
    curl(p, 0, 0, 34, 30, -1.3, 4.4, 9, sun[1])
    curl(p, 0, 0, 35, 32, -1, 4, 4, light)
    line(0, -18, 0, -28, light, 6)
    poly([-14, -19, 14, -19, 14, 19, -14, 19], light, 3, flame[0])
    disc(0, -6, 7, '#db6832')
    line(-9, 6, 9, 6, '#643524', 3)
    line(-7, 12, 7, 12, '#643524', 2)
  } else if (s.id === 8) {
    c.scale(s.dir, 1)
    disc(0, 0, 19, '#175542bd')
    curl(p, 0, 0, 25, 26, -2.12, 4.24, 18, '#a2fa6c')
    curl(p, 0, 0, 25, 26, -2.14, 4.28, 9, light)
    glint(p, -6, 0, 14, light, a)
  } else if (s.id === 11) {
    c.rotate(a)
    curl(p, 0, 0, 31, 18, 0, 5.9, 6, sun[2])
    for (const j of [-1, 1]) {
      disc(j * 13, 0, 14, j > 0 ? sun[1] : surf[1], 2, light)
      glint(p, j * 13, 0, 15, light, -a * 2)
    }
  } else if (s.id === 12) {
    for (let i = 0; i < 6; i++) {
      const x = 13 * Math.cos(i * 1.047 + a),
        y = 13 * Math.sin(i * 1.047 + a)
      disc(x, y, 11, '#95eaca', 2, light)
    }
    disc(0, 0, 16, light)
    glint(p, 0, 0, 15, '#25a17f', a)
  } else if (s.id === 18) {
    c.rotate(a)
    disc(0, 0, 23, surf[0], 2, light)
    for (let j = 0; j < 6; j++) {
      c.rotate(Math.PI / 3)
      poly([1, -10, 19, -10, 19, 6, 7, 0], surf[2])
    }
    glint(p, 0, 0, 15, light)
  }
}
export function impact(p, e, t) {
  const pal = palettes[e.id]
  if (!pal || t > 0.72) return
  const u = t / 0.72,
    r = (e.finisher ? 106 : 72) * Math.sqrt(u)
  const amount = e.finisher ? 9 : 5
  for (let j = 0; j < amount; j++) {
    const angle = (j * 6.283) / amount + e.id * 0.59
    const dx = r * Math.cos(angle),
      dy = r * Math.sin(angle),
      size = (1 - u) * 16
    if (e.id === 3 || e.id === 0 || e.id === 19) {
      p.disc(dx, dy - 26 * u, size * 0.61, pal[1] + '96', 1.6, light)
      p.disc(dx - 2, dy - 26 * u - 3, size * 0.2, light)
    } else if (e.id === 6 || e.id === 12 || e.id === 4) {
      p.poly(
        [
          dx * 0.62,
          dy * 0.62,
          dx - dy * 0.09,
          dy + dx * 0.09,
          dx * 1.25,
          dy * 1.25,
          dx + dy * 0.07,
          dy - dx * 0.07,
        ],
        pal[1],
        1.4,
        light,
      )
    } else {
      stroke(p, dx * 0.31, dy * 0.31, dx * 0.9, dy * 0.65, dx, dy, size, pal[1])
      glint(p, dx, dy, size * 0.8, pal[2], angle + u)
    }
  }
}
function crest(p, w, t, pal, c) {
  if (c.id === 7) {
    // A wheel reaches ahead of the shield rush.
    const r = Math.min(w * 0.39, 56)
    const x = w - r
    p.disc(x, -68, r, '#f4af3959', 4, pal[2])
    for (let j = 0; j < 6; j++) curl(p, x, -68, r, r, t * 8 + j * 1.047, 0.9, 13, light)
    glint(p, x, -68, r * 0.65, pal[1], t * 6)
  } else if (c.id === 17 && c.effect === 'flurry') {
    for (let i = -1; i <= 1; i++) {
      const b = Math.sin(t * 8 + i * 3) * 16
      const y = -67 + i * 37
      stroke(p, 0, y + b, w * 0.6, y + b * 0.6, w, y, 16, flame[1])
      stroke(p, 0, y + b, w * 0.6, y + b * 0.6, w, y, 6, light)
      glint(p, w - 9, y, 14, light, t)
    }
  } else if (c.id === 9) {
    for (let j = 0; j < 3; j++) {
      const x = w * (0.46 + 0.2 * j),
        y = -74 + Math.sin(t * 9 + j * 4) * 37
      p.burst(x, y, 24, flame[1], 5, 0.54, t + j)
      p.burst(x, y, 17, light, 5, 0.5, t + j)
    }
  } else if (c.id === 11) {
    const x = w * (0.48 + 0.37 * Math.cos(t * 7))
    for (const j of [-1, 1]) glint(p, x, -71 + j * 36, 25, j > 0 ? sun[1] : surf[1], t * 6)
  } else if (c.id === 13) {
    glint(p, w * 0.8, -77, 40, flame[1], t * 3)
    curl(p, w * 0.8, -77, 34, 34, t * 5, 5.8, 8, light)
    p.line(w * 0.8, -77, w * 0.8, -98, light, 4)
    p.line(w * 0.8, -77, w * 0.8 + 14, -70, light, 4)
  }
}

// Each side uses the real reach of the current strike, clipped at the wall.
function iceWing(p, w, near, far, t, plunge, front) {
  const h = 198 + t * 62
  if (front) {
    const y = plunge ? 96 + t * 44 : -h
    stroke(p, 0, plunge ? -102 : far, w * 0.92, y * 0.2, w, y, 24, frost[1])
    stroke(p, 0, plunge ? -102 : far, w * 0.92, y * 0.2, w, y, 9, light)
    for (let j = 0; j < 4; j++) {
      const x = w * (0.5 + j * 0.15),
        v = (j * 0.31 + t) % 1
      glint(p, x, plunge ? -90 + v * 220 : -v * h, 11 * (1 - v) + 4, frost[1], v)
    }
    return
  }
  for (let j = 0; j < 5; j++) {
    const q = j / 5,
      x = w * (1 - q * 0.8),
      y = plunge ? 104 - q * 63 + t * 38 : -h * (1 - q * 0.52)
    const base = plunge ? -103 : near
    const root = w * 0.1 * q
    const tip = x * 0.69
    p.poly(
      [root, base, tip, base + (y - base) * 0.49, x, y, x * 0.36, base + (y - base) * 0.57],
      '#237e77c9',
      2,
      frost[2],
    )
    stroke(p, root, base, x * 0.54, base + (y - base) * 0.32, x, y, 23, frost[1])
    stroke(p, root, base, x * 0.54, base + (y - base) * 0.32, x, y, 8, light)
  }
}
// The iris closes on a fixed spot before the first volley. The last one
// opens out into a wider gold column, matching the final knock-up.
function lightRain(p, c, w, near, far, t, front) {
  const charging = c.charge !== null,
    last = c.volley === 2
  const tone = last ? sun : surf
  const depth = front ? far : -near
  if (depth > 0) {
    for (let j = 0; j < 3; j++) {
      const a = (j * Math.PI) / 6
      curl(p, 0, 0, w, depth, front ? a : -a, front ? 0.53 : -0.53, charging ? 8 : 14, tone[1])
      curl(p, 0, 0, w, depth, front ? a : -a, front ? 0.53 : -0.53, 4, light)
    }
  }
  if (charging) {
    for (let j = 0; j < 5; j++) {
      const a = ((j + t) * Math.PI) / 10,
        x = w * Math.cos(a)
      stroke(p, x, -220 - t * 76, x * 0.85, -110, x * (1 - t * 0.75), 0, 7, surf[2])
    }
    glint(p, 0, -86, 16 + 18 * t, sun[1], t)
    return
  }
  if (front) {
    for (let j = 0; j < 6; j++) {
      const q = (j * 0.37 + t) % 1,
        x = (w * (j + 0.4)) / 6
      stroke(p, x * 0.7, far * 0.4, x, far * 0.3 - q * 63, x, far - q * 118, 10 * (1 - q), tone[2])
      glint(p, x, far - q * 118, 12 * (1 - q), tone[1], t * 4)
    }
    return
  }
  const height = last ? 430 : 321
  const sky = p.gradient(0, -height, 0, 0, tone[1] + '00', tone[1] + '9a')
  p.poly([0, -height, w * 0.73, -height, w, 0, 0, 0], sky)
  for (let j = 0; j < 5; j++) {
    const x = (w * (j + 0.26)) / 5
    const y = near * (0.2 + 0.7 * Math.cos(3 * j) ** 2)
    const u = x * (c.volley === 0 ? 1.35 : 0.53)
    const top = y - height * (0.75 + 0.25 * Math.sin(t * 11 + j))
    stroke(p, u, top, (x + u) / 2, top * 0.33, x, y, last ? 39 : 22, tone[1])
    stroke(p, u, top, (x + u) / 2, top * 0.33, x, y, last ? 21 : 9, light)
    glint(p, x, y, 17 + 7 * Math.sin(t * 13 + j), tone[2], t)
  }
  if (last) stroke(p, 0, -height, 0, -124, 0, 8, 64, light)
}
// The three claw trails reverse on the return stroke. A successful parry
// extends the tips to the new reach and lights a second set of gold sparks.
function mirrorClaws(p, c, w, near, far, t, front) {
  const pal = c.charged ? flame : c.second ? surf : sun
  if (front) {
    curl(p, 0, -14, w, far + 12, 0, 1.56, 14, pal[1])
    curl(p, 0, -14, w, far + 12, 0, 1.56, 5, light)
    for (let j = 0; j < 3; j++) {
      const x = w * (0.96 - 0.12 * j),
        y = c.second ? -158 + j * 19 - t * 32 : -9 - j * 18 + t * 20
      glint(p, x, y, c.charged ? 25 : 14, pal[2], t * 3 + j)
    }
    return
  }
  const size = c.charged ? 32 : 21
  for (let j = 0; j < 3; j++) {
    const x = w * (0.96 - 0.12 * j)
    const y = c.second ? -158 + j * 19 - t * 32 : -9 - j * 18 + t * 20
    const root = c.second ? near + 32 : -161
    const arc = c.second ? 44 : -198
    stroke(p, 0, root + j * 6, x * 0.8, arc + j * 21, x, y, size + 8, pal[0])
    stroke(p, 0, root + j * 6, x * 0.8, arc + j * 21, x, y, size, pal[1])
    stroke(p, 0, root + j * 6, x * 0.8, arc + j * 21, x, y, size * 0.48, light)
    if (c.charged) glint(p, x * 0.72, -12 - j * 34, 25 * (1 - t), sun[1], t + j)
  }
}
function starCross(p, c, dir, w, near, far, t, front) {
  const color = c.second ? surf : sun
  if (dir !== c.dir) {
    if (!front) curl(p, 0, -77, w, 102, -1.57, 3.14, 17, color[1])
    return
  }
  if (front) {
    const d = far * (1 - t * 0.38)
    stroke(p, 0, 0, w * 0.5, 2 * d, w, 0, 13, color[1])
    stroke(p, 0, 0, w * 0.5, 2 * d, w, 0, 5, light)
    for (let j = 0; j < 7; j++) {
      const q = (t * 1.23 + j / 7) % 1
      glint(p, w * q, Math.sin(q * 3.14) * d - 18 * Math.sin(j * 7 + t * 8), 12 * (1 - t), color[2], j + t)
    }
    return
  }
  const center = -83,
    curve = 88 + Math.sin(t * 5) * 34
  for (const sign of [-1, 1]) {
    const pal = sign === 1 ? color : c.second ? sun : surf
    const y = center + sign * 65
    const end = center - sign * 74
    const mid = center + sign * curve
    stroke(p, 0, y, w * 0.53, mid, w, end, 53, pal[0] + 'bb')
    stroke(p, 0, y, w * 0.53, mid, w, end, 39, pal[1])
    stroke(p, 0, y, w * 0.53, mid, w, end, 18, light)
    const q = Math.min(1, t * 2.2),
      b = 1 - q
    glint(p, w * (b * q * 1.06 + q * q), y * b * b + 2 * b * q * mid + end * q, 38, pal[1], t * 4)
  }
  stroke(p, 0, 0, w * 0.5, near * 2, w, 0, 11, color[2])
  glint(p, w * 0.69, center, 53 * (1 - t), color[2], t)
}
function renderSide(p, c, dir, w, near, far, t, pal, core, tip, front) {
  const e = c.effect,
    wave = e === 'tide',
    rupture = e === 'fault' || e === 'meteor' || e === 'break' || e === 'quake'
  if (e === 'riposte') return mirrorClaws(p, c, w, near, far, t, front)
  if (e === 'crossfire') return starCross(p, c, dir, w, near, far, t, front)
  if (e === 'skyfall') return iceWing(p, w, near, far, t, c.plunge, front)
  if (e === 'exposure') return lightRain(p, c, w, near, far, t, front)
  if (e === 'cyclone') return funnel(p, w, near, far, t, dir, c, front)
  const sweep = e === 'crescent' || e === 'spin' || e === 'moon' || e === 'sweep'
  if (front) {
    if (c.front && dir !== c.dir) return
    if (sweep) {
      const end = -53 + dir * c.dir * (t - 0.5) * 64
      stroke(p, 0, far - 28, w * 0.77, far - 7, w, end, 16, pal[1])
      stroke(p, 0, far - 26, w * 0.77, far - 6, w, end, 6, light)
    } else if (e === 'blaze') {
      const h = w * 0.44
      for (let i = 0; i < 4; i++) {
        const x = w * (i + 0.04) * 0.25
        const y = far * 0.37 + 8 * Math.sin(i * 6 + t * 9)
        const height = h * (0.52 + 0.47 * Math.cos(i * 4 + t * 6) ** 2)
        p.poly(
          [
            x,
            y,
            x + 4,
            y - height * 0.67,
            x + w * 0.08,
            y - height * 0.43,
            x + w * 0.18,
            y - height,
            x + w * 0.17,
            y - height * 0.4,
            x + w * 0.24,
            y,
          ],
          flame[1],
          2,
          flame[0],
        )
        stroke(p, x, y, x + w * 0.1, y - 5, x + w * 0.18, y - height, 14, light)
      }
      stroke(p, 0, -58, w * 0.54, -56, w, -77, 13, light)
    } else if (c.front) {
      stroke(p, 0, -72, w * 0.61, -70, w, -74, 9, pal[2])
      crest(p, w, t, pal, c)
    } else if (wave) {
      for (let i = 0; i < 17; i++) {
        const q = (i + 0.5) / 17,
          x = w * q,
          b = far * (0.58 + 0.29 * Math.sin(q * 4.6 + t * 3)) + 7 * Math.sin(i * 3 - t * 9)
        stroke(p, x - w * 0.05, b, x, b - 15, x + w * 0.04, b - 5, 7, light)
        p.disc(x, b - 16 * t, 3 + 3 * Math.sin(i * 3 + t) ** 2, '#b9ffef')
      }
    } else if (rupture && e !== 'fault') {
      for (let i = 0; i < 7; i++) {
        const q = (i + 0.48) / 7,
          x = w * q,
          b = far * (0.4 + 0.47 * Math.sin(i * 7 + t) ** 2)
        const r = 9 + (i % 3) * 4
        p.poly(
          [x - r, b, x + r, b - 25 * (1 - t), x + r * 0.55, b - 6, x + 1.36 * r, b - 13, x + r, b],
          core && x < core.width ? sun[1] : pal[1],
          1.6,
          light,
        )
      }
    }
    if (c.id === 13 && e === 'break') {
      for (let j = 0; j < 3; j++)
        curl(
          p,
          0,
          -13,
          w * (1 - j * 0.05),
          far * 0.92,
          -1.45 + j * 0.99,
          1.94,
          11,
          j === 1 ? light : flame[1],
        )
    }
    if (c.id === 0 && e === 'pull') {
      for (let i = 0; i < 7; i++) {
        const q = 1 - ((i * 0.16 + t * 0.97) % 1),
          x = q * w,
          y = far * q - 40 * q + Math.sin(i * 3 + t * 7) * 24
        stroke(p, x, y, x * 0.7, y + 12, x * 0.42, y - 11, 11, surf[2])
        p.disc(x * 0.42, y - 11, 3 + (i % 4), light)
      }
    }
    if (c.id === 5 && e === 'vortex') {
      for (let i = 0; i < 4; i++) {
        const q = (i * 0.24 + t * 0.92) % 1,
          x = w * (1 - q),
          y = -40 + Math.sin(q * 5.7) * far
        stroke(p, x + w * 0.12, y - 35, x + 12, y - 5, x, y, 26, flame[1])
        glint(p, x, y, 15, light, q)
      }
    }
    if (c.id === 15 && e === 'barrier') {
      for (let i = 0; i < 4; i++) {
        const x = (w * (i + 0.64)) / 4,
          y = -21 - 80 * ((i * 0.38 + t) % 1)
        p.line(x - 11, y, x + 11, y, light, 6)
        p.line(x, y - 11, x, y + 11, light, 6)
      }
    }
    splinters(p, w, t, pal, e === 'pull' || e === 'vortex')
    return
  }
  if (c.front) {
    if (dir === c.dir) rush(p, w, near, far, t, pal, c, tip)
    else stroke(p, 0, -64, w, -90, w, -20, 18, pal[1])
  } else if (wave) surge(p, w, near, far, t)
  else if (rupture) shards(p, w, near, far, t, pal, { id: c.id, effect: e, core })
  else if (e === 'fire' || e === 'brand') fire(p, w, near, far, t)
  else if (sweep || e === 'rise' || e === 'spring' || e === 'evade') blade(p, w, near, far, t, pal, c, dir)
  else if (e === 'stars' || e === 'dream' || e === 'chorus') shower(p, w, near, far, t, pal, c)
  else vortex(p, w, near, far, t, pal, c)
}
// Draw on the floor, independent of the caster's jump and the sprite zoom.
// The outside ripples stay at full reach while the inner wake travels.
function ultimateWake(p, c, X, floor, k, pal) {
  const ctx = p.c, t = c.charge
  const origin = X(c.x), base = floor(c.z)
  const near = (floor(c.top) - base) / k, far = (floor(c.bottom) - base) / k
  const tint = pal[1], rim = pal[2]
  const glow = p.gradient(0, near, 0, far, tint + '66', tint + '4a')
  glow.addColorStop(0.46, pal[0] + '30')
  glow.addColorStop(0.55, rim + '42')
  for (const dir of [-1, 1]) {
    const w = Math.abs(X(dir < 0 ? c.left : c.right) - origin) / k
    if (w < 1) continue
    ctx.save()
    ctx.scale(dir, 1)
    const run = c.front && c.dir === dir
    const edge = Math.min(52, w * 0.26)
    // Two banks of light break into foam, embers or ice at their tips.
    p.poly([0, near, w - edge, near, w, near * 0.76, w, far * 0.76, w - edge, far, 0, far], glow)
    for (const d of [near, far]) {
      if (Math.abs(d) < 3) continue
      const wave = d * (0.69 + 0.21 * t)
      stroke(p, 0, d, w * 0.64, d, w, d * 0.8, 14, tint)
      stroke(p, 0, d, w * 0.64, d, w, d * 0.8, 5, light)
      stroke(p, 0, wave, w * 0.55, wave, w, 0, 6, rim)
    }
    if (w < 54) {
      ctx.restore()
      continue
    }
    if (c.core) {
      const reach = Math.min(w, Math.abs(X(c.x + c.core.x) - origin) / k)
      const dz = Math.abs(floor(c.z + c.core.z) - base) / k
      for (const d of [Math.max(-dz, near), Math.min(dz, far)]) {
        if (Math.abs(d) < 3) continue
        p.poly([0, 0, 0, d, reach * 0.8, d * 0.86, reach, 0], '#ffad255c')
        stroke(p, 0, d, reach, d, reach, 0, 12, sun[1])
        stroke(p, 0, d, reach, d, reach, 0, 5, sun[2])
      }
      glint(p, reach, 0, 16 + t * 8, sun[1])
    }
    if (run) {
      // Sliding chevrons indicate travel, including mirrored casts.
      for (let i = 0; i < 3; i++) {
        const x = w * (0.26 + i * 0.26 + 0.21 * t), tail = x - Math.min(41, w * 0.2)
        p.poly([tail, near * 0.64, x, 0, tail, far * 0.64, (tail + x) * 0.5, 0], rim, 2, tint)
      }
    } else {
      const count = Math.min(8, Math.ceil(w / 85))
      for (let j = 0; j < count; j++) {
        const phase = (j * 0.618 + t) % 1
        const x = (w * (j + 0.6)) / count
        const y = (j % 2 ? near : far) * (0.84 - 0.49 * phase)
        if (c.effect === 'meteor') {
          const h = 12 + 29 * phase
          p.poly([x - 12, y, x + 6, y - h, x + 9, y - 7, x + 17, y - h * 0.58, x + 14, y], tint, 2, rim)
        } else if (c.effect === 'tide' || c.effect === 'vortex' || c.effect === 'cyclone') {
          curl(p, x, y, 25, 10 + 9 * phase, 2.9, 3.6 + phase, 7, rim)
        } else {
          stroke(p, x, y, x + 11, y - 9, x, y - 17 - phase * 29, 8, tint)
          glint(p, x, y - 17 - phase * 29, 5 + 5 * t, rim, 0.5 * phase)
        }
      }
    }
    // A rising crescent at the outer limit, also visible from a low camera.
    stroke(p, w - edge, near, w + edge, 0, w - edge, far, 17, tint)
    stroke(p, w - edge, near, w + edge, 0, w - edge, far, 6, light)
    glint(p, w, (near + far) * 0.25, 12 + 9 * t, rim)
    ctx.restore()
  }
}
export function skillEffects(p, g, X, floor, k, lift, front = false) {
  const ctx = p.c
  for (const c of g.cues) {
    const active = c.charge === null
    if (!front && !active && c.key === 'ult' && c.left != null) {
      ctx.save()
      ctx.translate(X(c.x), floor(c.z))
      ctx.scale(k, k)
      ctx.globalAlpha *= (0.69 + 0.31 * c.charge) * (g.cues.length > 2 ? 0.73 : 1)
      ultimateWake(p, c, X, floor, k, palettes[c.id])
      ctx.restore()
    }
    // Hand sparks sit in front. Summon light stays behind the new actor.
    const spark = !active || c.flight
    if ((spark && !front) || (!spark && c.summon && front)) continue
    const pal = palettes[c.id],
      x = X(c.x),
      base = floor(c.z)
    const age = g.tick - c.tick,
      t = active ? age / c.life : c.charge
    ctx.save()
    ctx.translate(x, base - c.altitude * lift)
    ctx.scale(k, k)
    ctx.globalAlpha *=
      (active ? Math.min(1, (1 - t) * 1.55) : 0.52 + 0.46 * t) *
      (g.cues.length > 3 && c.slot !== (g.me ?? 0) ? 0.64 : 1)
    if ((!active && c.effect !== 'exposure') || c.flight || c.summon) {
      if (!active) charge(p, c, t, pal)
      else if (c.summon) {
        for (let i = 0; i < 4; i++) curl(p, 0, -20 - i * 38, 72 - t * 25, 29, i + t * 6, 4, 13, pal[2])
      } else glint(p, 0, c.effect === 'snowball' ? -30 : -79, 35 * (1 - t), pal[2], t)
    } else {
      const near = (floor(c.top) - base) / k,
        far = (floor(c.bottom) - base) / k
      const core = c.core
        ? { width: Math.abs(X(c.x + c.core.x) - x) / k, depth: Math.abs(floor(c.z + c.core.z) - base) / k }
        : null
      const tip = c.tip == null ? null : Math.abs(X(c.tip) - x) / k
      for (const dir of [-1, 1]) {
        const w = ((X(dir === 1 ? c.right : c.left) - x) * dir) / k
        if (w < 1) continue
        ctx.save()
        ctx.scale(dir, 1)
        renderSide(p, c, dir, w, near, far, t, pal, core, tip, front)
        ctx.restore()
      }
    }
    ctx.restore()
  }
}
export function resonance(p, field, x, y, rx, ry, k) {
  if (field.kind === 'brand') {
    const t = field.phase
    for (let i = 0; i < 11; i++) {
      const a = (i * 6.28) / 11,
        u = x + rx * Math.cos(a),
        v = y + ry * Math.sin(a)
      const h = k * (26 + 62 * (1 - t) ** 2 + 14 * Math.sin(a * 5 + t * 4))
      stroke(p, u - 10 * k, v, u + 19 * k, v - h * 0.39, u, v - h, 24 * k, flame[1])
      stroke(p, u - 10 * k, v, u + 14 * k, v - h * 0.3, u, v - h * 0.75, 11 * k, light)
    }
    for (let i = 0; i < field.left; i++)
      glint(p, x + (i - (field.left - 1) * 0.5) * 27 * k, y - ry, 12 * k, sun[1], t)
    return
  }
  const moon = field.kind === 'moon',
    col = moon ? leaf : sun
  const a = field.phase * Math.PI * 2,
    v = 0.24 + 0.76 * field.phase
  for (let j = 0; j < 3; j++) {
    const rot = a + j * 2.094
    curl(p, x, y, rx, ry, rot, 1.74, 15 * k, col[1])
    curl(p, x, y, rx, ry, rot, 1.74, 6 * k, light)
    curl(p, x, y, rx * v, ry * v, -rot, 1.84, 9 * k, col[2])
    if (j < field.left) {
      const u = x + rx * 0.75 * Math.cos(rot),
        h = y + ry * 0.72 * Math.sin(rot) - 12 * k
      if (moon) curl(p, u, h, 17 * k, 17 * k, rot, 3.65, 10 * k, light)
      else glint(p, u, h, 14 * k, col[1], rot)
    }
  }
}
export function comet(p, s, x, y, px, depth, lift, zoom, team) {
  const radius = s.radius * px
  const color = s.perfect ? '#ffb724' : s.reflected ? team : palettes[s.id][1]
  const edge = s.reflected ? light : palettes[s.id][2]
  // A deflection clears the old path. Show its new owner immediately,
  // even on the first frame and for special bodies with a custom renderer.
  if (s.reflected) {
    const r = radius * (s.perfect ? 1.56 : 1.29)
    const angle = s.dir > 0 ? 0 : Math.PI
    for (const side of [-1, 1]) {
      curl(p, x, y, r * 1.16, r, angle, side * 2.56, r * 0.35, color)
      curl(p, x, y, r * 1.16, r, angle, side * 2.56, r * 0.13, light)
      stroke(
        p,
        x - s.dir * r * 2.7,
        y + side * r * 1.34,
        x - s.dir * r * 0.6,
        y + side * r,
        x + s.dir * r * 0.62,
        y + side * r * 0.57,
        r * 0.19,
        color,
      )
    }
    if (s.perfect) glint(p, x + s.dir * r, y, r * 0.48, light)
  }
  const trail = s.trail
  if (!trail || trail.length < 2) return
  const Y = (a) => y + (a.z - s.z) * depth - (a.y - s.y) * lift
  const first = trail[0],
    mid = trail[trail.length >> 1],
    start = x + (first.x - s.x) * px
  const bend = x + (mid.x - s.x) * px
  const grad = p.gradient(start, Y(first), x, y, color + '00', color)
  grad.addColorStop(0.7, color + 'da')
  stroke(p, start, Y(first), bend, Y(mid), x, y, radius * 1.8, grad)
  for (let i = -1; i <= 1; i++) {
    const off = i * radius
    stroke(
      p,
      start,
      Y(first) + off * 0.28,
      bend,
      Y(mid) + off * 1.18,
      x,
      y + off * 0.45,
      i ? 3 * zoom : radius * 0.61,
      i ? edge : light,
    )
  }
}
