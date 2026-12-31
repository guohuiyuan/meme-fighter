import { rank } from './models.js'
import { levels, winPoints, locked } from './progress.js'
import { pageSize, groups, compact } from './catalog.js'
import { arts, mana } from './arts.js'
import { ink, gold, white, pink, blue, pen, region, button } from './paint.js'
import { roster } from './combat.js'

export function title(p, x, y, size) {
  const { c, txt, poly } = p
  c.save()
  c.translate(x, y)
  c.rotate(-0.065)
  c.scale(size / 80, size / 80)
  poly(
    [-245, -2, -172, -13, -192, -46, 192, -40, 182, -10, 246, -17, 178, 13, 205, 43, -208, 41, -180, 19],
    ink,
  )
  for (let i = 0; i < 5; i++) {
    const px = (i - 2) * 78,
      s = '万梗大乱斗'[i]
    txt(s, px, 7, 82, ink, 16, 0.18)
    txt(s, px, 3, 82, i < 2 ? '#359cfa' : '#ed5621', 7, 0.18)
    txt(s, px, -5, 82, i < 2 ? white : gold, 2, 0.18, i < 2 ? white : gold)
  }
  c.restore()
}
function rays(p, x, y, w, h, flip) {
  const { c, poly, rect, gradient } = p
  c.save()
  c.translate(x, y)
  if (flip) c.scale(-1, 1)
  for (let i = 0; i < 36; i++) {
    const a = i * 0.105 + 1.46,
      s = 0.012 + (i % 5) * 0.012,
      r = (0.14 + ((i * 13) % 17) / 64) * h
    poly(
      [
        r * Math.cos(a),
        r * Math.sin(a),
        w * 3 * Math.cos(a - s),
        w * 3 * Math.sin(a - s),
        w * 3 * Math.cos(a + s),
        w * 3 * Math.sin(a + s),
      ],
      i % 3 === 0 ? '#ffffff2b' : '#20114d18',
    )
  }
  for (let j = -10; j < 11; j++) {
    const a = j * 0.13,
      r = w * (0.29 + Math.abs(j % 4) * 0.04)
    poly([-r * Math.cos(a), r * Math.sin(a), -w, Math.tan(a) * w - 12, -w, Math.tan(a) * w + 7], '#ffffffce')
  }
  c.restore()
}
function dots(p, x, y, w, h, r = 4) {
  const gap = Math.max(13, w / 95)
  p.c.beginPath()
  for (let j = 0; j < h / gap; j++) {
    const radius = r * (1 - (j * gap) / h)
    for (let i = 0; i < w / gap; i++) {
      const xx = x + i * gap + ((j % 2) * gap) / 2,
        yy = y + j * gap
      p.c.moveTo(xx + radius, yy)
      p.c.arc(xx, yy, radius, 0, Math.PI * 2)
    }
  }
  p.c.fillStyle = '#1a0b523d'
  p.c.fill()
}
export function portrait(p, img, id, x, y, ht, flip = false, limit = ht, card = 0) {
  if (!img) return
  ht = card ? limit * (compact(id) ? 1.12 : 1.32) : Math.min(limit * (compact(id) ? 1.15 : 1.22), ht * 0.54)
  if (!card && [6, 12, 14, 15, 19].includes(id)) ht *= 0.85
  const w = (ht * img.width) / img.height
  p.c.save()
  p.c.translate(x, y + (card ? 0 : Math.max(0, limit - ht)))
  if (flip) p.c.scale(-1, 1)

  const left = -w * 0.5,
    dx = card ? Math.max(left, -card / 2) : left
  const width = card ? Math.min(left + w, card / 2) - dx : w,
    height = Math.min(ht, limit),
    k = img.height / ht
  p.c.drawImage(img, Math.max(0, (dx - left) * k), 0, width * k, height * k, dx, 0, width, height)
  p.c.restore()
}
export function versus(p, x, y, size) {
  const { c, txt, poly } = p
  c.save()
  c.translate(x, y)
  c.rotate(-0.14)
  c.scale(size / 100, size / 100)
  poly(
    [
      -107, -26, -55, -15, -74, -42, 53, -46, 51, -15, 107, -23, 42, 11, 69, 24, -54, 43, -46, 14, -105, 36,
      -65, 3,
    ],
    ink,
  )
  txt('VS', 0, 4, 93, ink, 15, 0.21)
  txt('VS', 0, -4, 93, gold, 2, 0.21, gold)
  c.restore()
}
export function menu(h, state, images, now, feed = false, pressed = '') {
  const p = pen(h),
    { c, rect, bar, poly, txt, icon, disc } = p
  const { w, h: H, box: b } = h,
    bw = b.right - b.left,
    bh = b.bottom - b.top,
    x = (b.left + b.right) / 2
  const wide = bw > bh * 1.13,
    cy = b.top + bh * (feed ? 0.72 : wide ? 0.57 : 0.585)
  const top = b.top,
    sh = cy - top,
    cut = cy + 7
  const ids = [state.first, state.second],
    zones = []
  const split = [
    w * 0.5 + sh * 0.17,
    0,
    w * 0.5 + sh * 0.015,
    cut * 0.52,
    w * 0.5 + sh * 0.07,
    cut * 0.49,
    w * 0.5 - sh * 0.12,
    cut,
    0,
    cut,
    0,
    0,
  ]
  c.save()
  rect(0, 0, w, H, p.gradient(w, 0, w * 0.5, cut * 0.5, '#ff1753', '#ff805a'))
  poly(split, p.gradient(0, 0, w * 0.5, cut * 0.5, '#0755ed', '#14edff'))
  for (const flip of [true, false]) rays(p, w / 2, cut * 0.58, w, H, flip)
  dots(p, 0, 0, w, cut * 0.8, 5)
  for (let j = 0; j < 6; j += 2) {
    p.line(split[j], split[j + 1], split[j + 2], split[j + 3], ink, 15)
    p.line(split[j], split[j + 1], split[j + 2], split[j + 3], gold, 6)
  }
  const size = Math.min(wide ? sh * 0.162 : sh * 0.119, bw * (feed ? 0.126 : 0.1), 107)
  const logoY = top + size * 0.6
  const labelH = Math.min(94, sh * 0.223, bw * 0.16)
  for (let i = 0; i < 2; i++) {
    const id = ids[i],
      s = i ? 1 : -1,
      r = roster[id]
    const px = x + s * Math.min(wide ? bw * 0.24 : bw * 0.293, sh * 0.99)
    const ht = Math.min((sh - labelH * 0.65) * 3.3, bw * (wide ? 1.33 : 1.97)) * (id === 2 ? 0.91 : 1)
    const y = top + size * (wide ? 0.26 : 1.44) + Math.sin(now * 2 + i) * 3
    portrait(p, images[id], id, px, y, ht, i === 0, cut - y)
  }
  for (let i = 0; i < 2; i++) {
    const id = ids[i],
      s = i ? 1 : -1,
      r = roster[id]
    const ly = cy - labelH * 0.62
    const width = Math.min(bw * 0.427, sh * 0.93, 400)
    const xx = x + s * (wide ? Math.min(bw * 0.251, sh * 0.96) : bw * 0.252)
    c.save()
    c.translate(xx, ly)
    c.rotate(-0.04)
    if (!feed) zones.push(region(i ? 'cpu' : 'player', xx, ly, width, labelH * 1.15))
    bar(0, 0, width, labelH, ink, labelH * 0.12, !feed && i === Number(!!state.editEnemy) ? 4 : 0, gold)
    bar(0, -labelH * 0.5, width, 5, i ? pink : blue, 0)
    if (!feed && i !== Number(!!state.editEnemy)) {
      bar(width * 0.32, -labelH * 0.59, width * 0.32, labelH * 0.33, ink, 4, 2, i ? pink : blue)
      txt(i ? '换对手' : '换自己', width * 0.32, -labelH * 0.6, labelH * 0.21, white, 0, 0.06)
    }
    const badge = i ? 'CPU' : '1P',
      col = i ? pink : blue
    bar(-width * 0.324, -labelH * 0.18, width * 0.265, labelH * 0.46, col, 5)
    txt(badge, -width * 0.324, -labelH * 0.19, labelH * 0.29, ink, 1, 0.14, ink, 'center', width * 0.23)
    txt(r.name, width * 0.14, -labelH * 0.2, labelH * 0.38, white, 1, 0.09, white, 'center', width * 0.61)
    txt(
      (feed ? '' : rank(id) + '  ') + r.type + '  /  ' + r.skill,
      0,
      labelH * 0.235,
      labelH * 0.228,
      col,
      0,
      0.03,
      ink,
      'center',
      width * 0.9,
    )
    c.restore()
  }
  versus(p, x, top + sh * 0.555, Math.min(111, bw * 0.15, sh * 0.235))
  title(p, x, logoY + 6, size)
  c.restore()
  rect(0, cut, w, H - cut, ink)
  c.save()
  for (let j = -H; j < w + H; j += 40) bar(j, cut + (H - cut) / 2, 13, H - cut, '#201e38', 0.26 * (H - cut))
  c.restore()
  rect(0, cut - 4, w, 9, ink)
  rect(0, cut + 5, w, 3, '#565372')
  if (feed) {
    const z = region('enter', x, b.bottom - 40 - 55, Math.min(454, bw - 18), 110)
    button(p, z, state.battle ? '继续对战' : '上场开打', gold, 'fist', pressed === 'enter')
    zones.push(z)
    return zones
  }
  const bottom = b.bottom - 15,
    space = bottom - cut
  const bhit = Math.min(115, Math.max(88, space * 0.238))
  const btnY = bottom - bhit / 2
  const cardH = Math.min(211, Math.max(78, space - bhit - (wide ? 60 : 100)), bw * 0.323)
  const rowY = cut + (space - bhit) * 0.56
  const nav = Math.min(84, bw * 0.093),
    page = state.page || 0
  const allW = Math.min(bw - 2 * nav - 12, cardH * 6.15, 1050)
  const cell = allW / pageSize,
    cardW = cell - Math.min(14, cell * 0.105)
  const zHeight = cardH
  for (const side of [-1, 1]) {
    const px = x + side * (allW + nav) * 0.5,
      key = side < 0 ? 'prev' : 'next',
      d = nav * 0.21
    zones.push(region(key, px, rowY, nav, cardH))
    c.save()
    c.translate(px, rowY)
    c.scale(side, 1)
    poly([-d, -1.5 * d, d * 0.95, 0, -d, 1.5 * d, -d * 0.41, 0], pressed === key ? white : gold)
    c.restore()
  }
  for (let slot = 0; slot < pageSize; slot++) {
    const i = page * pageSize + slot,
      px = x + (slot - 2) * cell,
      r = roster[i],
      sel = ids.indexOf(i),
      color = sel < 0 ? '#5c597a' : sel ? pink : blue
    const py = rowY + (pressed === 'id' + i ? 4 : 0)
    c.save()
    c.translate(px, py)
    const sk = Math.min(13, cardH * 0.077)
    bar(0, 4, cardW, cardH, '#030313', sk, 6)
    bar(0, 0, cardW, cardH, r.ink, sk, sel < 0 ? 4 : 8, color)
    c.save()
    bar(0, -cardH * 0.16, cardW - 5, cardH * 0.53, r.color, sk * 0.55)
    portrait(
      p,
      images[i],
      i,
      0,
      -cardH * 0.48,
      Math.min(cardW * 4.58, cardH * (compact(i) ? 3.12 : 3.52)),
      false,
      cardH * 0.816,
      cardW - sk * 1.48,
    )
    bar(-sk * 0.8, cardH * 0.39, cardW - 2, cardH * 0.215, '#100e24fb', sk * 0.2)
    txt(
      r.name,
      -sk,
      cardH * 0.374,
      Math.min(24, cardH * 0.18, cardW * 0.183),
      white,
      0,
      0.1,
      ink,
      'center',
      cardW * 0.89,
    )
    c.restore()
    const badge = rank(i),
      grade = badge === 'SS' ? gold : badge === 'S' ? '#ff86cc' : badge === 'A' ? blue : white
    const sz = Math.min(21, cardW * 0.205)
    bar(cardW * 0.33, -cardH * 0.405, sz * 1.53, sz * 1.27, ink, 2)
    txt(badge, cardW * 0.33, -cardH * 0.405, sz, grade, 0, 0.09)
    if (locked(state, i) && !state.editEnemy) {
      bar(0, -cardH * 0.103, cardW - 4, cardH * 0.768, '#100d255a', sk * 0.76)
      bar(0, 0, cardW * 0.95, cardH * 0.25, ink, 3)
      const n = Math.min(cardH * 0.18, cardW * 0.2)
      const ax = -cardW * 0.28
      disc(ax, -n * 0.16, n * 0.31, ink, 2, gold)
      rect(ax - n * 0.45, -n * 0.08, n * 0.9, n * 0.61, gold)
      txt('Q版', cardW * 0.1, 0, n, gold, 0, 0.05, ink, 'center', cardW * 0.56)
    }
    if (sel >= 0) {
      bar(-cardW * 0.5 + 31 + sk, -cardH * 0.5 + 9, 60, 32, color, 5, 3)
      txt(sel ? 'CPU' : '1P', -cardW * 0.5 + 31 + sk, -cardH * 0.5 + 8, 20, ink, 1, 0.12)
    }
    c.restore()
    zones.push(region('id' + i, px, rowY, cell - 3, zHeight))
  }
  const gap = rowY - cardH * 0.5 - cut
  const gy = cut + gap * 0.56
  const info = (state.editEnemy ? '选择对手' : '选择斗士') + '  ' + (page + 1) + '/4    ' + groups[page]
  const progress =
    (state.saveFailed ? '暂存  ' : '胜 +' + winPoints[state.difficulty] + '   ') + '积分 ' + state.points
  const scale = Math.min(25, Math.max(17, gap * 0.57))
  const half = Math.min(bw * 0.45, allW * 0.52)
  txt(info, x - half, gy, scale, white, 0, 0.05, ink, 'left', half * 1.22)
  txt(progress, x + half, gy, scale, gold, 0, 0.05, ink, 'right', half * 0.73)
  const btnW = Math.min(bw - 26, Math.max(allW, 540), 900)
  const gapTop = rowY + cardH * 0.5,
    free = btnY - bhit / 2 - gapTop
  if (free > 43) {
    const focus = state.editEnemy ? state.second : state.first,
      chosen = roster[focus]
    txt(
      'MP ' + mana[focus] + '    /    ' + arts[focus].length + ' 招    /    必杀 ' + chosen.ult,
      x,
      gapTop + free * 0.49,
      Math.min(23, free * 0.52),
      '#e3dffa',
      0,
      0.02,
      ink,
      'center',
      bw * 0.95,
    )
  }
  const left = region('start', x - btnW * 0.292, btnY, btnW * 0.399, bhit)
  const duel = region('help', x + btnW * 0.052, btnY, btnW * 0.25, bhit)
  const right = region('auto', x + btnW * 0.346, btnY, btnW * 0.29, bhit)
  button(p, left, '人机对战', gold, 'fist', pressed === 'start')
  button(p, duel, '出招表', '#1466c7', null, pressed === 'help')
  button(p, right, 'AI 乱斗', '#7350e9', null, pressed === 'auto')
  zones.push(left, duel, right)
  if (h.platform === 'toy' && wide && bw > 1190)
    txt(
      '按 Z 双人对战',
      x + btnW * 0.5 + 91,
      btnY,
      21,
      white,
      0,
      0.05,
      ink,
      'center',
      Math.min(160, bw * 0.5 - btnW * 0.5 - 18),
    )
  if (state.locked != null) {
    const W = Math.min(bw * 0.95, 620),
      Hbox = Math.min(440, bh * 0.8),
      mid = top + bh / 2
    const triple = state.gate === 'triple'
    rect(0, 0, w, H, '#07051bbf')
    bar(x, mid, W, Hbox, ink, 8, 4, gold)
    txt('解锁 Q 版斗士', x, mid - Hbox * 0.32, Math.min(44, Hbox * 0.114), gold, 1, 0.1)
    txt(
      '冬装鲸  /  小白龙  /  工牌鲸',
      x,
      mid - Hbox * 0.157,
      Math.min(29, Hbox * 0.078),
      white,
      0,
      0,
      ink,
      'center',
      W * 0.93,
    )
    txt(
      triple ? '关注作者并三连 ' + state.video : '关注本作 UP 主后，回来检测',
      x,
      mid,
      Math.min(28, Hbox * 0.072),
      blue,
      0,
      0,
      ink,
      'center',
      W * 0.91,
    )
    txt(
      state.notice || '一次检测，三人同时解锁',
      x,
      mid + Hbox * 0.13,
      Math.min(25, Hbox * 0.068),
      white,
      0,
      0,
      ink,
      'center',
      W * 0.9,
    )
    const back = region('back', x - W * 0.244, mid + Hbox * 0.33, W * 0.39, Hbox * 0.209)
    const check = region('check', x + W * 0.204, mid + Hbox * 0.33, W * 0.48, Hbox * 0.209)
    button(p, back, '返回', '#654abb')
    button(p, check, state.checking ? '检测中' : '检测解锁', gold)
    return [back, check]
  }
  audioButtons(p, b, state, zones)
  const dw = Math.min(190, bw * 0.211),
    dx = b.right - dw * 0.5 - 7
  const dy = top + 43
  const color = [null, '#91ffbf', blue, gold, '#ff6689'][state.difficulty]
  bar(dx, dy, dw, 62, ink, 6, 3, color)
  txt(
    '电脑 ' + levels[state.difficulty] + ' ›',
    dx,
    dy - 2,
    Math.min(28, dw * 0.155),
    color,
    0,
    0.05,
    ink,
    'center',
    dw * 0.93,
  )
  zones.push(region('level', dx, dy, dw + 10, 86))
  return zones
}
export function audioButtons(p, b, state, zones) {
  const y = b.top + 43,
    n = Math.min(78, (b.right - b.left) * 0.112)
  for (const [i, key] of ['sound', 'music'].entries()) {
    const x = b.left + n * (i + 0.5),
      off = state.mute || (i && state.musicOff)
    p.disc(x, y, n * 0.414, ink, 3, off ? '#a1a0bc' : white)
    if (!i) p.icon(state.mute ? 'mute' : 'sound', x, y, n * 0.47, white)
    else {
      const col = off ? '#a1a0bc' : gold,
        r = n * 0.14
      for (const k of [-1, 1]) {
        p.disc(x + k * r - 4, y + r - k * 2, r * 0.61, col)
        p.line(x + k * r, y + r - k * 2, x + k * r, y - r - k * 2, col, 4)
      }
      p.line(x - r - 2, y - r + 2, x + r + 2, y - r - 2, col, 6)
      if (off) p.line(x - 15, y - 15, x + 15, y + 15, pink, 4)
    }
    zones.push(region(key, x, y, n, 86))
  }
}
