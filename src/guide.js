import { keyLabel } from './keymap.js'
import { arts } from './arts.js'
import { roster } from './combat.js'
import { head } from './rig.js'
import { measurements } from './measurements.js'
import { lesson, skillNote } from './training.js'
import { ink, white, gold, jade, button, region } from './paint.js'

export function guidePanel(p, h, state, images) {
  const { txt, bar, rect } = p,
    { first: id, guide, guideIndex: index } = state
  const combo = guide === 'combo',
    hero = roster[id],
    data = measurements[id]
  const b = h.box,
    w = Math.min(1190, (b.right - b.left) * 0.94),
    height = Math.min(b.bottom - b.top, w * 2.12)
  const cx = (b.right + b.left) / 2,
    y = (t) => (b.top + b.bottom) / 2 + (t - 0.5) * height
  const wide = w > height * 1.1,
    n = Math.min(height * 0.044, w * 0.046)
  const zones = []
  const text = (s, x, t, size, col = white, max = 0.94, align = 'center') =>
    txt(s, cx + x * w, y(t), n * size, col, 0, 0, ink, align, w * max)
  const e = arts[id][index],
    route = combo && lesson(id, index)
  const m = combo ? data.routes[index] : data.skill[e.key]
  const title = combo ? '连招教学' : '技能数值'
  const r = n * 1.52
  head(p, images, id, cx - w * 0.5 + r, y(0.072), r * 2)
  text(hero.name, -0.5 + (r * 2.4) / w, 0.07, 1.37, white, 0.37, 'left')
  text(title, 0.49, 0.067, 1.57, gold, 0.35, 'right')
  const list = combo
    ? ['近身两拳', lesson(id, 1).name]
    : arts[id].map((a) => keyLabel(h.bindings, 0, a.key) + ' ' + a.label)
  const tabW = w / list.length,
    tabH = Math.min(101, height * 0.111)
  list.forEach((label, i) => {
    const x = cx - w / 2 + tabW * (i + 0.5)
    const z = region('guide-tab-' + i, x, y(0.192), tabW - 6, tabH)
    zones.push(z)
    bar(
      x,
      z.y,
      tabW - 12,
      tabH - 5,
      i === index ? gold : '#46392c',
      6,
      2,
      i === index ? '#fff0a3' : '#806644',
    )
    txt(label, x, z.y - 1, n * 1.12, i === index ? ink : white, 0, 0.07, ink, 'center', tabW - 24)
  })
  const stats = combo
    ? [
        ['实测伤害', m.damage],
        ['消耗', m.mp + ' MP'],
        ['起手距离', route.distance],
      ]
    : [
        ['实测伤害', m.damage || '召唤'],
        ['消耗', e.mp + ' MP'],
        ['主击削防', e.pressure],
      ]
  bar(cx, y(0.344), w * 0.994, height * 0.145, '#181612', 6, 2, '#766044')
  stats.forEach(([label, value], i) => {
    const x = (i - 1) * 0.328
    text(label, x, 0.309, 0.81, '#eddbbb', 0.3)
    text(String(value), x, 0.37, 1.39, [gold, jade, white][i], 0.3)
    if (i) rect(cx + (x - 0.164) * w, y(0.302), 2, height * 0.082, '#655038')
  })
  const row = (t, label, value, col = white) => {
    text(label, -0.47, t, 0.9, '#e8c396', 0.26, 'left')
    text(value, 0.47, t, 1, col, 0.65, 'right')
  }
  if (combo) {
    const cell = w / route.taps.length
    route.taps.forEach((tap, i) => {
      const x = (i + 0.5) / route.taps.length - 0.5
      const last = i === route.taps.length - 1
      bar(
        cx + x * w,
        y(0.51),
        cell * 0.85,
        height * 0.132,
        last ? '#883825' : '#245040',
        6,
        2,
        last ? gold : '#629479',
      )
      text(
        tap.label + ' ' + keyLabel(h.bindings, 0, tap.key),
        x,
        0.485,
        1.17,
        last ? gold : white,
        0.74 / route.taps.length,
      )
      text(
        '第 ' + tap.tick + ' 帧' + (tap.tick === 1 ? '' : '  ' + ((tap.tick - 1) / 60).toFixed(2) + 's'),
        x,
        0.543,
        0.86,
        white,
        0.76 / route.taps.length,
      )
      if (i) text('›', x - 0.5 / route.taps.length, 0.51, 1.36, gold)
    })
    row(0.618, '按键时机', route.tip, gold)
    row(0.689, '对手翻滚', m.escape)
    row(0.758, '实战打法', route.strategy, jade)
    text(
      '每秒 60 帧  ·  同线站桩实测  ·  ' + (route.taps[0].key === 'jump' ? '另耗 8 SP' : m.count + ' 次扣血'),
      0,
      0.829,
      0.81,
      '#e6d5b9',
    )
  } else {
    const parts = m.parts.includes('+') ? m.parts : ''
    const title = e.name + '   ' + e.command + '   ' + (m.ground ? '地面释放' : '可空放')
    text(title, 0, 0.459, 1.04, gold)
    const fields = [
      ['前摇 / 后摇', m.startup + ' / ' + e.recovery + ' 帧'],
      ['优先级 / 霸体', e.priority + ' / ' + e.armor + ' 帧'],
      ['反弹 / 弹抗', e.reflect + ' / ' + e.resistance],
      ['1P / 2P', keyLabel(h.bindings, 0, e.key) + ' / ' + keyLabel(h.bindings, 1, e.key)],
    ]
    for (const [i, [label, value]] of fields.entries()) {
      const x = ((i % 2) - 0.5) * 0.495,
        t = 0.526 + Math.floor(i / 2) * 0.066
      bar(cx + x * w, y(t), w * 0.479, height * 0.059, '#403629', 3)
      text(label, x - 0.221, t, 0.85, '#e8c396', 0.25, 'left')
      text(value, x + 0.221, t, 0.93, white, 0.19, 'right')
    }
    row(0.666, '首段范围', m.reach, jade)
    row(
      0.728,
      '测距 ' + m.distance,
      m.frames ? '第 ' + m.frames + ' 帧命中' + (parts ? '  ·  ' + parts : '') : '分身独立出招',
    )
    const hint = skillNote(id, e)
    const split = !wide && hint.length > 21 ? hint.search(/[，。]/) : -1
    if (split > 0) {
      text(hint.slice(0, split), 0, 0.782, 0.89, gold)
      text(hint.slice(split + 1), 0, 0.825, 0.89, gold)
    } else text(hint, 0, 0.804, 0.93, gold)
  }
  const actions = [
    ['guide-list', '出招表', '#594c3d'],
    [combo ? 'guide-stats' : 'guide-combo', combo ? '技能数值' : '连招教学', '#256349'],
    [combo ? 'guide-play' : 'demo-' + e.key, '看慢放', gold],
  ]
  for (const [i, [key, label, color]] of actions.entries()) {
    const z = region(key, cx + ((i - 1) * w) / 3, y(0.924), w * 0.32, Math.min(108, height * 0.114))
    button(p, z, label, color, i === 2 ? 'play' : null)
    zones.push(z)
  }
  return zones
}

