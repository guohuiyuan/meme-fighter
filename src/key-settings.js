import { actions, assign, keymap, keyLabel } from './keymap.js'
import { pen, region, gold, white, ink, jade, coral } from './paint.js'

const names = {
  up: '向上',
  left: '向左',
  down: '向下',
  right: '向右',
  attack: '攻击',
  jump: '跳跃',
  guard: '防御',
  roll: '翻滚',
  skill: '主招',
  lift: '上招',
  slam: '下招',
  ult: '必杀',
}
const footer = ['取消', '恢复默认', '保存']
const describe = (slot, action) => slot + 1 + 'P ' + names[action]
const size = actions.length
const count = size * 2

export function keyEditor(bindings) {
  const e = { draft: keymap(bindings), index: 0, capture: false, note: '', columns: 2 }
  e.select = (index) => {
    e.index = index
    e.note = ''
    e.capture = index < count
    if (index === count) return 'cancel'
    if (index === count + 1) {
      e.draft = keymap()
      e.note = '已恢复默认，保存后生效'
    }
    if (index === count + 2) return 'save'
  }
  e.key = (code) => {
    if (code === 'Escape') {
      if (!e.capture) return 'cancel'
      e.capture = false
      e.note = ''
      return
    }
    const i = e.index,
      slot = Math.floor(i / size),
      action = actions[i % size]
    if (e.capture) {
      const result = assign(e.draft, slot, action, code)
      if (!result) {
        e.note = '该键不可用，请换一个键或按 Esc 取消'
        return
      }
      e.capture = false
      e.note = describe(slot, action) + '  →  ' + keyLabel(e.draft, slot, action)
      if (result.taken && (slot !== result.other || action !== result.taken))
        e.note +=
          '    ' +
          describe(result.other, result.taken) +
          '  →  ' +
          keyLabel(e.draft, result.other, result.taken)
      return
    }
    if (code === 'Enter') return e.select(i)
    const n = e.columns,
      rows = size / n
    const x = i < count ? slot * n + (i % n) : i - count
    const y = i < count ? Math.floor((i % size) / n) : rows
    const width = y === rows ? 3 : 2 * n
    const dx = Number(code === 'ArrowRight') - Number(code === 'ArrowLeft')
    const dy = Number(code === 'ArrowDown') - Number(code === 'ArrowUp')
    if (code === 'Tab') e.index = i < count ? count + 2 : (i + 1) % (count + 3)
    if (dx || dy) {
      const row = (y + dy + rows + 1) % (rows + 1)
      const nextWidth = row === rows ? 3 : 2 * n
      const col = Math.round((((x + dx + width) % width) * (nextWidth - 1)) / (width - 1))
      e.index = row === rows ? count + col : Math.floor(col / n) * size + row * n + (col % n)
    }
    e.note = ''
  }
  return e
}

export function settingsButton(p, h, zones) {
  if (!h.keyboard) return
  const b = h.box,
    bw = b.right - b.left
  const left = b.left + (h.platform === 'xhs' ? 0 : Math.min(156, bw * 0.224))
  const w = Math.min(160, bw * 0.14),
    x = left + w / 2 + 10,
    y = b.top + 43
  p.bar(x, y, w, 60, ink, 6, 3, jade)
  p.txt(w > 115 ? 'Tab 键位' : '键位', x, y - 2, 27, jade, 0, 0.06, ink, 'center', w * 0.9)
  zones.push(region('settings', x, y, w, 80))
}

export function settingsPanel(h, e) {
  const { rect, bar, txt } = pen(h),
    b = h.box,
    zones = []
  const cx = (b.left + b.right) / 2,
    height = b.bottom - b.top
  const w = Math.min((b.right - b.left) * 0.94, height * 1.78)
  const n = (e.columns = w > height * 1.04 ? 2 : 1)
  const rows = size / n,
    row = (height * 0.59) / rows,
    cell = (w * 0.486) / n
  const font = Math.min(row * 0.42, cell * 0.121)
  const Y = (v) => b.top + height * v
  const text = (s, x, y, fs, color, limit) =>
    txt(s, x, y - fs * 0.06, fs, color, 0, 0.05, ink, 'center', limit)
  rect(0, 0, h.w, h.h, ink)
  for (let x = -h.h; x < h.w + h.h; x += 47) bar(x, h.h / 2, 15, h.h, '#2a231e', h.h * 0.28)
  text('按键设置', cx, Y(0.061), height * 0.074, gold, w * 0.55)
  for (const slot of [0, 1]) {
    const center = cx + (slot ? 1 : -1) * w * 0.257,
      color = slot ? coral : jade
    bar(center, Y(0.157), w * 0.477, height * 0.065, color, 6)
    text(slot ? '2P   同机双人' : '1P   主玩家', center, Y(0.157), height * 0.039, ink, w * 0.425)
    actions.forEach((action, i) => {
      const index = slot * size + i,
        focus = e.index === index
      const x = center + ((i % n) - (n - 1) / 2) * cell
      const y = Y(0.201) + (Math.floor(i / n) + 0.5) * row
      const waiting = focus && e.capture
      bar(x, y, cell * 0.955, row * 0.87, waiting ? gold : '#40362d', 3, focus ? 3 : 0, gold)
      text(names[action], x - cell * 0.215, y, font, waiting ? ink : white, cell * 0.41)
      bar(x + cell * 0.21, y, cell * 0.44, row * 0.64, focus ? ink : '#241f1a', 2)
      text(
        waiting ? '请按键' : keyLabel(e.draft, slot, action),
        x + cell * 0.21,
        y,
        font,
        focus ? gold : color,
        cell * 0.4,
      )
      zones.push(region('bind-' + index, x, y, cell * 0.98, row * 0.96))
    })
  }
  const hint = e.capture
    ? '请按新键，重复键会互换   ·   Esc 取消'
    : '点击改键，重复键会互换   ·   方向键选择，回车确认，Tab 跳到保存'
  text(e.note || hint, cx, Y(0.838), height * 0.034, e.note || e.capture ? gold : white, w)
  footer.forEach((name, i) => {
    const index = count + i,
      focus = index === e.index
    const x = cx + (i - 1) * w * 0.297,
      y = Y(0.933)
    bar(x, y, w * 0.266, height * 0.083, i === 2 ? jade : '#534437', 6, focus ? 4 : 0, gold)
    text(name, x, y, height * 0.044, i === 2 ? ink : white, w * 0.245)
    zones.push(region('bind-' + index, x, y, w * 0.28, height * 0.098))
  })
  return zones
}
