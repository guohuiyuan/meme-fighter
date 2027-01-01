export const defaults = [
  {
    up: 'KeyW',
    left: 'KeyA',
    down: 'KeyS',
    right: 'KeyD',
    attack: 'KeyJ',
    jump: 'KeyK',
    guard: 'KeyL',
    roll: 'KeyH',
    skill: 'KeyY',
    lift: 'KeyU',
    slam: 'KeyI',
    ult: 'KeyO',
  },
  {
    up: 'ArrowUp',
    left: 'ArrowLeft',
    down: 'ArrowDown',
    right: 'ArrowRight',
    attack: 'KeyZ',
    jump: 'KeyX',
    guard: 'KeyC',
    roll: 'KeyV',
    skill: 'KeyB',
    lift: 'KeyM',
    slam: 'Comma',
    ult: 'KeyN',
  },
]
export const actions = Object.keys(defaults[0])
export const buttons = actions.slice(4)
const names = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Space: '空格',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
  ShiftLeft: '左Shift',
  ShiftRight: '右Shift',
  NumpadAdd: 'N+',
  NumpadSubtract: 'N-',
  NumpadMultiply: 'N*',
  NumpadDivide: 'N/',
  NumpadDecimal: 'N.',
}
export function label(code) {
  if (/^Key[A-OQ-Z]$|^Digit\d$/.test(code)) return code.slice(-1)
  if (/^Numpad\d$/.test(code)) return 'N' + code.slice(-1)
  return Object.prototype.hasOwnProperty.call(names, code) ? names[code] : ''
}
export function keyLabel(bindings = defaults, slot, action) {
  return label(bindings[slot][action])
}

export function keymap(saved) {
  const seen = new Set()
  if (Array.isArray(saved) && saved.length === 2) {
    const copy = [0, 1].map((slot) => Object.fromEntries(actions.map((a) => [a, saved[slot]?.[a]])))
    for (const keys of copy) {
      for (const code of Object.values(keys)) {
        if (typeof code !== 'string' || !label(code) || seen.has(code)) return keymap()
        seen.add(code)
      }
    }
    return copy
  }
  return defaults.map((keys) => ({ ...keys }))
}

// A key belongs to just one action, even across players.
export function assign(keys, slot, action, code) {
  if (!label(code)) return false
  for (const [other, map] of keys.entries()) {
    const taken = actions.find((a) => map[a] === code)
    if (taken) {
      map[taken] = keys[slot][action]
      keys[slot][action] = code
      return { other, taken }
    }
  }
  keys[slot][action] = code
  return {}
}

// Compile once per edit. Never let a secondary shortcut shadow a custom binding.
export function keyboard(bindings) {
  const [one, two] = bindings
  const shortcuts = {}
  if (one.jump === defaults[0].jump && !bindings.some((map) => Object.values(map).includes('Space')))
    shortcuts.jump = 'Space'
  for (const a of actions.slice(0, 4))
    if (one[a] === defaults[0][a] && two[a] === defaults[1][a]) shortcuts[a] = two[a]
  return {
    press(code, local, presses) {
      for (const a of buttons) {
        if (one[a] === code || (a === 'jump' && shortcuts.jump === code)) presses[0][a] = true
        if (local && two[a] === code) presses[1][a] = true
      }
    },
    read(keys, local, held, stick) {
      const down = (a) => !!(keys[one[a]] || (!local && shortcuts[a] && keys[shortcuts[a]]))
      const input = {
        x: Math.abs(stick.x) > 0.18 ? stick.x : Number(down('right')) - Number(down('left')),
        z: Math.abs(stick.y) > 0.18 ? stick.y : Number(down('down')) - Number(down('up')),
        second: local
          ? {
              x: Number(!!keys[two.right]) - Number(!!keys[two.left]),
              z: Number(!!keys[two.down]) - Number(!!keys[two.up]),
            }
          : null,
      }
      for (const a of buttons) {
        input[a] = !!(held[a] || keys[one[a]])
        if (local) input.second[a] = !!keys[two[a]]
      }
      if (shortcuts.jump && keys.Space) input.jump = true
      return input
    },
  }
}
