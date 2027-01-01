import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actions, assign, buttons, defaults, keyboard, keymap, keyLabel } from '../src/keymap.js'
import { keyEditor } from '../src/key-settings.js'

test('default layout, held controls and press events use the same keys for both players', () => {
  const maps = keymap()
  assert.equal(buttons.map((action) => keyLabel(maps, 0, action)).join(''), 'JKLHYUIO')
  assert.equal(buttons.map((action) => keyLabel(maps, 1, action)).join(''), 'ZXCVBM,N')
  for (const slot of [0, 1]) {
    for (const action of actions) {
      const next = keymap()
      assign(next, slot, action, 'Numpad7')
      const pad = keyboard(next)
      const presses = [{}, {}]
      pad.press('Numpad7', true, presses)
      const input = pad.read({ Numpad7: true }, true, {}, {})
      const player = slot ? input.second : input
      assert.deepEqual(presses[1 - slot], {})
      if (buttons.includes(action)) {
        assert.equal(presses[slot][action], true)
        assert.equal(player[action], true)
      } else {
        assert.deepEqual(
          [player.x, player.z],
          { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] }[action],
        )
      }
    }
  }
})

test('explicit bindings have priority over Space and solo arrow shortcuts', () => {
  const maps = keymap()
  const solo = keyboard(maps).read({ Space: true, ArrowUp: true }, false, {}, {})
  assert.equal(solo.jump, true)
  assert.equal(solo.z, -1)
  assign(maps, 0, 'roll', 'ArrowUp')
  assign(maps, 1, 'attack', 'Space')
  const input = keyboard(maps).read({ Space: true, ArrowUp: true }, false, {}, {})
  assert.equal(input.jump, false)
  assert.equal(input.z, 0)
  assert.equal(input.roll, true)
  assert.equal(maps[1].up, 'KeyH')
})

test('editor draft isolates swaps, rejects reserved keys and resets both players', () => {
  const maps = keymap(),
    e = keyEditor(maps)
  e.select(7)
  for (const code of ['KeyP', 'F2', 'Tab', 'Enter', 'ControlLeft']) {
    e.key(code)
    assert.equal(e.capture, true)
    assert.deepEqual(e.draft, defaults)
  }
  e.key('KeyV')
  assert.equal(e.draft[0].roll, 'KeyV')
  assert.equal(e.draft[1].roll, 'KeyH')
  assert.deepEqual(maps, defaults)
  e.select(25)
  assert.deepEqual(e.draft, defaults)
  for (const columns of [1, 2]) {
    e.columns = columns
    e.key('ArrowRight')
    e.key('ArrowUp')
    assert.equal(e.index, 23)
    e.key('Tab')
    assert.equal(e.key('Enter'), 'save')
    e.select(25)
  }
})

test('damaged keyboard profiles fall back to both default layouts', () => {
  const maps = keymap()
  maps[0].jump = maps[1].roll
  for (const bad of [null, [], [{}], [null, {}], maps, [{ ...defaults[0], up: 'KeyP' }, defaults[1]]])
    assert.deepEqual(keymap(bad), defaults)
})
