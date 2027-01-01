import { units, formation, maxCount, fieldCount, times, roomLimit, validSides } from './troops.js'
import { maps, teamNames, teamColors } from './maps.js'
import { pen, ink, white, gold, region, button } from './paint.js'
import { roster } from './combat.js'
import { head } from './rig.js'
import { levels } from './progress.js'
const oneEach = (draft) => draft.teams.every((row) => row.every((n) => n === 1))
export function adjust(draft, key) {
  const { sides, captains } = draft
  const slot = Number(key.split('-')[1])
  if (draft.pick != null) {
    if (key === 'discard') delete draft.pick
    if (key.startsWith('pick-') && roster[slot] && slot !== captains[0]) {
      const other = captains.indexOf(slot)
      if (other > 0) captains[other] = captains[draft.pick]
      captains[draft.pick] = slot
      delete draft.pick
    }
    return
  }
  if (key === 'army' || key === 'room' || key === 'room-confirm') {
    draft.army = key === 'army'
    if (draft.army && draft.teams.length > 2 && !sides.some((t) => t >= 2)) {
      draft.teams.length = 2
      draft.pair = 0
    }
  }
  if ((key === 'add' || key === 'add-seat') && sides.length < roomLimit) {
    captains.push(roster.findIndex((_, id) => !captains.includes(id)))
    const side = (sides[0] + 1) % 4
    sides.push(side)
    if (side >= 2) while (draft.teams.length < 4) draft.teams.push([0, 0, 0])
  }
  if (slot >= 0 && slot < sides.length) {
    if (key.startsWith('change-') && slot) draft.pick = slot
    if (key.startsWith('remove-') && slot) {
      sides.splice(slot, 1)
      captains.splice(slot, 1)
    }
    if (key.startsWith('team-')) {
      sides[slot] = (sides[slot] + 1) % 4
      if (sides[slot] >= 2) while (draft.teams.length < 4) draft.teams.push([0, 0, 0])
    }
  }
  if (key === 'solo' || key === 'squad') {
    const full = key === 'squad' && oneEach(draft)
    for (const row of draft.teams)
      for (let i = 0; i < row.length; i++) row[i] = full ? maxCount[i] : Number(key === 'squad')
  } else if (key === 'clock') draft.seconds = times[(times.indexOf(draft.seconds) + 1) % times.length]
  else if (key === 'difficulty') draft.difficulty = (draft.difficulty % 4) + 1
  else if (key === 'map') draft.map = (draft.map + 1) % maps.length
  else if (key === 'count') {
    while (captains.length < 4) captains.push(roster.findIndex((_, id) => !captains.includes(id)))
    draft.sides = captains.map((_, i) => i % 4)
    while (draft.teams.length < 4) draft.teams.push([...draft.teams[draft.teams.length % 2]])
    draft.pair = 2
  } else if (key === 'pair' && draft.teams.length > 2) draft.pair = 2 - draft.pair
  else if (key === 'reset') {
    draft.captains = [captains[0], captains[1] ?? roster.findIndex((_, id) => id !== captains[0])]
    draft.sides = [0, 1]
    draft.teams.length = 2
    draft.pair = 0
  } else if (key === 'mirror') draft.teams = draft.teams.map(() => [...draft.teams[draft.pair]])
  else if (/^[+-][0123][012]$/.test(key)) {
    const row = draft.teams[+key[1]],
      i = +key[2]
    if (!row) return
    row[i] = Math.max(0, Math.min(maxCount[i], row[i] + (key[0] === '+' ? 1 : -1)))
  }
}
export function openPlan(state) {
  const ids = [state.first, state.second]
  for (let i = 2; i < (state.plan?.sides?.length || 2); i++) {
    const saved = state.plan?.captains?.[i]
    ids.push(roster[saved] && !ids.includes(saved) ? saved : roster.findIndex((_, id) => !ids.includes(id)))
  }
  state.draft = { ...formation(state.plan), captains: ids, pair: 0, difficulty: state.difficulty }
  if (state.draft.teams.length === 3) state.draft.teams.push([0, 0, 0])
}
export function unitSprite(c, img, type, side, frame, x, foot, size, dir) {
  if (!img) {
    c.save()
    c.fillStyle = teamColors[side]
    c.strokeStyle = ink
    c.lineWidth = size * 0.04
    c.beginPath()
    c.arc(x, foot - size * 0.4, size * 0.33, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + size * 0.4 + 'px sans-serif'
    c.fillText(units[type].name[0], x, foot - size * 0.4)
    c.restore()
    return
  }
  const cell = img.width / 8
  if (dir < 0) {
    c.save()
    c.scale(-1, 1)
    x = -x
  }
  c.drawImage(
    img,
    cell * (frame + 4 * (side % 2)) + 1,
    cell * (type + 3 * Math.floor(side / 2)) + 1,
    cell - 2,
    cell - 2,
    x - size * (frame === 3 ? 0.43 : 0.5),
    foot - size * 0.934,
    size,
    size,
  )
  if (dir < 0) c.restore()
}
export function formationScreen(h, state, images, pressed) {
  const p = pen(h),
    { bar, txt, poly, rect, c, disc, line } = p,
    b = h.box,
    d = state.draft
  if (d.pick != null) return lineupScreen(h, p, d, images, pressed)
  if (!d.army) return playerRoom(h, p, d, images, pressed)
  const w = Math.min(b.right - b.left, 1220),
    land = w > (b.bottom - b.top) * 1.08
  const H = Math.min(b.bottom - b.top, land ? 760 : 1240)
  const x = (b.left + b.right) / 2,
    top = (b.top + b.bottom - H) / 2
  const zones = [],
    at = (n) => top + H * n
  const text = (s, a, y, n, color = white, limit = w) => txt(s, a, y, n, color, 1, 0.06, ink, 'center', limit)
  const colors = teamColors,
    base = ['#126b47', '#b33323', '#895214', '#5d5b51']
  rect(0, 0, h.w, h.h, '#221c17')
  for (const side of [0, 1]) {
    const edge = side ? h.w : 0
    poly(
      [edge, 0, x + H * 0.16, 0, x - H * 0.16, h.h, edge, h.h],
      p.gradient(edge, 0, x, h.h, side ? '#622b21' : '#214f3d', '#241d17'),
    )
    for (let n = 0; n < 22; n++) {
      const a = edge + (side ? -1 : 1) * n * 14
      line(a, 0, a - H * 0.62, h.h, '#ffffff08', 6)
    }
  }
  const four = d.teams.length > 2
  const sides = [d.pair, d.pair + 1]
  for (const side of sides) {
    const members = d.sides.filter((t) => t === side).length
    const xx = x + (side % 2 ? 1 : -1) * w * 0.253,
      yy = at(0.176)
    const tall = H * 0.114
    bar(xx, yy, w * 0.459, tall, base[side], 6, 3, colors[side])
    text(
      teamNames[side] + ' · ' + members + ' 名主将',
      xx,
      yy - tall * 0.18,
      Math.min(tall * 0.38, w * 0.046),
      white,
      w * 0.43,
    )
    const n = fieldCount(d.teams[side])
    text(
      members
        ? '出战 ' + n + '  后备 ' + (d.teams[side].reduce((a, b) => a + b, 0) - n)
        : '无人选此队，不出兵',
      xx,
      yy + tall * 0.23,
      Math.min(tall * 0.29, w * 0.036),
      white,
      w * 0.41,
    )
  }
  text('VS', x, at(0.176), Math.min(38, w * 0.049), gold)
  const rh = H * 0.151,
    sz = Math.min(w * 0.098, rh * 0.63, 81)
  for (const [type, u] of units.entries()) {
    const y = at(0.324 + 0.155 * type)
    bar(x, y, w * 0.967, rh * 0.93, '#201e19ee', 5, 2, '#806748')
    for (const side of sides) {
      const sign = side % 2 ? 1 : -1,
        anchor = x + sign * w * 0.32,
        count = d.teams[side][type]
      const stack = rh > w * 0.2
      const imageSize = stack ? Math.min(rh * 0.62, w * 0.16) : Math.min(rh * 0.91, w * 0.115)
      const tx = x + sign * w * (stack ? 0.084 : 0.14)
      unitSprite(
        c,
        images['troops.png'],
        type,
        side,
        0,
        tx,
        y + (stack ? rh * 0.415 : imageSize * 0.44),
        imageSize,
        -sign,
      )
      text(String(count), anchor, y, Math.min(50, sz * 0.75), count ? white : '#b0a18e')
      for (const j of [-1, 1]) {
        const k = (j < 0 ? '-' : '+') + side + type,
          disabled = j < 0 ? !count : count >= maxCount[type]
        const xx = anchor + j * w * 0.099
        const z = region(k, xx, y, Math.min(w * 0.157, sz * 1.42), rh * 0.87)
        zones.push(z)
        const hot = pressed === k
        bar(
          xx,
          y,
          sz,
          sz,
          disabled ? '#36312a' : hot ? white : base[side],
          3,
          2,
          disabled ? '#605344' : colors[side],
        )
        const color = disabled ? '#9c8e78' : hot ? ink : white
        rect(xx - sz * 0.217, y - sz * 0.044, sz * 0.434, sz * 0.088, color)
        if (j > 0) rect(xx - sz * 0.044, y - sz * 0.217, sz * 0.088, sz * 0.434, color)
      }
    }
    if (rh > w * 0.2) {
      text(u.name + ' · ' + u.note, x, y - rh * 0.292, Math.min(w * 0.041, rh * 0.22), gold, w * 0.335)
      continue
    }
    const n = Math.min(w * 0.039, rh * 0.33)
    text(u.name, x, y - n * 0.35, n, gold, w * 0.156)
    text(u.note, x, y + n * 0.62, n * 0.65, '#ebddc4', w * 0.136)
  }
  const choice = (k, label, offset, y, width, ht, col) => {
    const z = region(k, x + offset * w, at(y), width * w, H * ht)
    zones.push(z)
    button(p, z, label, col, null, pressed === k)
  }
  choice('room', '回房间', -0.363, 0.055, 0.27, 0.09, '#665143')
  const map = maps[d.map]
  choice('map', map.name + ' · ' + map.size + '  >', 0, 0.055, 0.44, 0.09, '#775022')
  if (four)
    choice('pair', d.pair ? '看绿红队' : '看金白队', 0.363, 0.055, 0.27, 0.09, d.pair ? '#665143' : '#5d5b51')
  else text('兵力设置', x + w * 0.36, at(0.055), Math.min(H * 0.05, w * 0.05), gold)
  choice('difficulty', '电脑 ' + levels[d.difficulty], -0.362, 0.781, 0.262, 0.09, '#534437')
  choice('clock', d.seconds ? d.seconds + ' 秒' : '不限时', -0.133, 0.781, 0.193, 0.09, '#534437')
  choice('solo', '清兵', 0.058, 0.781, 0.183, 0.09, '#494136')
  choice('squad', oneEach(d) ? '满编' : '各一队', 0.247, 0.781, 0.198, 0.09, '#1b694d')
  choice('mirror', '同步', 0.42, 0.781, 0.146, 0.09, '#494136')
  text(
    '同队主将共用兵力  ·  同步将左队兵力复制给各队',
    x,
    at(0.862),
    Math.min(22, w * 0.033, H * 0.036),
    '#ddcebb',
    w * 0.93,
  )
  choice('room-confirm', '确认兵力', -0.29, 0.94, 0.397, 0.108, '#645142')
  choice('fight', '开战', 0.194, 0.94, 0.56, 0.108, gold)
  return zones
}

function playerRoom(h, p, d, images, pressed) {
  const { bar, rect, txt, disc } = p,
    b = h.box
  const x = (b.left + b.right) / 2,
    w = Math.min(b.right - b.left, 1230),
    H = Math.min(b.bottom - b.top, 1350)
  const at = (t) => (b.top + b.bottom) / 2 + H * (t - 0.5)
  const land = w > H * 1.02
  const zones = []
  function text(s, cx, y, font, color, max = w) {
    txt(s, cx, y - font * 0.06, font, color, 0, 0.05, ink, 'center', max)
  }
  function choice(key, title, offset, t, width, height, color) {
    const z = region(key, x + w * offset, at(t), w * width, H * height)
    button(p, z, title, color, null, pressed === key)
    zones.push(z)
  }
  rect(0, 0, h.w, h.h, ink)
  for (let i = -h.h; i < h.w + h.h; i += 46) bar(i, h.h / 2, 15, h.h, '#2a231e', h.h * 0.28)
  const count = d.sides.length
  const valid = validSides(d.sides)
  const ordered = count === 2 && d.sides.every((v, i) => v === i)
  text('对战房间', x - w * 0.295, at(0.055), H * 0.067, gold, w * 0.36)
  text(count + ' / ' + roomLimit, x + w * 0.012, at(0.055), H * 0.04, white, w * 0.176)
  if (count < roomLimit) choice('add', '＋ 加入电脑', 0.314, 0.055, 0.345, 0.091, '#18714b')
  else text('房间已满', x + w * 0.314, at(0.055), H * 0.044, teamColors[0], w * 0.32)
  const cols = land ? 4 : 2,
    rows = Math.ceil(roomLimit / cols)
  const cw = (w * 0.964) / cols,
    rh = (H * 0.538) / rows
  for (let i = 0; i < roomLimit; i++) {
    const cx = x + ((i % cols) - (cols - 1) / 2) * cw,
      cy = at(0.125) + (Math.floor(i / cols) + 0.5) * rh
    const id = d.captains[i],
      side = d.sides[i],
      accent = teamColors[side]
    const active = i < count,
      next = i === count
    const bg = ['#164735', '#622b23', '#674718', '#474640']
    bar(
      cx,
      cy,
      cw * 0.949,
      rh * 0.884,
      active ? bg[side] : next ? '#284337' : '#342c26',
      4,
      active || next ? 2 : 1,
      active ? accent : next ? teamColors[0] : '#59493a',
    )
    if (!active) {
      text(
        next ? '＋ 加入电脑' : '空位',
        cx,
        cy,
        Math.min(rh * 0.32, cw * 0.132),
        next ? teamColors[0] : '#998a79',
        cw * 0.85,
      )
      if (next) zones.push(region('add-seat', cx, cy, cw * 0.96, rh * 0.94))
      continue
    }
    const face = Math.min(cw * 0.254, rh * 0.76)
    const fx = cx - cw * 0.322
    disc(fx, cy, face * 0.52, ink, 2, accent)
    head(p, images, id, fx, cy, face)
    const tx = cx + cw * 0.035
    text(roster[id].name, tx, cy - rh * 0.184, Math.min(rh * 0.34, cw * 0.115), white, cw * 0.435)
    const label = i ? 'CPU ' + i : '1P'
    text(label, tx - cw * 0.126, cy + rh * 0.169, Math.min(rh * 0.25, cw * 0.078), accent, cw * 0.2)
    const teamX = tx + cw * 0.12
    bar(teamX, cy + rh * 0.173, cw * 0.231, rh * 0.344, accent, 3)
    text(teamNames[side] + ' ›', teamX, cy + rh * 0.173, Math.min(rh * 0.238, cw * 0.087), ink, cw * 0.207)
    zones.push(region('team-' + i, teamX, cy + rh * 0.21, cw * 0.31, rh * 0.49))
    if (i) {
      text('×', cx + cw * 0.383, cy, Math.min(rh * 0.49, cw * 0.173), white)
      zones.push(region('remove-' + i, cx + cw * 0.387, cy, cw * 0.182, rh * 0.87))
      zones.push(region('change-' + i, cx - cw * 0.091, cy, cw * 0.766, rh * 0.9))
    }
  }
  text(
    !valid ? '至少两支队伍才能开战，点队色切换' : '点头像换角色  ·  点队色换队  ·  同色是队友',
    x,
    at(0.691),
    Math.min(H * 0.034, w * 0.041),
    valid ? '#edddc7' : gold,
    w * 0.95,
  )
  choice('map', maps[d.map].name + ' ›', -0.35, 0.775, 0.267, 0.093, '#845421')
  choice('difficulty', '电脑 ' + levels[d.difficulty], -0.09, 0.775, 0.246, 0.093, '#684533')
  choice('clock', d.seconds ? d.seconds + ' 秒' : '不限时', 0.143, 0.775, 0.211, 0.093, '#534437')
  choice('army', '小兵 ›', 0.37, 0.775, 0.223, 0.093, '#226854')
  choice('back', '返回', -0.38, 0.917, 0.207, 0.115, '#5b4a3c')
  choice(
    ordered ? 'count' : 'reset',
    ordered ? '四队混战' : '重置单挑',
    -0.115,
    0.917,
    0.29,
    0.115,
    '#714330',
  )
  choice('fight', '开战', 0.26, 0.917, 0.448, 0.115, valid ? gold : '#534437')
  return zones
}

function lineupScreen(h, p, edit, images, pressed) {
  const { bar, rect, txt, disc } = p,
    b = h.box,
    x = (b.left + b.right) / 2
  const w = Math.min(b.right - b.left, 1180),
    H = Math.min(b.bottom - b.top, 1320)
  const y = (t) => (b.top + b.bottom) / 2 + H * (t - 0.5)
  const zones = []
  const name = (s, cx, cy, font, max, col) =>
    txt(s, cx, cy - font * 0.06, font, col, 0, 0.05, ink, 'center', max)
  rect(0, 0, h.w, h.h, ink)
  name(
    '电脑 ' + edit.pick + '  ·  ' + teamNames[edit.sides[edit.pick]] + '选将',
    x,
    y(0.068),
    H * 0.072,
    w * 0.87,
    gold,
  )
  name('点角色换将，已出战的电脑会交换位置', x, y(0.15), H * 0.035, w * 0.91, white)
  const cw = w * 0.192,
    row = H * 0.168,
    stacked = row > cw * 0.83
  for (const [id, hero] of roster.entries()) {
    const cx = x + ((id % 5) - 2) * cw,
      cy = y(0.275) + Math.floor(id / 5) * row
    const slot = edit.captains.indexOf(id),
      chosen = slot > 0
    const focus = chosen && slot === edit.pick
    const color =
      slot === 0
        ? teamColors[edit.sides[0]]
        : focus
          ? gold
          : chosen
            ? teamColors[edit.sides[slot]]
            : '#655448'
    bar(
      cx,
      cy,
      cw * 0.94,
      row * 0.88,
      slot === 0 ? '#194a38' : chosen ? '#722c22' : '#3d322b',
      3,
      focus ? 4 : 2,
      color,
    )
    const size = Math.min(row * (stacked ? 0.56 : 0.77), cw * (stacked ? 0.69 : 0.39))
    head(p, images, id, cx - (stacked ? 0 : cw * 0.25), cy - (stacked ? row * 0.115 : 0), size)
    name(
      hero.name,
      cx + (stacked ? 0 : cw * 0.19),
      cy + (stacked ? row * 0.29 : 0),
      row * (stacked ? 0.235 : 0.32),
      cw * (stacked ? 0.87 : 0.5),
      focus ? gold : white,
    )
    if (chosen || slot === 0) {
      const r = Math.min(row * 0.17, cw * 0.119)
      disc(cx - cw * 0.38, cy - row * 0.29, r, color)
      name(slot === 0 ? '我' : String(slot), cx - cw * 0.38, cy - row * 0.29, r * 1.45, r * 1.75, ink)
    }
    if (slot !== 0) zones.push(region('pick-' + id, cx, cy, cw * 0.98, row * 0.97))
  }
  const back = region('discard', x, y(0.936), w * 0.52, H * 0.099)
  button(p, back, '返回房间', '#634b38', null, pressed === 'discard')
  zones.push(back)
  return zones
}
