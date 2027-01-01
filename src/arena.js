import { keyLabel } from './keymap.js'
import { settingsButton } from './key-settings.js'
import { sigil, impact, skillEffects, resonance, comet, shotBody, demoHint, reachLabel } from './telegraph.js'
import { unitSprite } from './formation.js'
import { units } from './troops.js'
import { audioButtons } from './menu.js'
import { levels } from './progress.js'
import { frames } from './atlas.js'
import { stage } from './stage.js'
import { teamColors as teams, teamNames } from './maps.js'
import { arts, copyLimit } from './arts.js'
import { tips } from './finishers.js'
import { rank } from './models.js'
import { attackBox, hurtBox, projectileBox } from './volumes.js'
import { ink, gold, white, jade, coral, pen, button, region } from './paint.js'
import { roster, clamp } from './combat.js'
import { drawFighter, head } from './rig.js'
import { guidePanel, comboPanel } from './guide.js'
const shadow = '#211a14'
function oval(p, x, y, w, h, col, stroke = 0, edge = white) {
  p.c.save()
  p.c.translate(x, y)
  p.c.scale(1, h / w)
  p.disc(0, 0, w, col, stroke, edge)
  p.c.restore()
}
function drawEffect(p, e, x, y, k, demo) {
  const { c, burst, line, disc, poly, txt } = p,
    life = 1 - e.ttl / e.dur
  if (life < 0) return
  const col = roster[e.source ?? e.id].color
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  c.globalAlpha = clamp(3 * (1 - life), 0, 1)
  if (e.kind === 'spark') {
    burst(0, 0, (e.big ? 42 : 28) * (1 - life * 0.6), e.guard ? jade : gold, 5, 0.32, life)
    burst(0, 0, 15 * (1 - life), white, 4, 0.4)
  } else if (e.kind === 'shatter' || e.kind === 'reflect') {
    const rebound = e.kind === 'reflect',
      flash = 1 - life
    const color = e.perfect ? gold : rebound ? '#bcffcb' : '#ff764b'
    c.save()
    c.scale(e.dir, 1)
    const r = 25 + Math.sqrt(life) * 75
    if (rebound) {
      for (let j = 0; j < 2; j++) {
        c.save()
        c.scale(0.4, 1)
        disc(0, 0, r * (1 - j * 0.32), '#c5ffe222', 6 * flash + 1, j ? white : color)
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
          j % 2 ? '#86f3b6' : white,
          1.5,
          '#29835e',
        )
      }
    }
    burst(0, 0, flash ** 3 * 74, color, 9, 0.29)
    burst(0, 0, flash ** 4 * 51, white, 7, 0.3)
    c.restore()
    txt(e.text, -e.dir * 64, -48 - life * 58, 34, rebound && !e.perfect ? jade : gold, 7, 0.16)
  } else if (e.kind === 'dust') {
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * (5 + life * 16)
      oval(p, dx, -life * (9 + (i % 2) * 13), 5 + life * 7, 4 + life * 5, '#ffebb390')
    }
  } else if (e.kind === 'counter') {
    c.scale(e.dir, 1)
    const r = 45 + 70 * Math.sqrt(life)
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698 + life
      disc(r * Math.cos(a), -72 + r * Math.sin(a), 14 * (1 - life), '#ffc955', 3, white)
    }
    burst(63, -73, 69 * (1 - life), coral, 9, 0.5, life)
    burst(63, -73, 52 * (1 - life), white, 7, 0.35, life)
  } else if (e.kind === 'tea') {
    const y = -128 - life * 68
    for (const dir of [-1, 1]) {
      const x = dir * (41 + life * 28)
      line(x - 11, y + 28, x + 11, y + 28, jade, 6)
      line(x, y + 17, x, y + 39, jade, 6)
    }
    txt(e.text, 0, y, 32, jade, 5)
  } else if (e.kind === 'luna') {
    const r = 65 + life * 34
    c.translate(0, -103)
    c.rotate(-1 + life * 2.4)
    const arc = []
    for (let j = -10; j <= 10; j++) arc.push(r * Math.cos(j * 0.18), r * Math.sin(j * 0.18))
    for (let j = 10; j >= -10; j--)
      arc.push(r * (Math.cos(j * 0.18) - 0.33 * (1 - Math.abs(j) * 0.1)), r * Math.sin(j * 0.18))
    poly(arc, gold, 3, white)
    burst(0, -6, 43 * (1 - life), white, 4, 0.25)
  } else if (e.kind === 'pages') {
    for (let j = 0; j < 5; j++) {
      const a = j * 1.257 + life * 2.4
      c.save()
      c.translate(Math.cos(a) * (48 + life * 125), -78 + Math.sin(a) * 65 - life * 87)
      c.rotate(a * 0.6)
      p.rect(-14, -19, 28, 38, '#ec712a')
      p.rect(-12, -17, 24, 34, '#fff5ce')
      for (let k = 0; k < 3; k++) line(-8, -10 + 6 * k, 8, -10 + 6 * k, '#b4573b', 2)
      c.restore()
    }
  } else if (e.kind === 'blink') {
    const radius = 65 * (1 - life)
    for (const side of [-1, 1]) {
      const sx = side * radius
      line(sx, -16, sx * 0.45, -163, '#ff8d38', 7)
      burst(sx, -80 + side * life * 88, 44 * (1 - life), white, 4, 0.23, 0.25)
    }
  } else if (e.kind === 'flash') {
    burst(0, -115, 156 * (1 - life) ** 3, '#fff3c4', 12, 0.24)
    burst(0, -115, 96 * (1 - life) ** 3, white, 8, 0.35)
  } else if (e.kind === 'focus') {
    const r = 64 + 28 * Math.max(0, 1 - life * 6)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const x = i * r,
          y = -86 + j * (r + 17)
        line(x, y, x - i * 32, y, gold, 6)
        line(x, y, x, y - j * 32, white, 6)
      }
  } else if (e.kind === 'star') {
    const r = 79 * Math.sin(life * Math.PI)
    c.translate(0, -93)
    c.rotate(life * 1.4)
    burst(0, 0, r, '#dd8a28', 6, 0.34)
    burst(0, 0, 0.8 * r, '#a1ffe5', 6, 0.34)
    burst(0, 0, 0.58 * r, white, 6, 0.34)
  } else if (e.kind === 'wall' || e.kind === 'crash') {
    c.scale(1, e.kind === 'wall' ? 1 : 0.38)
    const r = 28 + Math.sqrt(life) * 125
    disc(0, 0, r, '#ffdd9022', 6 * (1 - life), '#fff4cd')
    for (let i = 0; i < 10; i++) {
      const dx = Math.cos(i * 2.4) * r
      const dy = -Math.sin(life * Math.PI) * (35 + (i % 4) * 30)
      poly([dx, dy, dx * 0.67, dy * 0.23, dx + 11, dy - 21], '#504637', 2, '#ccb282')
    }
  } else if (e.kind === 'hit' || e.kind === 'block') {
    const R = e.finisher ? 83 : e.big ? 57 : 37,
      guard = e.kind === 'block'
    const accent = guard ? '#61f28e' : e.big ? '#ff4721' : '#ff931b'
    c.translate(0, -71)
    c.save()
    c.scale(e.dir, 1)
    if (e.type === 'smash' || e.type === 'rise') c.rotate(-0.85)
    if (e.type === 'dive') c.rotate(0.76)
    if (e.finisher || e.spell) impact(p, e, life)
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
        poly([-y * 0.14, x * 0.14, x, y, y * 0.14, -x * 0.14], accent, 3, guard ? jade : '#7d2432')
      }
      burst(0, 0, size * 0.81, guard ? jade : gold, 8, 0.25, 0.21)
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
        j % 2 ? white : guard ? jade : gold,
        4 * (1 - life) + 1,
      )
    }
    c.restore()
    const rise = -106 - Math.sin(life * 2.55) * 46
    if (!e.featured && !demo)
      txt(e.text, e.dir * (57 + life * 44), rise, e.big ? 36 : 26, e.big ? gold : white, 6, 0.11)
  } else if (e.kind === 'call') {
    txt(e.text, e.dir * 56, -167 - life * 39, 24, gold, 5, 0.1)
  } else if (e.kind === 'trail') {
    for (let i = 0; i < 5; i++)
      line(-e.dir * 69, -31 - i * 18, 24 * e.dir, -42 - i * 18, i % 2 ? col : white, 3)
  }
  c.restore()
}
function drawUnit(p, images, f, x, y, k, tier) {
  const { c, bar, rect, disc, poly } = p
  const color = teams[f.team],
    s = units[f.unit].height * k
  const moving = f.tag === 'walk' || f.tag === 'run'
  const attacking = f.action === 'volley'
  const frame = attacking
    ? f.phase === 1
      ? 3
      : f.phase === 0
        ? 2
        : 0
    : moving
      ? 1 + (Math.floor(f.stride) % 2)
      : 0
  const bob = moving ? Math.abs(Math.sin(f.stride * Math.PI)) * s * 0.042 : 0
  if (f.hp && !f.fallen && !f.tumble && !f.stun && !f.guard && !attacking) {
    unitSprite(c, images['troops.png'], f.unit, f.team, frame, x, y - bob, s, f.dir)
  } else {
    c.save()
    if (!f.hp) c.globalAlpha *= clamp((1.04 - f.down) * 2.4, 0, 1)
    c.translate(x, y)
    if (f.fallen || f.tumble) {
      c.translate(0, -s * 0.34)
      c.rotate(-f.dir * (f.fallen ? 1.43 : 0.8))
      c.translate(0, s * 0.38)
    } else if (f.stun) c.rotate(-f.dir * 0.19)
    else if (f.guard) c.rotate(f.dir * 0.12)
    else if (moving) c.translate(0, -bob)
    if (f.guard) disc(f.dir * s * 0.22, -s * 0.39, s * 0.32, color + '30', 3, color)
    if (attacking && frame === 3 && f.unit !== 2) {
      c.beginPath()
      c.arc(f.dir * s * 0.19, -s * 0.49, s * 0.49, f.dir === 1 ? -1.26 : 2.65, f.dir === 1 ? 0.49 : 4.4)
      c.strokeStyle = '#fff4bc'
      c.lineWidth = 4 * k
      c.stroke()
    }
    unitSprite(c, images['troops.png'], f.unit, f.team, frame, 0, 0, s, f.dir)
    c.restore()
  }
  if (f.hp && !f.fallen && !f.tumble && (!tier || f.hp < f.max)) {
    const w = s * 0.56,
      yy = y - s * 0.96
    rect(x - w / 2 - 1, yy - 4 * k, w + 2, 8 * k, ink)
    rect(x - w * 0.48, yy - 2.8 * k, (w * 0.96 * f.hp) / f.max, 5.6 * k, color)
  }
}
// The gold crescents shorten from the top. They disappear on the very first
// vulnerable tick, even when an attack cuts a wake-up window short.
function protection(p, f, x, y, k) {
  const { c, burst } = p
  const ratio = f.immune / f.immuneSpan
  const radius = f.roll || f.fallen ? 68 : [3, 12, 13].includes(f.id) ? 76 : 94
  const span = 0.25 + ratio * 2.06
  c.save()
  c.translate(x, y - (f.fallen ? 32 : radius - 4) * k)
  c.scale(k * (f.roll ? 1 : 0.79), k * (f.fallen ? 0.51 : 1))
  c.lineCap = 'round'
  for (let side = 0; side < 2; side++) {
    if (side) c.scale(-1, 1)
    c.beginPath()
    c.arc(0, 0, radius, 1.1 - span, 1.1)
    c.lineWidth = 14
    c.strokeStyle = '#ffb02055'
    c.stroke()
    c.lineWidth = 7
    c.strokeStyle = '#ffad26'
    c.stroke()
    c.lineWidth = 3
    c.strokeStyle = '#fffde1'
    c.stroke()
    const dx = radius * Math.cos(1.1 - span), dy = radius * Math.sin(1.1 - span)
    burst(dx, dy, 16, '#ffb725', 4, 0.38)
    burst(dx, dy, 12, '#fffde1', 4, 0.24)
  }
  c.restore()
}
function mark(p, f, x, y, k, g) {
  const { disc, txt, poly, rect, bar } = p,
    col = teams[f.team]
  const troop = f.role === 'guard' || f.role === 'heavy'
  const label =
    f.copyOf != null
      ? '分身'
      : g.raid
        ? f.i === 0
          ? '玩家'
          : f.role === 'boss'
            ? '首领'
            : f.team
              ? '敌'
              : '友'
        : g.online || (g.captains > 2 && !g.auto)
          ? f.i === (g.me ?? 0)
            ? '我'
            : teamNames[f.team]
          : g.auto
            ? 'P' + (f.i + 1)
            : f.i
              ? g.local
                ? '2P'
                : 'CPU'
              : '1P'
  const span = troop ? 71 : g.auto ? Math.min(85, 80 * k) : 99
  const top =
    y - (troop ? (f.team ? 112 : 145) : f.roll || [3, 12, 13].includes(f.id) ? 142 : f.id === 7 ? 155 : 181) * k - 17
  const n = troop || g.auto ? 16 : 20,
    r = Math.max(n, label.length * n * 0.57 + 6)
  poly([x - 10, top + 12, x, top + 24, x + 10, top + 12], col)
  const protectedNow = f.immuneSpan > 0 && f.immune > 0
  const tx = protectedNow ? x - 29 : x
  bar(tx, top, r * 2, 30, col, 5, 2, ink)
  txt(label, tx, top - 2, n, ink, 0, 0.04)
  if (protectedNow) {
    const cx = tx + r + 29
    bar(cx, top, 58, 30, '#39200e', 5, 2, gold)
    txt('无敌', cx, top - 3, 20, '#fff3ab')
    rect(cx - 25, top + 10, 48 * f.immune / f.immuneSpan, 4, gold)
  }
  rect(x - span * 0.5 - 2, y + 10, span + 4, troop ? 9 : 18, shadow)
  rect(x - span * 0.5, y + 12, span * (f.hp / f.max), 5, troop ? col : '#77ee8a')
  if (!troop) rect(x - span * 0.5, y + 19, span * (f.energy / 100), 3, f.energy >= 100 ? gold : '#ffb339')
  if (!troop) rect(x - span * 0.5, y + 24, span * (f.stamina / 100), 2, white)
}
function hud(p, h, g, b, x, w, images) {
  const { bar, txt, disc, rect } = p,
    wide = w > b.bottom - b.top
  const y = b.top + 42,
    left = b.left + 4,
    right = b.right - 4
  const width = Math.min((w - 134) * 0.5, 340)
  function badge(f, X, dir) {
    const cx = X + (dir * width) / 2,
      edge = X + dir * 42
    bar(cx, y, width - 16, 66, '#252018dc', 6, 2, '#fff3c9')
    disc(edge, y, 39, shadow, 3, teams[f.team])
    head(p, images, f.id, edge, y, 74, f.flash || f.tumble ? 1 : f.combo >= 3 ? 2 : 0)
    const space = width - 107
    const mx = cx + dir * 32
    if (f.boxes) {
      bar(mx, y + 48, Math.min(space, 146), 25, '#221c15ce', 3)
      txt(
        'MP ' + Math.floor(f.mp) + ' / ' + f.maxmp,
        mx,
        y + 47,
        18,
        '#ffcf79',
        1,
        0,
        ink,
        'center',
        space - 5,
      )
    }
    const stock = g.reserves?.[f.team].reduce((sum, n) => sum + n, 0)
    const title = roster[f.id].name + (stock ? ' · 备 ' + stock : '')
    txt(title, mx, y - 17, 21, white, 0, 0.06, ink, 'center', space)
    for (let j = 0; j < 3; j++) {
      const fraction = j === 2 ? f.stamina / 100 : j ? f.energy / 100 : f.hp / f.max
      bar(mx, y + 2 + j * 11, space, j ? 6 : 10, '#5a5040', 1)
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
          j === 2 ? white : j ? (f.energy >= 100 ? gold : '#ffae38') : '#77ee8a',
          1,
        )
    }
  }
  if (g.sides && g.captains > 2) {
    const order = g.fighters.slice(0,g.captains).sort((a,b) => a.team-b.team)
    const half = Math.ceil(order.length/2)
    const cell = Math.min(98, (w/2-58)/half)
    for (const [i,f] of order.entries()) {
      const me = f.i === (g.me ?? 0)
      const xx = i < half ? left+(i+0.5)*cell : right-(order.length-i-0.5)*cell
      const color = f.hp ? teams[f.team] : '#8e8177'
      bar(xx,y,cell-5,68,'#241915e8',1,me ? 4 : 2,color)
      head(p, images, f.id, xx, y-8, Math.min(51,cell-8), f.hp ? 0 : 1)
      if (me || !f.hp) txt(f.hp ? '我' : '×',xx-cell*0.23,y-22,18,gold,3)
      for (const [j,pct] of [f.hp / f.max,f.mp / f.maxmp].entries()) {
        const len = cell - 10
        rect(xx-len/2,y+17+j*8,len,6,'#54453a')
        if (f.hp && pct) rect(xx-len/2,y+17+j*8,len*pct,6,j?'#ffae38':'#77ee8a')
      }
    }
  } else if (g.captains > 2) {
    const cell = (w - 106) / 4
    for (const f of g.fighters.slice(0, g.captains)) {
      const xx = x + (f.i < 2 ? -53 : 53) + (f.i - 1.5) * cell
      const n = Math.min(cell - 6, 233),
        icon = Math.min(52, n * 0.35)
      const space = n - icon - 14,
        mx = xx + icon / 2 + 1
      bar(xx, y, n, 66, '#211d17e8', 4, 2, f.hp ? teams[f.team] : '#625a50')
      head(p, images, f.id, xx - n / 2 + icon / 2 + 4, y, icon, f.hp ? 0 : 1)
      const stock = g.reserves?.[f.team].reduce((sum, n) => sum + n, 0)
      txt(
        !f.hp
          ? '出局'
          : g.auto
            ? 'P' + (f.i + 1) + ' × ' + f.kills
            : teamNames[f.team] + (f.i === (g.me ?? 0) ? ' · 我' : '') + (stock ? ' 备' + stock : ''),
        mx,
        y - 15,
        18,
        f.hp ? teams[f.team] : '#c6b7a4',
        0,
        0,
        ink,
        'center',
        space,
      )
      for (const [k, frac] of [f.hp / f.max, f.mp / f.maxmp].entries()) {
        bar(mx, y + 4 + k * 12, space, 8, '#534c3f', 1)
        if (f.hp && frac)
          bar(mx - ((1 - frac) * space) / 2, y + 4 + k * 12, space * frac, 8, k ? '#ffae38' : '#77ee8a', 1)
      }
    }
  } else if (!g.raid) {
    badge(g.fighters[0], left, 1)
    badge(g.fighters[1], right, -1)
  } else {
    badge(g.fighters[0], left, 1)
    const count = g.fighters.filter((f) => f.hp && f.team).length
    const xx = right - width / 2
    bar(xx, y, width - 14, 68, '#252018dc', 7, 2, '#fff3c9')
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
  disc(x, y, 42, '#241b13db', 3, gold)
  if (g.time === null) txt('∞', x, y - 3, 52, gold)
  else txt(Math.ceil(g.time), x, y - 3, 38, g.time > 10 ? white : coral, 0, 0.09)
  const pause = region('pause', wide ? right - 46 : x, wide ? y + 92 : y + 105, 88)
  disc(pause.x, pause.y, 31, '#26221aaa', 3, white)
  p.icon(g.online ? 'back' : 'pause', pause.x, pause.y, 28, white)
  const player = g.fighters[g.me ?? 0]
  if (!player.hp && !g.auto && g.captains > 2) {
    txt('已出局 · 观战中', x, y + (wide ? 81 : 175), 25, white, 5)
  } else if (!g.auto && player.finisher) {
    const a = arts[player.id].find((a) => a.key === player.finisher.key)
    const ready = player.finisher.live ?? (player.tag !== 'special' && player.mp >= a.mp)
    bar(left + 95, y + 94, 169, 42, ink, 8, 2, gold)
    txt(
      (ready ? '接 ' : '') +
        (player.finisher.label || a.label) +
        (h.keyboard && !h.touch ? '  ' + keyLabel(h.bindings, 0, a?.key || 'attack') : ''),
      left + 95,
      y + 91,
      28,
      ready ? gold : white,
      0,
      0.13, ink, 'center', 164,
    )
    p.rect(left + 10, y + 111, 164 * player.finisher.remaining, 5, gold)
  } else if (!g.auto && player.streak && player.combo > 1) {
    txt(player.combo + ' 连击!', left + 95, y + 93, 43, gold, 7, 0.18)
  }
  const call = g.fx.find((e) => e.kind === 'banner')
  let result
  for (const e of g.fx) if (e.kind === 'payoff') result = e
  const bannerY = y + (wide && !g.auto ? 89 : 167)
  if (result) {
    const c = p.c
    c.save()
    c.translate(x, bannerY)
    c.rotate(-0.07)
    const pop = 1 + 0.26 * Math.max(0, 1 - (result.dur - result.ttl) * 8)
    c.scale(pop, pop)
    c.globalAlpha = Math.min(1, result.ttl * 6)
    bar(0, 0, 208, 54, '#882916', 13, 4, ink)
    bar(-56, 0, 96, 54, gold, 13)
    txt(result.label, -56, -2, 36, ink, 0, 0.14)
    txt(result.text, 46, -4, 58, white, 7, 0.14, ink, 'center', 108)
    c.restore()
  } else if (call) {
    const ult = arts[call.id]?.find((a) => a.key === 'ult')
    const detail = ult && call.text === ult.name ? reachLabel(call.id, ult.effect) : ''
    const tint = teams[g.fighters[call.i]?.team] || gold
    bar(x, bannerY, detail ? 370 : 320, 55, shadow, 16, 2, tint)
    txt(
      call.text,
      x - (detail ? 68 : 0),
      bannerY - 2,
      36,
      roster[call.id].color,
      0,
      0.13,
      ink,
      'center',
      detail ? 193 : 288,
    )
    if (detail) {
      bar(x + 108, bannerY, 139, 43, tint, 12)
      txt(detail, x + 108, bannerY - 2, 24, ink, 0, 0.08, ink, 'center', 127)
    }
  } else if (g.raid && g.wait) {
    txt('向前推进  >>', x, y + 158, 36, gold, 6, 0.13)
  }
  return pause
}
function controls(h, p, b, wide, f, stick, held, pc) {
  const { disc, poly, c } = p
  const bw = b.right - b.left,
    bh = b.bottom - b.top
  const scale = Math.min(1, wide ? bh / 590 : bw / 641)
  const R = wide ? 104 * scale : 94 * scale
  const sy = b.bottom - (wide ? 165 : 164) * scale
  const joy = region('joy', b.left + R + 12, sy, 2 * R)
  joy.circle = true
  disc(joy.x, joy.y, R, '#31271d44', 3, '#fffbdeab')
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(joy.x, joy.y)
    c.rotate((i * Math.PI) / 2)
    poly([-9, -R + 23, 0, -R + 10, 9, -R + 23], '#ffffffca')
    c.restore()
  }
  disc(joy.x + stick.x * 0.5 * R, joy.y + stick.y * 0.5 * R, R * 0.41, '#f3e5ccba', 3, '#5b432985')
  const X = b.right - 65 * scale
  // Cache only static button faces. The joystick and live follow-up ring stay at render rate.
  if (h.mobile && h.layer && !h.noLayer && f.boxes && !f.finisher) {
    try {
      const key = [X, sy, scale, h.font, pc, f.id, f.sp < 8, f.energy < 20, f.copyCount >= copyLimit,
        ...arts[f.id].map((a) => f.mp < a.mp), ...Object.keys(held).filter((k) => held[k])].join('|')
      const cache = (h.padCache ??= { canvas: h.layer() })
      if (!cache.canvas || cache.canvas === h.canvas) throw new Error('layer')
      const x = Math.floor(X - 340), y = Math.floor(sy - 245)
      if (cache.key !== key) {
        const layer = cache.canvas
        if (layer.width !== 410) layer.width = 410
        if (layer.height !== 420) layer.height = 420
        const ctx = layer.getContext('2d')
        ctx.setTransform(1, 0, 0, 1, -x, -y)
        ctx.clearRect(x, y, layer.width, layer.height)
        cache.zones = actionButtons(h, pen({ ctx, font: h.font }), X, sy, scale, f, held, pc)
        cache.key = key
      }
      c.drawImage(cache.canvas, x, y)
      return [joy, ...cache.zones]
    } catch {
      h.noLayer = true
    }
  }
  return [joy, ...actionButtons(h, p, X, sy, scale, f, held, pc)]
}
function actionButtons(h, p, X, sy, scale, f, held, pc) {
  const { disc, icon, txt, line, poly, bar, c } = p
  const zones = []
  const list = [
    ['attack', -108, 0, 63, '攻击', '#bb301dd5', 'fist'],
    ['jump', 0, 63, 53, '跳', '#595449cc', 'jump'],
    ['guard', 0, -63, 53, '防', '#19744dce', 'guard'],
    ['roll', -171, 103, 48, '翻滚', '#15615bde', 'roll'],
    ['skill', -225, 3, 52, '技能', '#9f501fdf', 'bolt'],
    ['ult', -159, -113, 51, '必杀', '#b6730eee', 'bolt'],
  ]
  const book = f.boxes ? arts[f.id] : []
  const extras = { lift: [-277, -94], slam: [-58, -179] }
  for (const entry of book)
    if (extras[entry.key]) list.push([entry.key, ...extras[entry.key], 44, entry.label, '#744129dd', 'bolt'])
  for (const [key, ox, oy, base, label, bg, ic] of list) {
    const x = X + ox * scale,
      y = sy + oy * scale,
      r = Math.max(42, base * scale)
    const art = book.find((a) => a.key === key)
    const cool = f.boxes ? 0 : key === 'skill' ? f.cool : 0
    const charging = !f.boxes && key === 'ult' && f.energy < 100
    const lack = art
      ? f.mp < art.mp
        ? 'MP'
        : ''
      : key === 'skill' && f.energy < 20
        ? 'MP'
        : (key === 'jump' && (f.boxes ? f.sp < 8 : f.stamina < 14)) ||
            (key === 'guard' && !f.boxes && f.stamina < 6)
          ? 'SP'
          : ''
    const full = art?.effect === 'copy' && f.copyCount >= copyLimit
    const dark = cool || charging || lack || full
    const z = region(key, x, y, Math.max(88, 2 * r))
    z.circle = true
    zones.push(z)
    const radius = r - (held[key] ? 5 : 0)
    const follow = f.finisher?.key === key && !dark
    if (follow) {
      c.beginPath()
      c.arc(x, y, radius + 5, -Math.PI / 2, (f.finisher.remaining * 2 - 0.5) * Math.PI)
      c.strokeStyle = gold
      c.lineWidth = (f.finisher.live ?? f.tag !== 'special') ? 7 : 3
      c.stroke()
    }
    disc(x, y, radius, '#1e191589', 3, follow ? gold : '#ffefbfaa')
    disc(x, y, radius - 5, dark ? '#322a2289' : bg, 2, dark ? '#cebfb8' : '#fff0b9')
    const Y = y - radius * 0.22,
      sz = radius * 0.59
    if (full) txt('已满', x, Y, radius * 0.46, gold, 2)
    else if (art) txt(art.mp, x, Y, radius * 0.5, lack ? '#ff928e' : '#ffdf83', 3)
    else if (dark)
      txt(lack || (charging ? Math.floor(f.energy) + '%' : cool.toFixed(1)), x, Y, radius * 0.46, white, 2)
    else if (ic === 'jump') {
      line(x, Y + 12, x, Y - 10, white, 5)
      line(x - 11, Y - 1, x, Y - 12, white, 5)
      line(x + 11, Y - 1, x, Y - 12, white, 5)
    } else if (ic === 'guard')
      poly([x - 12, Y - 9, x, Y - 13, x + 12, Y - 9, x + 9, Y + 5, x, Y + 13, x - 9, Y + 5], white)
    else icon(ic, x, Y, sz, white)
    txt(art?.label || label, x, y + radius * 0.37, radius * 0.36, white, 2)
    if (pc) {
      const hot = keyLabel(h.bindings, 0, key)
      if (hot) {
        bar(x - radius * 0.68, y - radius * 0.73, hot.length > 1 ? 48 : 26, 24, ink, 2, 1, '#fff1cb')
        txt(hot, x - radius * 0.68, y - radius * 0.73, 16, gold, 0, 0, ink, 'center', 44)
      }
    }
  }
  return zones
}
export function arena(h, g, images, t, stick, held) {
  const p = pen(h),
    { c, disc, line, txt, poly } = p,
    b = h.box,
    w = b.right - b.left,
    bh = b.bottom - b.top
  const wide = w > bh * 1.13,
    cx = (b.left + b.right) / 2
  const duel = g.captains === 2 && !g.fighters.slice(2).some((f) => f.hp || f.unit != null)
  const view = g.raid ? (wide ? Math.min(1530, (1140 * w) / 1280 + 116) : 784) : g.view
  const base = wide ? Math.min(1.1, bh / 682) : Math.min(1.14, bh / 1040)
  const mid = b.top + bh * (g.demo ? 0.566 : wide ? (duel ? 0.63 : 0.595) : 0.532)
  const pitch = wide ? 0.56 : 0.96
  const ceiling = Math.min(...g.fighters.map((f) => (mid - b.top - 86) / (190 + f.y - pitch * f.z)))
  const positions = g.fighters
    .filter((f) => f.hp || (f.unit == null && f.copyOf == null && (g.end || duel)))
    .map((f) => f.x)
  const lo = Math.min(...positions),
    hi = Math.max(...positions)
  const crowdScale = w / Math.max(view, hi - lo + 176)
  const zoom = g.demo
    ? Math.min(base * 1.08, w / g.demoView.span)
    : duel
      ? Math.min(
          wide ? base * 1.32 : base * 1.17,
          w / (Math.abs(g.fighters[0].x - g.fighters[1].x) + 182),
          (base * 1010) / view,
          ceiling,
        )
      : Math.min(ceiling, base, !g.raid ? crowdScale * 1.21 : base)
  const px = g.demo || duel ? zoom : !g.raid ? Math.min(crowdScale, base * 1.28) : w / view
  const half = w / px / 2
  const cam = g.demo
    ? g.demoView.cam
    : g.raid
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
  stage(p, h.w, h.h, { cx, mid, cam, px, depth, width: g.width, map: g.map }, g.elapsed, h)
  if (g.punch) p.rect(-30, -30, h.w + 60, h.h + 60, 'rgba(45,24,12,' + g.punch * 0.28 + ')')
  if (g.cues?.length) skillEffects(p, g, X, floor, zoom, lift)
  // The twin is only a mirrored pose. It cannot be targeted or spawn an AI.
  for (const cue of g.cues || []) {
    if (cue.mirror == null || Math.abs(cue.mirror - cue.x) < 64) continue
    const fade = cue.charge ?? 1 - (g.tick - cue.tick) / cue.life
    const x = X(cue.mirror),
      y = floor(cue.z) - cue.altitude * lift
    c.save()
    c.globalAlpha *= 0.72 * fade
    oval(p, x, y, 54 * zoom, 11 * zoom, '#ffb32466', 3, '#fffab4')
    drawFighter(
      p,
      { id: cue.id, hp: 1, dir: -cue.dir, sprite: cue.charge != null ? 12 : cue.second ? 13 : 18 },
      images,
      x,
      y,
      zoom,
      g.elapsed,
    )
    c.restore()
  }
  for (const field of g.fields || [])
    resonance(p, field, X(field.x), floor(field.z), field.rx * px, field.rz * depth, zoom)
  const actors = g.fighters
    .filter((f) => f.hp || (f.copyOf == null && f.down < 1.05))
    .sort((a, b) => a.z - b.z)
  const hero = g.fighters[g.me ?? 0]
  const heroY = floor(hero.z) - hero.y * lift
  for (const f of actors) {
    const x = X(f.x),
      y = floor(f.z)
    if (x < -165 || x > h.w + 165) continue
    if (f.unit != null) {
      if (f.hp && (h.quality !== 2 || f.y > 0)) oval(p, x, y, 34 * zoom, 9 * zoom, teams[f.team] + '80')
      continue
    }
    oval(p, x, y, 48 * zoom, 10 * zoom, '#5b2d355e')
    if (f === hero && !g.auto) oval(p, x, y, 48 * zoom, 12 * zoom, '#8bffab21', 6, '#fffceb')
    if (g.threatened?.has(f.i)) {
      const r = (49 + 4 * Math.cos(g.tick * 0.4)) * zoom
      oval(p, x, y, r, 14 * zoom, '#ff481c55', 9, '#cf3316')
      oval(p, x, y, r, 14 * zoom, '#ffffff00', 4, '#fff4ac')
      for (const side of [-1, 1]) {
        const dx = r * side
        poly([x + dx * 1.3, y - r * 0.38, x + dx * 0.92, y, x + dx * 1.37, y - r * 0.08], '#ff4926', 2, '#ffe89a')
      }
    }
  }
  for (const e of g.fx)
    if (e.kind === 'trail' || (e.kind === 'dust' && h.quality !== 2))
      drawEffect(p, e, X(e.x), floor(e.z) - e.y * lift, zoom)
  for (const f of actors) {
    const x = X(f.x),
      y = floor(f.z) - f.y * lift
    if (x < -165 || x > h.w + 165) continue
    const k = zoom * (1 + f.z * 0.00048) * (f.role === 'boss' ? 1.16 : f.role === 'heavy' ? 1.22 : 1)
    const hidesHero =
      !g.auto &&
      f !== hero &&
      f.z >= hero.z &&
      Math.abs(x - X(hero.x)) < 68 * zoom &&
      Math.abs(y - heroY) < 125 * zoom
    if (hidesHero) {
      c.save()
      c.globalAlpha = 0.77
    }
    if (f.unit != null) {
      drawUnit(p, images, f, x, y, k, h.quality)
      if (hidesHero) c.restore()
      continue
    }
    if (f.copyOf != null) {
      c.save()
      c.globalAlpha *= 0.78
      oval(p, x, y, 45 * k, 10 * k, '#ffbd4333', 3, gold)
      drawFighter(p, f, images, x, y, k, t)
      c.restore()
    } else drawFighter(p, f, images, x, y, k, t)
    if (!g.demo && !f.immuneSpan && (!duel || (!f.flash && f.caught == null)) && f.hp && !f.fallen && !f.tumble && f !== hero)
      mark(p, f, x, y, k, g)
    if (hidesHero) c.restore()
  }
  if (!g.demo && (!duel || !hero.flash) && hero.hp && !hero.fallen && !hero.tumble && !hero.immuneSpan)
    mark(p, hero, X(hero.x), floor(hero.z) - hero.y * lift, zoom * (1 + hero.z * 0.00048), g)
  if (g.cues?.length) skillEffects(p, g, X, floor, zoom, lift, true)
  for (const s of g.shots)
    if (s.delay <= 0) {
      const x = X(s.x),
        y = floor(s.z) - s.y * lift
      if (s.trail) comet(p, s, x, y, px, depth, lift, zoom, teams[s.i])
      if (s.art === 'crescent' || s.art === 'snowball') {
        shotBody(p, s, x, y, px, g.elapsed)
        continue
      }
      if (s.art === 'cannon') {
        c.save()
        c.translate(x, y)
        c.scale((s.dir * s.radius * px) / 39, (s.radius * lift) / 39)
        poly([-188, 0, -8, -35, 29, 0, -10, 35], '#e74623', 4, gold)
        disc(0, 0, 39, gold, 4, white)
        txt('?', 0, -2, 58, ink)
        c.restore()
        continue
      }
      if (s.art === 'frost') {
        c.save()
        c.translate(x, y)
        c.scale((s.dir * s.radius * px) / 37, (s.radius * lift) / 37)
        for (let i = 3; i >= 0; i--) {
          const h = 63 - i * 13,
            dx = -i * 13
          poly(
            [dx - 29, 37, dx - 7, -h * 0.58, dx + 37, -h, dx + 9, 34],
            i % 2 ? '#50b597' : '#aeffdb',
            3,
            white,
          )
          poly([dx - 16, 30, dx + 29, -h + 14, dx + 3, 27], white)
        }
        c.restore()
        continue
      }
      if (s.art === 'arrow') {
        const col = teams[s.i]
        c.save()
        c.translate(x, y)
        c.scale(s.dir * zoom, zoom)
        line(-34, 0, 8, 0, ink, 6)
        line(-37, 0, 8, 0, white, 2)
        poly([-24, 0, -40, -6, -49, -6, -41, 0, -49, 6, -40, 6], col, 1, ink)
        poly([14, 0, 0, -7, 3, 0, 0, 7], col, 1, white)
        c.restore()
        continue
      }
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
      if (s.radius) {
        c.save()
        c.translate(x, y)
        const scale = (s.radius * px) / 22
        c.scale(scale, scale)
        c.translate(-x, -y)
      }
      const tone = roster[s.id]
      if (s.art === 'ice') {
        c.save()
        c.translate(x, y)
        c.scale(s.dir, 1)
        poly([-44, 0, -12, -18, 39, 0, -12, 18], tone.color, 3, white)
        poly([-27, 0, 23, 0, -12, 12], tone.ink)
        line(-11, -11, 14, -3, white, 3)
        c.restore()
      } else if (s.art === 'return' || s.art === 'spark') {
        c.save()
        c.translate(x, y)
        sigil(p, s, g.elapsed)
        c.restore()
      } else {
        disc(x, y, 22, tone.color, 4, white)
        if (s.art) {
          p.burst(x, y, 19, tone.ink, s.id === 11 ? 6 : 4, 0.42, g.elapsed * 6)
          p.burst(x, y, 10, white, 4, 0.35, -g.elapsed * 6)
        } else if (s.id === 3) {
          disc(x - 8, y - 10, 5, white)
          disc(x - 2, y - 15, 2, white)
          txt('Z', x + 2, y + 1, 25, ink)
        } else txt('?', x, y, 27, ink)
      }
      if (s.radius) c.restore()
    }
  for (const e of g.fx)
    if (g.demo && e.kind === 'call') continue
    else if (e.kind === 'link') {
      const target = g.fighters[e.other]
      const ax = X(e.x),
        ay = floor(e.z) - e.y * lift - 76 * zoom,
        bx = X(target.x),
        by = floor(target.z) - target.y * lift - 76 * zoom
      line(ax, ay, bx, by, '#de7130', 8)
      line(ax, ay, bx, by, '#caff78', 4)
    } else if (e.kind === 'focus' && !g.fighters[e.i]?.sleep) continue
    else if (!['dust', 'trail', 'banner', 'payoff'].includes(e.kind))
      drawEffect(p, e, X(e.x), floor(e.z) - e.y * lift, zoom, g.demo)
  for (const f of actors) {
    if (!f.hp || !f.immuneSpan || !f.immune || f.unit != null) continue
    const x = X(f.x), y = floor(f.z) - f.y * lift
    const k = zoom * (1 + f.z * 0.00048)
    protection(p, f, x, y, k)
    if (!g.demo && !f.fallen && !f.tumble) mark(p, f, x, y, k, g)
  }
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
      box(f.boxes ? f.boxes.body : hurtBox(f), '#78ff95')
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
        txt(side === 1 ? count + ' >' : '< ' + count, cx + side * (w * 0.5 - 31), mid - 84, 28, coral, 4)
    }
  }
  if (g.demo?.route) return comboPanel(p, h, g, b, cx, w, bh)
  if (g.demo) return demoPanel(p, h, g, b, cx, w, bh)
  const pause = hud(p, h, g, b, cx, w, images)
  const tools = [pause]
  if (h.canTurn) {
    const turn = region('turn', pause.x - (wide ? 182 : 93), pause.y, 88)
    disc(turn.x, turn.y, 34, '#241b13dc', 3, gold)
    txt(h.turned ? '竖屏' : '横屏', turn.x, turn.y - 1, 23, gold)
    tools.push(turn)
  }
  if (g.auto || !hero.hp) return tools
  if (g.online)
    return [
      ...tools,
      ...controls(h, p, b, wide, hero, stick, held, h.keyboard && !h.touch && wide && w > 1100),
    ]
  const help = region('help', pause.x + (wide ? -90 : 93), pause.y, 84)
  disc(help.x, help.y, 31, '#26221aaa', 3, white)
  txt(h.keyboard && !h.touch && wide ? '招 P' : '招', help.x, help.y - 2, wide ? 23 : 29, white)
  return g.local
    ? [...tools, help]
    : [
        ...tools,
        help,
        ...controls(
          h,
          p,
          b,
          wide,
          g.fighters[0],
          stick,
          held,
          h.keyboard && !h.touch && wide && w > 1100,
        ),
      ]
}
function demoPanel(p, h, g, b, cx, w, bh) {
  const { bar, txt } = p,
    a = g.demo,
    id = g.fighters[0].id
  const bw = Math.min(w * 0.96, 880),
    y = b.top + bh * 0.125
  bar(cx, y, bw * 0.85, Math.min(122, bh * 0.19), ink, 12, 3, gold)
  txt(
    a.name + '  ·  ' + reachLabel(id, a.effect),
    cx,
    y - 20,
    Math.min(43, bh * 0.062),
    gold,
    0,
    0.08,
    ink,
    'center',
    bw * 0.79,
  )
  txt(
    '招式慢放    ·    ' + demoHint(id, a, tips),
    cx,
    y + 25,
    Math.min(24, bh * 0.042),
    white,
    0,
    0,
    ink,
    'center',
    bw * 0.78,
  )
  const list = arts[id],
    cell = bw / list.length,
    z = []
  for (const [i, entry] of list.entries()) {
    const hotkey = h.keyboard && !h.touch ? keyLabel(h.bindings, 0, entry.key) + '  ' : ''
    const box = region(
      'demo-' + entry.key,
      cx - bw / 2 + cell * (i + 0.5),
      b.top + bh * 0.806,
      cell - 8,
      Math.min(bh * 0.12, 88),
    )
    button(p, box, hotkey + entry.label, entry === a ? gold : '#286248')
    z.push(box)
  }
  const back = region('demo-back', cx, b.top + bh * 0.927, Math.min(w * 0.66, 384), Math.min(bh * 0.099, 90))
  button(p, back, h.store.guide ? '返回技能数值' : '返回出招表', '#493b2c', 'back')
  return [...z, back]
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
    rank(id) + '  ·  生命 ' + r.hp + '  ·  MP ' + r.mp + '  ·  ' + r.type,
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
        a.command + (h.keyboard && !h.touch ? ' / ' + keyLabel(h.bindings, 0, a.key) : ''),
        a.name + (a.reflect >= 3 ? ' · 强反' : a.reflect ? ' · 反弹' : a.pressure > 180 ? ' · 破防' : ''),
        a.mp + ' MP',
        reachLabel(id, a.effect),
      ])
    : [
        ['防 + 左右 + 攻', r.skill, '20 MP'],
        ['防 + 跳', r.ult, '100 MP'],
        ['防 + 上 / 下 + 攻', '腾空击 / 震地', '25 MP'],
        ['二连后防 + 攻', '背摔', '14 SP'],
        ['击飞时按跳', '受身', '24 SP'],
      ]
  if (!legacy && data.length < 5) data.push(['破防后靠近', '抓住对手', '前 + 攻投掷'])
  if (!legacy && data.length < 5) data.push(['击飞时按跳', '受身', '18 SP'])
  const zones = []
  const gap = H * (wide ? 0.084 : 0.083)
  for (let i = 0; i < data.length; i++) {
    const [input, action, cost, shape] = data[i],
      y = b.top + H * (wide ? 0.312 : 0.306) + i * gap
    const n = Math.min(W * 0.044, gap * 0.56, 36)
    bar(
      cx,
      y,
      W * 0.976,
      gap * 0.84,
      i === 0 ? r.ink : i === 1 ? '#993728' : '#493b2c',
      6,
      2,
      i < 2 ? r.color : '#817257',
    )
    txt(input, cx - W * 0.453, y - 1, n * 0.85, white, 0, 0.02, ink, 'left', W * 0.257)
    txt(action, cx - W * 0.04, y - 2, n * 0.96, i === 1 ? gold : white, 1, 0.07, ink, 'center', W * 0.277)
    if (shape) {
      zones.push(region('demo-' + arts[id][i].key, cx, y, W * 0.98, gap * 0.97))
      bar(cx + W * 0.202, y, W * 0.17, gap * 0.59, '#271b13bd', 4)
      txt(shape, cx + W * 0.202, y - 1, n * 0.74, '#ffefb4', 0, 0.02, ink, 'center', W * 0.156)
    }
    txt(cost, cx + W * 0.44, y - 1, n * 0.78, i < 3 ? '#ffdd85' : white, 0, 0.04, ink, 'right', W * 0.17)
  }
  const notes = [
    legacy ? '双推左右奔跑，跑中接攻 / 跳 / 防  ·  橙条法力  白条体力' : '点招式看慢放   ·   ' + tips[id],
  ]
  const keyboard = h.keyboard && !h.touch
  if (!wide && !keyboard && !legacy) {
    const tip = tips[id]
    const cut = tip.includes('。') ? tip.indexOf('。') : tip.indexOf('，')
    notes[0] = '点招式看慢放'
    if (cut > 0) notes.push(tip.slice(0, cut), tip.slice(cut + 1))
    else notes.push(tip)
  }
  if (keyboard) {
    for (const player of [0, 1]) {
      const keys = (...actions) => actions.map((a) => keyLabel(h.bindings, player, a)).join(' ')
      notes.push(
        (player + 1) + 'P   ' + keys('up', 'left', 'down', 'right') + ' 移动   ' +
        keys('attack', 'jump', 'guard') + ' 攻跳防   ' + keys('roll') + ' 翻滚   ' +
        keys('skill', 'lift', 'slam') + ' 技能   ' + keys('ult') + ' 必杀',
      )
    }
  }
  notes.forEach((s, i) =>
    txt(
      s,
      cx,
      b.top + H * ((notes.length === 1 ? 0.747 : 0.711) + i * 0.047),
      Math.min(wide ? 25 : 31, H * 0.036),
      i ? '#edd8b7' : gold,
      0,
      0,
      ink,
      'center',
      W * 0.98,
    ),
  )
  if (!legacy) {
    const entries = [
      ['guide-stats', keyboard ? '1 技能数值' : '技能数值', '#23654d'],
      ['resume', '返回', gold],
      ['guide-combo', keyboard ? '2 连招教学' : '连招教学', '#a13b29'],
    ]
    for (const [i, [key, label, color]] of entries.entries()) {
      const box = region(key, cx + (i - 1) * W / 3, b.top + H * 0.911, W * 0.32, Math.min(110, H * 0.122))
      button(p, box, label, color)
      zones.push(box)
    }
    return zones
  }
  const z = region(
    'resume',
    cx,
    b.top + H * 0.911,
    Math.min(435, W * 0.77),
    Math.max(88, Math.min(112, H * 0.128)),
  )
  button(p, z, '返回', gold, 'play')
  return [z, ...zones]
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
    win = g?.sides ? g.fighters.find(f=>f.team===g.winner && f.hp) : g?.fighters[g.winner],
    stats = g?.auto || g?.local ? win : g?.fighters[0]
  const heading = !result
    ? '暂停'
    : !win
      ? '平局'
      : g.local
        ? (win.i ? '2P' : '1P') + ' 胜出'
        : g.sides
          ? teamNames[g.winner] + (g.winner === g.sides[0] ? ' · 胜利!' : '胜出')
        : g.auto || g.captains > 2
          ? teamNames[win.team] + ' · ' + roster[win.id].name + ' 胜出'
          : win.i
            ? '再接再厉'
            : '胜利!'
  rect(0, 0, h.w, h.h, '#211c18')
  for (let j = -h.h; j < h.w + h.h; j += 45) bar(j, h.h / 2, 15, h.h, '#2c2621', h.h * 0.25)
  if (help) return state.guide ? guidePanel(p,h,state,images) : moveList(p, h, state, images)
  const y = b.top + H * 0.22
  bar(cx, y, w * 0.94, Math.min(132, H * 0.2), ink, 17)
  txt(heading, cx, y - 6, Math.min(82, H * 0.127), gold, 6, 0.14, ink, 'center', w * 0.91)
  const rows = result
    ? [
        g.raid
          ? '第 ' + g.wave + ' 波   ·   击倒 ' + g.fighters[0].kills + ' 人'
          : g.time === 0
            ? '时间到'
            : '击倒!',
        '最高连击  ' + (stats?.best || 0) + '     累计伤害  ' + (stats?.damage || 0),
        g.auto
          ? '击倒  ' + (win?.kills || 0) + ' 人   ·   用时 ' + Math.ceil(g.elapsed) + ' 秒'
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
              : g.time === null
                ? '对局用时  ' + Math.ceil(g.elapsed) + ' 秒'
                : '剩余时间  ' + Math.ceil(g.time) + ' 秒',
      ]
    : [
        '按翻滚键    左右选方向    跑动按防翻滚',
        '双推奔跑    倒地双推翻滚    击飞按跳受身',
        '破防补一拳靠近抓    抓后两拳接技    第三拳掉落',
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
    if (!result) settingsButton(p, h, z)
    if (h.platform !== 'xhs') audioButtons(p, b, state, z)
    if (h.canTurn) {
      const turn = region('turn', b.right - 68, b.top + 45, 128, 88)
      bar(turn.x, turn.y, 114, 60, ink, 7, 3, gold)
      txt(h.turned ? '竖屏' : '横屏', turn.x, turn.y - 2, 29, gold)
      z.push(turn)
    }
    z.push(region('home', cx + width * 0.27, cy, width * 0.43, 106))
    button(p, z.at(-1), '换人', '#237053', 'back')
  }
  return z
}
