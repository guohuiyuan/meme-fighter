import { audioButtons } from './menu.js'
import { levels } from './progress.js'
import { frames } from './atlas.js'
import { stage } from './stage.js'
import { arts, mana } from './arts.js'
import { attackBox, hurtBox, projectileBox } from './volumes.js'
import { ink, gold, white, blue, pink, pen, button, region } from './paint.js'
import { roster, clamp } from './combat.js'
import { drawFighter, head } from './rig.js'
const teams = ['#24bcff', '#ff4761', '#78eb60', '#c769ff']
const shadow = '#211d36'
function oval(p, x, y, w, h, col, stroke = 0, edge = white) {
  p.c.save()
  p.c.translate(x, y)
  p.c.scale(1, h / w)
  p.disc(0, 0, w, col, stroke, edge)
  p.c.restore()
}
function drawEffect(p, e, x, y, k) {
  const { c, burst, line, disc, poly, txt } = p,
    life = 1 - e.ttl / e.dur
  if (life < 0) return
  const col = roster[e.source ?? e.id].color,
    dark = roster[e.id].ink
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  c.globalAlpha = clamp(3 * (1 - life), 0, 1)
  if (e.kind === 'shatter' || e.kind === 'reflect') {
    const rebound = e.kind === 'reflect',
      flash = 1 - life
    const color = rebound ? '#82f9ff' : '#ff764b'
    c.save()
    c.scale(e.dir, 1)
    const r = 25 + Math.sqrt(life) * 75
    if (rebound) {
      for (let j = 0; j < 2; j++) {
        c.save()
        c.scale(0.4, 1)
        disc(0, 0, r * (1 - j * 0.32), '#9efbff22', 6 * flash + 1, j ? white : color)
        c.restore()
      }
      for (let j = -2; j <= 2; j++) line(0, j * 7, flash * 118, j * 21, j % 2 ? white : color, flash * 6 + 1)
    } else {
      for (let j = 0; j < 9; j++) {
        const a = j * 2.4
        const dx = Math.cos(a) * r,
          dy = Math.sin(a) * r + life * life * 94
        poly(
          [dx, dy, dx + flash * 18, dy - flash * 16, dx - 6, dy - flash * (27 + j)],
          j % 2 ? '#62eaff' : white,
          1.5,
          '#2586d8',
        )
      }
    }
    burst(0, 0, flash ** 3 * 74, color, 9, 0.29)
    burst(0, 0, flash ** 4 * 51, white, 7, 0.3)
    c.restore()
    txt(e.text, -e.dir * 64, -48 - life * 58, 34, rebound ? blue : gold, 7, 0.16)
  } else if (e.kind === 'dust') {
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * (5 + life * 16)
      oval(p, dx, -life * (9 + (i % 2) * 13), 5 + life * 7, 4 + life * 5, '#ffebb390')
    }
  } else if (['ring', 'cut', 'sweep'].includes(e.kind)) {
    const r = (0.25 + 0.75 * Math.sqrt(life)) * e.radius
    c.scale(e.dir, 1)
    if (e.kind === 'cut') {
      for (let j = -1; j <= 1; j++) {
        const y = -80 + 26 * j
        poly([r * 0.17, y + 14, r, y - 20, r * 0.43, y + 23], col, 2, white)
      }
    } else {
      const sweep = e.kind === 'sweep'
      oval(p, 0, -25, r, 0.27 * r, dark + '27', 5, col)
      oval(p, 0, -25, r * 0.9, 0.24 * r, '#ffffff09', 2, white)
      for (let j = 0; j < 10; j++) {
        const a = j * 0.628 + life * 3
        burst(r * Math.cos(a), -25 + 0.27 * r * Math.sin(a) - (sweep ? 0 : life * 70), 12, col, 4, 0.23)
      }
    }
  } else if (e.kind === 'pages') {
    for (let j = 0; j < 7; j++) {
      const a = j * 0.898 + life * 2.4
      c.save()
      c.translate(Math.cos(a) * (48 + life * 125), -78 + Math.sin(a) * 65 - life * 87)
      c.rotate(a * 0.6)
      p.rect(-14, -19, 28, 38, '#ec712a')
      p.rect(-12, -17, 24, 34, '#fff5ce')
      for (let k = 0; k < 3; k++) line(-8, -10 + 6 * k, 8, -10 + 6 * k, '#b4573b', 2)
      c.restore()
    }
  } else if (e.kind === 'star') {
    const r = 79 * Math.sin(life * Math.PI)
    c.translate(0, -93)
    c.rotate(life * 1.4)
    burst(0, 0, r, '#694add', 6, 0.34)
    burst(0, 0, 0.8 * r, '#a1ffe5', 6, 0.34)
    burst(0, 0, 0.58 * r, white, 6, 0.34)
  } else if (e.kind === 'moon') {
    const r = 140 + 135 * (1 - life)
    c.translate(0, -93)
    disc(0, 0, r, '#2c103883', 4, '#fbc15e')
    c.rotate(life * 3)
    for (let j = 0; j < 12; j++) {
      c.rotate(Math.PI / 6)
      burst(r, 0, 13, gold, 4, 0.34)
      line(r * 0.67, 0, r - 20, 0, '#ff6686', 3)
    }
  } else if (e.kind === 'spin') {
    c.translate(0, -74)
    c.scale(1, 0.38)
    const r = 106 + Math.sin(life * Math.PI) * 98
    for (let j = 0; j < 2; j++) {
      const xy = []
      c.rotate(Math.PI + (j ? 0 : life * 8))
      for (let n = 0; n <= 22; n++) xy.push(Math.cos(n * 0.128) * r, Math.sin(n * 0.128) * r)
      for (let n = 22; n >= 0; n--)
        xy.push(Math.cos(n * 0.128) * (r - n * 1.65), Math.sin(n * 0.128) * (r - n * 1.65))
      poly(xy, '#651843da', 5, '#ffd26a')
    }
  } else if (e.kind === 'eclipse') {
    const r = 116 * Math.sin(Math.sqrt(life) * Math.PI)
    c.translate(0, -75)
    for (const sign of [-1, 1]) {
      c.scale(1, sign)
      poly([-r, -r * 0.85, r * 0.1, -16, r, r * 0.85, -r * 0.05, 14], '#ad1742', 4, col)
      line(-r, -r * 0.85, r, r * 0.85, '#fff5ed', 3)
    }
  } else if (e.kind === 'tide') {
    const h = Math.sin(Math.sqrt(life) * Math.PI) * 226
    c.scale(e.dir, 1)
    for (let i = 0; i < 3; i++) {
      c.translate(14, 0)
      const H = h * (1 - i * 0.2)
      poly(
        [
          -92,
          0,
          -50,
          -H * 0.38,
          -41,
          -H * 0.75,
          -13,
          -H * 0.94,
          29,
          -H,
          62,
          -H * 0.79,
          22,
          -H * 0.81,
          6,
          -H * 0.67,
          4,
          -H * 0.37,
          33,
          0,
        ],
        ['#0657ccd0', '#1eaef6cc', '#46ecffbf'][i],
        3,
        white,
      )
    }
    for (let i = 0; i < 8; i++)
      disc(i * 17 - 81, -h - 22 * Math.sin(i * 1.7), 3 + (i % 4), '#b9fffd', 2, white)
  } else if (e.kind === 'wave' || e.kind === 'quake') {
    const r = 32 + life * 125
    oval(p, 0, 0, r, r * 0.32, '#ffffff29', 9, col)
    for (let i = -3; i <= 3; i++) {
      const dx = i * r * 0.38
      poly(
        [dx - 15, 0, dx + e.dir * 38, -Math.sin(life * Math.PI) * (65 + (i % 2) * 34), dx + 13, -7],
        col,
        3,
        white,
      )
    }
  } else if (e.kind === 'wall' || e.kind === 'crash') {
    c.scale(1, e.kind === 'wall' ? 1 : 0.38)
    const r = 28 + Math.sqrt(life) * 125
    disc(0, 0, r, '#ffdd9022', 6 * (1 - life), '#fff4cd')
    for (let i = 0; i < 10; i++) {
      const dx = Math.cos(i * 2.4) * r
      const dy = -Math.sin(life * Math.PI) * (35 + (i % 4) * 30)
      poly([dx, dy, dx * 0.67, dy * 0.23, dx + 11, dy - 21], '#544854', 2, '#ccb282')
    }
  } else if (e.kind === 'hit' || e.kind === 'block') {
    const R = e.big ? 57 : 37,
      guard = e.kind === 'block'
    const accent = guard ? '#38deff' : e.big ? '#ff4721' : '#ff931b'
    c.translate(0, -71)
    c.save()
    c.scale(e.dir, 1)
    if (e.type === 'smash' || e.type === 'rise') c.rotate(-0.85)
    if (e.type === 'dive') c.rotate(0.76)
    const fade = Math.max(0, 1 - life * 2.55)
    if (fade) {
      c.save()
      c.globalAlpha *= fade * 0.93
      if (e.big) {
        c.scale(0.58, 1)
        disc(0, 0, R * (0.76 + life * 2.35), '#ffffff21', 7, '#ffffff')
        c.scale(1 / 0.58, 1)
      }
      const size = R * (0.8 - life)
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI * 0.25 + 0.14
        const d = size * (j === 0 ? 1.92 : j % 2 ? 1 : 0.74)
        const x = Math.cos(a) * d,
          y = Math.sin(a) * d
        poly([-y * 0.14, x * 0.14, x, y, y * 0.14, -x * 0.14], accent, 3, guard ? blue : '#7d2432')
      }
      burst(0, 0, size * 0.81, guard ? blue : gold, 8, 0.25, 0.21)
      burst(0, 0, size * 0.72, white, 6, 0.33, -0.07)
      poly([-size * 0.52, 1, 0, -size * 0.16, size * 1.55, size * 0.18, 0, size * 0.18], white)
      c.restore()
    }
    for (let j = 0; j < (e.big ? 16 : 8); j++) {
      const a = Math.sin(j * 7.7 + e.i) * 1.36 + (j % 5 ? 0 : Math.PI)
      const d = R * (0.17 + Math.sqrt(life) * (1.28 + (j % 4) * 0.62))
      const dx = Math.cos(a) * d,
        dy = Math.sin(a) * d
      const fall = life * life * 83
      line(
        dx * 0.73,
        dy * 0.73 + fall,
        dx,
        dy + fall,
        j % 2 ? white : guard ? blue : gold,
        4 * (1 - life) + 1,
      )
    }
    c.restore()
    txt(
      e.text,
      e.dir * (57 + life * 44),
      -106 - Math.sin(life * 2.55) * 46,
      e.big ? 36 : 26,
      e.big ? gold : white,
      6,
      0.11,
    )
  } else if (e.kind === 'call') {
    txt(e.text, e.dir * 56, -167 - life * 39, 24, gold, 5, 0.1)
  } else if (e.kind === 'trail') {
    for (let i = 0; i < 5; i++)
      line(-e.dir * 69, -31 - i * 18, 24 * e.dir, -42 - i * 18, i % 2 ? col : white, 3)
  }
  c.restore()
}
function mark(p, f, x, y, k, g) {
  const { disc, txt, poly, rect, bar } = p,
    col = teams[f.team]
  const troop = f.role === 'guard' || f.role === 'heavy'
  const label = g.raid
    ? f.i === 0
      ? '玩家'
      : f.role === 'boss'
        ? '首领'
        : f.team
          ? '敌'
          : '友'
    : g.auto
      ? 'P' + (f.i + 1)
      : f.i
        ? g.local
          ? '2P'
          : 'CPU'
        : '1P'
  const span = troop ? 71 : g.auto ? Math.min(85, 80 * k) : 99
  const top =
    y - (troop ? (f.team ? 112 : 145) : [3, 12, 13].includes(f.id) ? 142 : f.id === 7 ? 155 : 181) * k - 17
  const n = troop || g.auto ? 16 : 20,
    r = Math.max(n, label.length * n * 0.57 + 6)
  poly([x - 10, top + 12, x, top + 24, x + 10, top + 12], col)
  bar(x, top, r * 2, 30, col, 5, 2, white)
  txt(label, x, top - 2, n, white, 2, 0.04, shadow)
  rect(x - span * 0.5 - 2, y + 10, span + 4, troop ? 9 : 18, shadow)
  rect(x - span * 0.5, y + 12, span * (f.hp / f.max), 5, f.team === 1 ? '#ff5050' : '#60f483')
  if (!troop) rect(x - span * 0.5, y + 19, span * (f.energy / 100), 3, f.energy >= 100 ? gold : '#4cccff')
  if (!troop) rect(x - span * 0.5, y + 24, span * (f.stamina / 100), 2, white)
}
function hud(p, h, g, b, x, w, images) {
  const { bar, txt, disc } = p,
    wide = w > b.bottom - b.top
  const y = b.top + 42,
    left = b.left + 4,
    right = b.right - 4
  const width = Math.min((w - 134) * 0.5, 340)
  function badge(f, X, dir) {
    const cx = X + (dir * width) / 2,
      edge = X + dir * 42
    bar(cx, y, width - 16, 66, '#181931dc', 6, 2, '#fff3c9')
    disc(edge, y, 39, shadow, 3, teams[f.team])
    head(p, images, f.id, edge, y, 74, f.flash || f.tumble ? 1 : f.combo >= 3 ? 2 : 0)
    const space = width - 107
    const mx = cx + dir * 32
    if (f.boxes) {
      bar(mx, y + 48, Math.min(space, 146), 25, '#12172ace', 3)
      txt(
        'MP ' + Math.floor(f.mp) + ' / ' + f.maxmp,
        mx,
        y + 47,
        18,
        '#9eeaff',
        1,
        0,
        ink,
        'center',
        space - 5,
      )
    }
    txt(roster[f.id].name, mx, y - 17, 21, white, 0, 0.06, ink, 'center', space)
    for (let j = 0; j < 3; j++) {
      const fraction = j === 2 ? f.stamina / 100 : j ? f.energy / 100 : f.hp / f.max
      bar(mx, y + 2 + j * 11, space, j ? 6 : 10, '#494969', 1)
      if (!j && f.damageTrail > f.hp) {
        const pct = f.damageTrail / f.max
        bar(mx - (dir * space * (1 - pct)) / 2, y + 2, space * pct, 10, '#ff5134', 1)
      }
      if (fraction)
        bar(
          mx - (dir * space * (1 - fraction)) / 2,
          y + 2 + j * 11,
          space * fraction,
          j ? 6 : 10,
          j === 2 ? white : j ? (f.energy >= 100 ? gold : '#33caff') : '#77ee8a',
          1,
        )
    }
  }
  badge(g.fighters[0], left, 1)
  if (!g.raid) badge(g.fighters[1], right, -1)
  else {
    const count = g.fighters.filter((f) => f.hp && f.team).length
    const xx = right - width / 2
    bar(xx, y, width - 14, 68, '#181931dc', 7, 2, '#fff3c9')
    txt('第 ' + g.wave + ' / 3 波', xx, y - 16, 25, gold, 0, 0.09)
    txt(
      '余敌 ' + count + '   击倒 ' + g.fighters[0].kills,
      xx,
      y + 13,
      20,
      white,
      0,
      0,
      ink,
      'center',
      width - 30,
    )
  }
  disc(x, y, 42, '#191a36db', 3, gold)
  txt(Math.ceil(g.time), x, y - 3, 38, g.time > 10 ? white : pink, 0, 0.09)
  const pause = region('pause', wide ? right - 46 : x, wide ? y + 92 : y + 105, 88)
  disc(pause.x, pause.y, 31, '#1c2232aa', 3, white)
  p.icon('pause', pause.x, pause.y, 28, white)
  const player = g.fighters[0]
  if (g.auto) {
    const dy = wide ? y + 94 : y + 184
    bar(x, dy, Math.min(w - 36, 563), 47, '#15162ace', 7)
    txt(
      g.fighters.map((f, i) => 'P' + (i + 1) + ' × ' + f.kills).join('     '),
      x,
      dy,
      23,
      white,
      0,
      0.04,
      ink,
      'center',
      w - 48,
    )
  } else if (player.streak && player.combo > 1) {
    txt(player.combo + ' 连击!', left + 95, y + 93, 43, gold, 7, 0.18)
  }
  const call = g.fx.find((e) => e.kind === 'banner')
  if (call) {
    const bannerY = y + (wide && !g.auto ? 89 : 167)
    bar(x, bannerY, 350, 55, shadow, 24)
    txt(call.text, x, bannerY - 2, 37, roster[call.id].color, 0, 0.16)
  } else if (g.raid && g.wait) {
    txt('向前推进  >>', x, y + 158, 36, gold, 6, 0.13)
  }
  return pause
}
function controls(p, b, wide, f, stick, held) {
  const { disc, icon, txt, line, poly, c } = p
  const bw = b.right - b.left,
    bh = b.bottom - b.top
  const scale = Math.min(1, wide ? bh / 590 : bw / 641)
  const R = wide ? 104 * scale : 94 * scale
  const sy = b.bottom - (wide ? 165 : 164) * scale
  const joy = region('joy', b.left + R + 12, sy, 2 * R)
  joy.circle = true
  const zones = [joy]
  disc(joy.x, joy.y, R, '#31223b44', 3, '#fffbdeab')
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(joy.x, joy.y)
    c.rotate((i * Math.PI) / 2)
    poly([-9, -R + 23, 0, -R + 10, 9, -R + 23], '#ffffffca')
    c.restore()
  }
  disc(joy.x + stick.x * 0.5 * R, joy.y + stick.y * 0.5 * R, R * 0.41, '#f3e5ccba', 3, '#51304c85')
  const X = b.right - 65 * scale
  const list = [
    ['attack', -108, 0, 63, '攻击', '#bb301dd5', 'fist'],
    ['jump', 0, 63, 53, '跳', '#38478bcc', 'jump'],
    ['guard', 0, -63, 53, '防', '#238764ce', 'guard'],
    ['skill', -225, 3, 52, '技能', '#147fcddf', 'bolt'],
    ['dash', -170, 104, 45, f.roll ? '连滚' : '闪', '#622d8acc', 'dash'],
    ['ult', -159, -113, 51, '必杀', '#d88a0bee', 'bolt'],
  ]
  const book = f.boxes ? arts[f.id] : []
  const extras = { lift: [-277, -94], slam: [-58, -179] }
  for (const entry of book)
    if (extras[entry.key]) list.push([entry.key, ...extras[entry.key], 44, entry.label, '#3157aadd', 'bolt'])
  for (const [key, ox, oy, base, label, bg, ic] of list) {
    const x = X + ox * scale,
      y = sy + oy * scale,
      r = Math.max(42, base * scale)
    const art = book.find((a) => a.key === key)
    const cool = f.boxes ? 0 : key === 'skill' ? f.cool : key === 'dash' ? f.dashCD : 0
    const charging = !f.boxes && key === 'ult' && f.energy < 100
    const lack = art
      ? f.mp < art.mp
        ? 'MP'
        : ''
      : key === 'skill' && f.energy < 20
        ? 'MP'
        : (key === 'dash' && (f.boxes ? f.y > 0 && f.sp < 8 : f.stamina < 21)) ||
            (key === 'jump' && (f.boxes ? f.sp < 8 : f.stamina < 14)) ||
            (key === 'guard' && !f.boxes && f.stamina < 6)
          ? 'SP'
          : ''
    const dark = cool || charging || lack
    const z = region(key, x, y, Math.max(88, 2 * r))
    z.circle = true
    zones.push(z)
    const radius = r - (held[key] ? 5 : 0)
    disc(x, y, radius, '#1b193989', 3, '#ffefbfaa')
    disc(x, y, radius - 5, dark ? '#1d284089' : bg, 2, dark ? '#cebfb8' : '#fff0b9')
    const Y = y - radius * 0.22,
      sz = radius * 0.59
    if (art) txt(art.mp, x, Y, radius * 0.5, lack ? '#ff928e' : '#9debff', 3)
    else if (dark)
      txt(lack || (charging ? Math.floor(f.energy) + '%' : cool.toFixed(1)), x, Y, radius * 0.46, white, 2)
    else if (ic === 'jump') {
      line(x, Y + 12, x, Y - 10, white, 5)
      line(x - 11, Y - 1, x, Y - 12, white, 5)
      line(x + 11, Y - 1, x, Y - 12, white, 5)
    } else if (ic === 'guard')
      poly([x - 12, Y - 9, x, Y - 13, x + 12, Y - 9, x + 9, Y + 5, x, Y + 13, x - 9, Y + 5], white)
    else if (ic === 'dash')
      for (const d of [-7, 5]) poly([x + d - 6, Y - 11, x + d + 6, Y, x + d - 6, Y + 11, x + d - 1, Y], white)
    else icon(ic, x, Y, sz, white)
    txt(art?.label || label, x, y + radius * 0.37, radius * 0.36, white, 2)
  }
  return zones
}
export function arena(h, g, images, t, stick, held) {
  const p = pen(h),
    { c, disc, line, txt } = p,
    b = h.box,
    w = b.right - b.left,
    bh = b.bottom - b.top
  const wide = w > bh * 1.13,
    cx = (b.left + b.right) / 2
  const duel = g.fighters.length === 2
  const view = g.raid ? (wide ? Math.min(1530, (1140 * w) / 1280 + 116) : 784) : g.view
  const base = wide ? Math.min(1.1, bh / 682) : Math.min(1.14, bh / 1040)
  const mid = b.top + bh * (wide ? (duel ? 0.63 : 0.595) : 0.532)
  const pitch = wide ? 0.56 : 0.96
  const ceiling = Math.min(...g.fighters.map((f) => (mid - b.top - 86) / (190 + f.y - pitch * f.z)))
  const positions = g.fighters.map((f) => f.x)
  const lo = Math.min(...positions),
    hi = Math.max(...positions)
  const crowdScale = w / Math.max(view, hi - lo + 176)
  const zoom = duel
    ? Math.min(
        wide ? base * 1.32 : base * 1.17,
        w / (Math.abs(g.fighters[0].x - g.fighters[1].x) + 182),
        (base * 1010) / view,
        ceiling,
      )
    : Math.min(ceiling, base, g.auto ? crowdScale * 1.21 : base)
  const px = duel ? zoom : g.auto ? Math.min(crowdScale, base * 1.28) : w / view
  const half = w / px / 2
  const cam = g.raid
    ? clamp(g.cam, view * 0.46, g.width - view * 0.19)
    : duel
      ? clamp(
          g.cam,
          Math.max(g.fighters[0].x, g.fighters[1].x) - half + 85,
          Math.min(g.fighters[0].x, g.fighters[1].x) + half - 85,
        )
      : clamp(g.cam, hi - half + 87, lo + half - 87)
  const X = (x) => cx + (x - cam) * px
  const depth = px * pitch
  const floor = (z) => mid + z * depth
  const lift = duel ? zoom : wide ? zoom * 0.82 : zoom
  c.save()
  if (g.shake) {
    const phase = g.elapsed * 185
    c.translate(g.kick * Math.cos(phase) * g.shake, Math.sin(phase * 1.27) * g.shake * 0.53)
  }
  if (g.punch) {
    c.translate(cx, mid)
    c.scale(1 + g.punch * 0.058, 1 + g.punch * 0.058)
    c.translate(-cx, -mid)
  }
  stage(p, h.w, h.h, { cx, mid, cam, px, depth, width: g.width }, g.elapsed)
  if (g.punch) p.rect(-30, -30, h.w + 60, h.h + 60, 'rgba(26,12,54,' + g.punch * 0.28 + ')')
  const actors = g.fighters.filter((f) => f.hp || f.down < 1.05).sort((a, b) => a.z - b.z)
  const hero = g.fighters[0]
  const heroY = floor(hero.z) - hero.y * lift
  for (const f of actors) {
    const x = X(f.x),
      y = floor(f.z)
    if (x < -165 || x > h.w + 165) continue
    oval(p, x, y, 48 * zoom, 10 * zoom, '#5b2d355e')
    if (f.i === 0 && !g.auto) oval(p, x, y, 48 * zoom, 12 * zoom, '#38d6ff21', 6, '#ebffff')
  }
  for (const e of g.fx)
    if (e.kind === 'dust' || e.kind === 'trail') drawEffect(p, e, X(e.x), floor(e.z) - e.y * lift, zoom)
  for (const f of actors) {
    const x = X(f.x),
      y = floor(f.z) - f.y * lift
    if (x < -165 || x > h.w + 165) continue
    const k = zoom * (1 + f.z * 0.00048) * (f.role === 'boss' ? 1.16 : f.role === 'heavy' ? 1.22 : 1)
    const hidesHero =
      !g.auto &&
      f.i !== 0 &&
      f.z >= hero.z &&
      Math.abs(x - X(hero.x)) < 68 * zoom &&
      Math.abs(y - heroY) < 125 * zoom
    if (hidesHero) {
      c.save()
      c.globalAlpha = 0.77
    }
    drawFighter(p, f, images, x, y, k, t)
    if ((!duel || (!f.flash && f.caught == null)) && f.hp && !f.fallen && !f.tumble && f.i !== 0)
      mark(p, f, x, y, k, g)
    if (hidesHero) c.restore()
  }
  if ((!duel || !hero.flash) && hero.hp && !hero.fallen && !hero.tumble)
    mark(p, hero, X(hero.x), floor(hero.z) - hero.y * lift, zoom * (1 + hero.z * 0.00048), g)
  for (const s of g.shots)
    if (s.delay <= 0) {
      const x = X(s.x),
        y = floor(s.z) - (s.y - 76) * lift - 76 * zoom
      if (s.arc) {
        c.save()
        c.translate(x, y)
        c.scale(s.dir * zoom, zoom)
        c.globalAlpha = Math.min(1, s.life * 6)
        for (let i = 0; i < 9; i++) {
          const dy = i * 15 - 60,
            xx = 25 - dy * dy * 0.009
          line(xx - 98 - (i % 3) * 15, dy * 1.25, xx, dy, roster[s.id].color, 2 + (i % 4))
        }
        for (let j = 0; j < 2; j++) {
          const points = []
          for (let i = -10; i <= 10; i++) points.push(46 - i * i * 0.77 - j * 28, i * 8)
          for (let i = 10; i >= -10; i--) points.push(13 - i * i * 0.44 - j * 28, i * 8)
          p.poly(points, j ? roster[s.id].ink : roster[s.id].color, 4, white)
          c.globalAlpha *= 0.58
        }
        c.restore()
        continue
      }
      for (let i = 4; i > 0; i--)
        line(x - s.dir * 11 * (i - 1), y, x - s.dir * 11 * i, y, roster[s.id].ink, 28 - i * 5)
      if (s.reflected) {
        for (const offset of [-1, 1])
          line(x - s.dir * 64, y + offset * 19, x + s.dir * 12, y + offset * 8, white, 3)
        disc(x, y, 27, '#7bffff50', 4, '#66ffff')
      }
      disc(x, y, 22, roster[s.id].color, 4, white)
      if (s.art) p.burst(x, y, 18, roster[s.id].ink, s.art === 'ice' ? 6 : s.art === 'return' ? 3 : 4, 0.45)
      else txt(s.id === 2 ? '?' : 'Z', x, y, 27, ink)
    }
  for (const e of g.fx)
    if (e.kind === 'link') {
      const target = g.fighters[e.other]
      const ax = X(e.x),
        ay = floor(e.z) - e.y * lift - 76 * zoom,
        bx = X(target.x),
        by = floor(target.z) - target.y * lift - 76 * zoom
      line(ax, ay, bx, by, '#824aea', 8)
      line(ax, ay, bx, by, '#caff78', 4)
    } else if (!['dust', 'trail', 'banner'].includes(e.kind))
      drawEffect(p, e, X(e.x), floor(e.z) - e.y * lift, zoom)
  if (g.debug) {
    const box = (a, color) => {
      if (!a) return
      const x = X(a.left),
        w = X(a.right) - x,
        y = floor(a.z) - a.top * lift,
        height = (a.top - a.bottom) * lift
      p.rect(x, y, w, height, color + '29')
      c.strokeStyle = color
      c.lineWidth = 3
      c.strokeRect(x, y, w, height)
      p.rect(x, floor(a.z - a.depth), w, floor(a.z + a.depth) - floor(a.z - a.depth), color + '4a')
    }
    for (const f of actors) {
      box(f.boxes ? f.boxes.body : hurtBox(f), '#28fbff')
      box(f.boxes ? f.boxes.attack : attackBox(f), '#ff2545')
      if (f.move) txt(f.move.name.toUpperCase() + ' ' + f.move.frame, X(f.x), floor(f.z) + 56, 22, white, 5)
    }
    for (const s of g.shots) if (s.delay <= 0) box(s.box ?? projectileBox(s), '#ffd400')
    txt(
      'F ' + g.tick + '    F3 ' + (g.inspection ? 'PLAY' : 'PAUSE') + '    F4 STEP',
      cx,
      b.top + bh * 0.235,
      22,
      white,
      6,
    )
  }
  c.restore()
  if (g.raid) {
    for (const side of [-1, 1]) {
      const count = actors.filter((f) => f.hp && f.team === 1 && (X(f.x) - cx) * side > w * 0.5).length
      if (count)
        txt(side === 1 ? count + ' >' : '< ' + count, cx + side * (w * 0.5 - 31), mid - 84, 28, pink, 4)
    }
  }
  const pause = hud(p, h, g, b, cx, w, images)
  if (g.auto) return [pause]
  const help = region('help', pause.x + (wide ? -90 : 93), pause.y, 84)
  disc(help.x, help.y, 31, '#1c2232aa', 3, white)
  txt('招', help.x, help.y - 2, 29, white)
  return g.local ? [pause, help] : [pause, help, ...controls(p, b, wide, g.fighters[0], stick, held)]
}
function moveList(p, h, state, images) {
  const b = h.box,
    w = b.right - b.left,
    H = b.bottom - b.top,
    x = (b.right + b.left) / 2,
    wide = w > H * 1.15
  const id = state.first,
    r = roster[id],
    { txt, bar } = p
  const width = Math.min(w * 0.96, wide ? 1300 : 805)
  const left = x - width * 0.5,
    top = b.top + H * 0.04,
    side = wide ? width * 0.32 : 0
  const cx = x + side * 0.5,
    W = width - side
  const headerY = top + H * (wide ? 0.079 : 0.125)
  if (wide) {
    const ht = Math.min(H * 0.83, side * 1.3)
    bar(left + side * 0.48, b.top + H * 0.46, side * 0.86, H * 0.75, r.ink, 22, 4, r.color)
    const atlas = images['pose' + id + '.png']
    if (atlas) {
      const [sx, sy, sw, sh] = frames[id][0],
        k = Math.min((ht * 0.9) / sh, (side * 0.84) / sw)
      p.c.drawImage(
        atlas,
        sx,
        sy,
        sw,
        sh,
        left + side * 0.48 - sw * k * 0.5,
        b.top + H * 0.79 - sh * k,
        sw * k,
        sh * k,
      )
    }
    bar(left + side * 0.44, b.top + H * 0.816, side * 0.9, 61, ink, 9, 3, r.color)
    txt(r.name, left + side * 0.44, b.top + H * 0.809, 38, white, 0, 0.09)
  } else {
    head(p, images, id, x - 124, b.top + H * 0.068, 89)
    txt(r.name, x + 42, b.top + H * 0.068, 49, white, 0, 0.09)
  }
  txt('出招表', cx, headerY, Math.min(66, H * 0.089), gold, 5, 0.14)
  txt(
    r.trait,
    cx,
    headerY + Math.min(69, H * 0.093),
    Math.min(29, H * 0.046),
    r.color,
    0,
    0.03,
    ink,
    'center',
    W * 0.95,
  )
  const legacy = state.battle?.raid
  const data = !legacy
    ? arts[id].map((a) => [
        a.command + (h.platform === 'toy' ? ' / ' + a.p1 : ''),
        a.name + (a.reflect >= 3 ? ' · 强反' : a.reflect ? ' · 反弹' : a.pressure > 180 ? ' · 破防' : ''),
        a.mp + ' MP',
      ])
    : [
        ['防 + 左右 + 攻', r.skill, '20 MP'],
        ['防 + 跳', r.ult, '100 MP'],
        ['防 + 上 / 下 + 攻', '腾空击 / 震地', '25 MP'],
        ['二连后防 + 攻', '背摔', '14 SP'],
        ['击飞时按跳', '受身', '24 SP'],
      ]
  if (!legacy && data.length < 5) data.push(['踉跄后靠近', '抓住对手', '前 + 攻投掷'])
  if (!legacy && data.length < 5) data.push(['击飞时按跳', '受身', '18 SP'])
  const gap = H * (wide ? 0.084 : 0.083)
  for (let i = 0; i < data.length; i++) {
    const [input, action, cost] = data[i],
      y = b.top + H * (wide ? 0.312 : 0.306) + i * gap
    const n = Math.min(W * 0.044, gap * 0.56, 36)
    bar(
      cx,
      y,
      W * 0.976,
      gap * 0.84,
      i === 0 ? r.ink : i === 1 ? '#572676' : '#302d50',
      6,
      2,
      i < 2 ? r.color : '#514e69',
    )
    txt(input, cx - W * 0.449, y - 1, n * 0.89, white, 0, 0.02, ink, 'left', W * 0.385)
    txt(action, cx + W * 0.089, y - 2, n, i === 1 ? gold : white, 1, 0.07, ink, 'center', W * 0.332)
    txt(cost, cx + W * 0.44, y - 1, n * 0.78, i < 3 ? '#97faff' : white, 0, 0.04, ink, 'right', W * 0.17)
  }
  const notes = [
    legacy
      ? '双推左右奔跑，跑中接攻 / 跳 / 防  ·  蓝条法力  白条体力'
      : '蓝条 ' +
        mana[id] +
        ' MP   ·   ' +
        (id === 2 ? '追问收招时按攻续射，每发 35 MP' : '破防后补两拳，松开攻并前进抓人，攻投掷'),
  ]
  if (h.platform === 'toy')
    notes.push(
      'WASD 移动   J 攻   K 跳   L 防   O 技能   H 必杀   I 出招表',
      '选角按 Z 双人   方向键移动   Z X C 攻跳防   V 翻滚   B 技能   N 必杀',
    )
  notes.forEach((s, i) =>
    txt(
      s,
      cx,
      b.top + H * (0.711 + i * 0.047),
      Math.min(25, H * 0.036),
      i ? '#d2c9f4' : gold,
      0,
      0,
      ink,
      'center',
      W * 0.98,
    ),
  )
  const z = region(
    'resume',
    cx,
    b.top + H * 0.911,
    Math.min(435, W * 0.77),
    Math.max(88, Math.min(112, H * 0.128)),
  )
  button(p, z, '返回', gold, 'play')
  return [z]
}
export function screen(h, state, images) {
  const p = pen(h),
    { c, txt, bar, rect } = p,
    b = h.box,
    w = b.right - b.left,
    H = b.bottom - b.top,
    cx = (b.left + b.right) / 2
  const g = state.battle,
    result = g?.end,
    help = state.help,
    win = g?.fighters[g.winner],
    stats = g?.auto || g?.local ? win : g?.fighters[0]
  const heading = !result
    ? '暂停'
    : !win
      ? '平局'
      : g.local
        ? (win.i ? '2P' : '1P') + ' 胜出'
        : g.auto
          ? roster[win.id].name + ' 胜出'
          : win.i
            ? '再接再厉'
            : '胜利!'
  rect(0, 0, h.w, h.h, '#120f28')
  for (let j = -h.h; j < h.w + h.h; j += 45) bar(j, h.h / 2, 15, h.h, '#211e40', h.h * 0.25)
  if (help) return moveList(p, h, state, images)
  const y = b.top + H * 0.22
  bar(cx, y, w * 0.94, Math.min(132, H * 0.2), ink, 17)
  txt(heading, cx, y - 6, Math.min(82, H * 0.127), gold, 6, 0.14, ink, 'center', w * 0.91)
  const rows = result
    ? [
        g.raid
          ? '第 ' + g.wave + ' 波   ·   击倒 ' + g.fighters[0].kills + ' 人'
          : g.time <= 0
            ? '时间到'
            : '击倒!',
        '最高连击  ' + (stats?.best || 0) + '     累计伤害  ' + (stats?.damage || 0),
        g.auto
          ? '击倒  ' + (win?.kills || 0) + ' 人   ·   同分比较伤害'
          : g.reward
            ? '电脑 ' +
              levels[g.difficulty] +
              '    积分 +' +
              g.reward.points +
              '    共 ' +
              state.points +
              ' 分'
            : !g.local && !g.raid && !g.debugUsed && !g.participated
              ? '本局未出招，无积分'
              : '剩余时间  ' + Math.ceil(g.time) + ' 秒',
      ]
    : [
        '按住闪连滚    上下换线    左右控制下一滚',
        '双推奔跑    倒地双推翻滚    击飞按跳受身',
        '破防补两拳    松攻前进抓人    迎击反弹光波',
      ]
  rows.forEach((text, i) =>
    txt(
      text,
      cx,
      b.top + H * (0.399 + i * 0.084),
      Math.min(32, H * 0.054),
      white,
      0,
      0.04,
      ink,
      'center',
      w * 0.95,
    ),
  )
  if (g?.reward && state.saveFailed) txt('进度暂存', cx, b.top + H * 0.658, 26, gold)
  const width = Math.min(660, w - 19),
    cy = b.top + H * 0.82
  const z = [region('resume', cx - width * 0.235, cy, width * 0.49, 106)]
  button(p, z[0], result ? '再来一局' : '继续', gold, 'play')
  if (!help) {
    audioButtons(p, b, state, z)
    z.push(region('home', cx + width * 0.27, cy, width * 0.43, 106))
    button(p, z.at(-1), '换人', '#7350e9', 'back')
  }
  return z
}
