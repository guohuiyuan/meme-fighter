import { units, formation, maxCount, fieldCount, times } from './troops.js'
import { maps, teamNames, teamColors } from './maps.js'
import { pen, ink, white, gold, region, button } from './paint.js'
import { roster } from './combat.js'
import { head } from './rig.js'
import { levels } from './progress.js'
const oneEach = (draft) => draft.teams.every((row) => row.every((n) => n === 1))
export function adjust(draft, key) {
  if (key === 'solo' || key === 'squad') {
    const full = key === 'squad' && oneEach(draft)
    for (const row of draft.teams)
      for (let i = 0; i < row.length; i++) row[i] = full ? maxCount[i] : Number(key === 'squad')
  } else if (key === 'clock') draft.seconds = times[(times.indexOf(draft.seconds) + 1) % times.length]
  else if (key === 'difficulty') draft.difficulty = (draft.difficulty % 4) + 1
  else if (key === 'map') draft.map = (draft.map + 1) % maps.length
  else if (key === 'count') {
    if (draft.teams.length === 2) {
      draft.teams.push(...draft.teams.map((row) => [...row]))
      draft.pair = 2
    } else {
      draft.teams.length = 2
      draft.pair = 0
    }
  } else if (key === 'pair' && draft.teams.length === 4) draft.pair = 2 - draft.pair
  else if (/^hero[23]$/.test(key)) {
    const side = +key[4]
    let id = draft.captains[side]
    do id = (id + 1) % roster.length
    while (draft.captains.includes(id))
    draft.captains[side] = id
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
  for (let i = 2; i < 4; i++) {
    const saved = state.plan?.captains?.[i]
    ids.push(roster[saved] && !ids.includes(saved) ? saved : roster.findIndex((_, id) => !ids.includes(id)))
  }
  state.draft = { ...formation(state.plan), captains: ids, pair: 0, difficulty: state.difficulty }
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
  const four = d.teams.length === 4
  const sides = [d.pair, d.pair + 1]
  for (const side of sides) {
    const id = d.captains[side],
      sign = side % 2 ? 1 : -1,
      xx = x + sign * w * 0.253,
      yy = at(0.176)
    const tall = H * 0.114,
      r = Math.min(tall * 0.43, w * 0.066)
    bar(xx, yy, w * 0.459, tall, base[side], 6, 3, colors[side])
    if (side >= 2) zones.push(region('hero' + side, xx, yy, w * 0.459, tall))
    const face = xx + sign * (w * 0.222 - r - 6)
    disc(face, yy, r, ink, 3, white)
    head(p, images, id, face, yy, r * 1.96)
    const tx = xx - sign * r
    text(
      (side ? 'CPU  ' : '1P  ') + roster[id].name + (side >= 2 ? '  >' : ''),
      tx,
      yy - tall * 0.17,
      Math.min(tall * 0.39, w * 0.039),
      white,
      w * 0.42 - 2 * r,
    )
    text(
      teamNames[side] +
        '  出战 ' +
        fieldCount(d.teams[side]) +
        '  后备 ' +
        (d.teams[side].reduce((a, v) => a + v, 0) - fieldCount(d.teams[side])),
      tx,
      yy + tall * 0.23,
      Math.min(tall * 0.29, w * 0.034),
      white,
      w * 0.42 - 2 * r,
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
  choice('count', four ? '四队混战' : '双队对抗', -0.363, 0.055, 0.27, 0.09, four ? '#b14524' : '#665143')
  const map = maps[d.map]
  choice('map', map.name + ' · ' + map.size + '  >', 0, 0.055, 0.44, 0.09, '#775022')
  if (four)
    choice('pair', d.pair ? '看绿红队' : '看金白队', 0.363, 0.055, 0.27, 0.09, d.pair ? '#665143' : '#5d5b51')
  else text('人机布阵', x + w * 0.36, at(0.055), Math.min(w * 0.042, H * 0.052), gold)
  choice('difficulty', '电脑 ' + levels[d.difficulty], -0.362, 0.781, 0.262, 0.09, '#534437')
  choice('clock', d.seconds ? d.seconds + ' 秒' : '不限时', -0.133, 0.781, 0.193, 0.09, '#534437')
  choice('solo', four ? '清兵' : '单挑', 0.058, 0.781, 0.183, 0.09, '#494136')
  choice('squad', oneEach(d) ? '满编' : '各一队', 0.247, 0.781, 0.198, 0.09, '#1b694d')
  choice('mirror', '同步', 0.42, 0.781, 0.146, 0.09, '#494136')
  text(
    four
      ? d.pair
        ? '点头像换将  ·  同步将左队兵力复制给各队'
        : d.seconds
          ? '最后存活的主将获胜  ·  超时比剩余血量比例'
          : '主将出局后全队退场  ·  最后存活的主将获胜'
      : '点左上角切换四队  ·  点地图换场  ·  击倒主将获胜',
    x,
    at(0.862),
    Math.min(22, w * 0.033, H * 0.036),
    '#ddcebb',
    w * 0.93,
  )
  choice('back', '返回选人', -0.29, 0.94, 0.397, 0.108, '#645142')
  choice('fight', '开战', 0.194, 0.94, 0.56, 0.108, gold)
  return zones
}