export function comboPanel(p, h, g, b, cx, w, height) {
  const { route } = g.demo
  const width = Math.min(w * 0.96, 930)
  const y = (t) => b.top + height * t
  const { bar, txt } = p
  bar(cx, y(0.123), width * 0.9, Math.min(132, height * 0.19), ink, 12, 3, gold)
  txt(
    route.name + '   ·   ' + (g.fighters[1].max - g.fighters[1].hp) + ' 伤害',
    cx,
    y(0.123) - 20,
    Math.min(41, height * 0.057),
    gold,
    0,
    0.07,
    ink,
    'center',
    width * 0.84,
  )
  txt(route.tip, cx, y(0.123) + 21, Math.min(27, height * 0.039), white, 0, 0, ink, 'center', width * 0.83)
  const cell = width / route.taps.length
  for (const [i, tap] of route.taps.entries()) {
    const x = cx + (i - (route.taps.length - 1) / 2) * cell
    const live = g.tick >= tap.tick && (!route.taps[i + 1] || g.tick < route.taps[i + 1].tick)
    const done = g.tick >= tap.tick
    bar(
      x,
      y(0.79),
      cell - 13,
      Math.min(108, height * 0.133),
      live ? gold : done ? '#225944' : ink,
      5,
      2,
      live ? white : '#c69554',
    )
    txt(
      tap.label + ' ' + keyLabel(h.bindings, 0, tap.key),
      x,
      y(0.79) - 16,
      Math.min(33, height * 0.05),
      live ? ink : white,
      0,
      0.06,
      ink,
      'center',
      cell - 26,
    )
    txt(
      '第 ' + tap.tick + ' 帧',
      x,
      y(0.79) + 17,
      Math.min(25, height * 0.036),
      live ? ink : white,
      0,
      0,
      ink,
      'center',
      cell - 26,
    )
  }
  const z = region('demo-back', cx, y(0.931), Math.min(w * 0.65, 400), Math.min(92, height * 0.099))
  button(p, z, '返回连招教学', '#493b2c', 'back')
  return [z]
}
