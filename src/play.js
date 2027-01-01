import { keymap, keyboard, buttons } from './keymap.js'
import { keyEditor, settingsPanel } from './key-settings.js'
import { rehearsal } from './rehearsal.js'
import { adaptiveQuality } from './quality.js'
import { comboReplay } from './training.js'
import { measurements } from './measurements.js'
import { arts } from './arts.js'
import { roomArmies, validSides } from './troops.js'
import { adjust, openPlan, formationScreen } from './formation.js'
import { mixer } from './audio.js'
import { initProgress, settle, locked, redeem, canVerify, price, freePick, starter } from './progress.js'
import { groups, pageSize } from './catalog.js'
import { resetDuel } from './duel.js'
import { controller } from './input.js'
import { match, step, clamp } from './combat.js'
import { menu } from './menu.js'
import { arena, screen } from './arena.js'
import { hit } from './paint.js'
export function select(state, key) {
  const n = Number(key.slice(2))
  const pick = state.editEnemy && n === state.first ? state.second : n
  if ((!state.editEnemy || n === state.first) && locked(state, pick)) {
    state.locked = pick
    state.notice = ''
    return
  }
  state.locked = null
  const [a, b] = state.editEnemy ? ['second', 'first'] : ['first', 'second']
  if (n === state[b]) state[b] = state[a]
  state[a] = n
}
export function play(h, images, playClip) {
  const tune = adaptiveQuality(h)
  const mix = mixer(playClip)
  const sound = (id) => mix([id], now)
  const state = h.store
  initProgress(state)
  let mapping, editor
  function configure(bindings) {
    h.bindings = bindings
    mapping = keyboard(bindings)
    h.padCache = null
  }
  configure(keymap(h.bindings))
  state.page ??= 0
  state.first ??= starter
  state.second ??= 1
  const stick = { x: 0, y: 0 }
  let preview,
    zones = [],
    touches = new Map(),
    keys = {},
    now = 0,
    remain = 0,
    presses = [{}, {}],
    held = {},
    pause = false
  function music() {
    h.music?.(!!state.battle && !state.battle.end && !pause && !state.help && !state.mute && !state.musicOff)
  }
  function cancel() {
    touches.clear()
    keys = {}
    stick.x = stick.y = 0
    held = {}
    presses = [{}, {}]
    if (state.battle?.engine && !state.battle.online) resetDuel(state.battle)
    for (const f of state.battle?.fighters || []) f.pad = controller()
  }
  let pendingLocal = false
  function start(auto, raid = false, local = false) {
    if (local && locked(state, state.second)) {
      pendingLocal = true
      state.notice = ''
      state.locked = state.second
      return
    }
    state.locked = null
    cancel()
    pause = false
    remain = 0
    state.battle = match(
      state.first,
      state.second,
      auto,
      Math.floor(Math.random() * 2147483646) + 1,
      raid,
      local,
      state.difficulty,
      state.plan,
    )
    music()
  }
  let revision = 0
  function useFighter(id) {
    state.locked = null
    state.notice = ''
    state.editEnemy = false
    if (pendingLocal) {
      pendingLocal = false
      start(false, false, true)
    } else select(state, 'id' + id)
    if (!state.mute) sound('pick')
  }
  async function checkAccess() {
    if (state.checking || !canVerify(state, state.locked) || !h.verify) return
    const n = ++revision,
      id = state.locked
    state.checking = true
    state.notice = '正在检测…'
    const notice = await h.verify()
    if (n !== revision) return
    state.checking = false
    state.notice = notice
    if (!notice) {
      state.verified = true
      useFighter(id)
    }
  }
  function edit(result) {
    if (!result) return
    if (result === 'save') {
      configure(keymap(editor.draft))
      if (!h.saveBindings?.(h.bindings)) {
        editor.note = '本次已生效，无法保存到本机。按 Esc 返回'
        return
      }
    }
    editor = null
    cancel()
  }
  function act(key) {
    if (editor) {
      if (key.startsWith('bind-')) edit(editor.select(Number(key.slice(5))))
      return
    }
    if (
      key === 'settings' &&
      h.keyboard &&
      (!state.battle || pause) &&
      !state.help &&
      !state.draft &&
      state.locked == null
    ) {
      cancel()
      editor = keyEditor(h.bindings)
      return
    }
    if (state.help && key.startsWith('guide-')) {
      preview = null
      if (key === 'guide-play') preview = comboReplay(state.first, state.second, state.guideIndex)
      else if (key.startsWith('guide-tab-')) state.guideIndex = Number(key.slice(10))
      else {
        state.guide = key === 'guide-combo' ? 'combo' : key === 'guide-stats' ? 'stats' : null
        state.guideIndex = 0
      }
      return
    }
    if (state.help && key.startsWith('demo-')) {
      const entry = arts[state.first].find((a) => key === 'demo-' + a.key)
      if (entry && state.guide) {
        state.guide = 'stats'
        state.guideIndex = arts[state.first].indexOf(entry)
      }
      const distance = entry && state.guide ? measurements[state.first].skill[entry.key].distance : undefined
      preview = entry ? rehearsal(state.first, state.second, entry, distance) : null
      return
    }
    if (key === 'turn') {
      h.turn?.()
      return
    }
    if (key === 'pk') {
      cancel()
      h.pk?.open()
      return
    }
    if (state.battle?.online) {
      if (key === 'pause') h.pk.exit()
      return
    }
    if (state.draft) {
      if (state.draft.pick != null) return adjust(state.draft, key)
      if (key === 'back' && state.draft.army) return adjust(state.draft, 'room')
      if (key === 'back') {
        state.draft = null
        cancel()
      } else if (key === 'fight') {
        if (!validSides(state.draft.sides)) {
          state.draft.army = false
          return
        }
        if (state.draft.difficulty !== state.difficulty) {
          state.difficulty = state.draft.difficulty
          h.save?.('difficulty')
        }
        state.second = state.draft.captains[1]
        state.plan = state.draft
        state.draft = null
        start(false)
      } else adjust(state.draft, key)
      if (!state.mute) sound('pick')
      return
    }
    if (state.locked != null) {
      if (key === 'check') checkAccess()
      if (key === 'retry') h.retryLoad?.()
      if (key === 'use' && !locked(state, state.locked)) useFighter(state.locked)
      if (
        (key === 'claim' || key === 'redeem') &&
        !state.checking &&
        (key === 'claim') === freePick(state, state.locked)
      ) {
        const id = state.locked
        if (redeem(state, id)) {
          h.save?.('owned')
          useFighter(id)
        }
      }
      if (key === 'back' || key === 'earn') {
        pendingLocal = false
        revision++
        state.checking = false
        state.locked = null
        state.notice = ''
        if (key === 'earn') {
          openPlan(state)
          cancel()
        }
      }
      return
    }
    if (key === 'sound') {
      state.mute = !state.mute
      h.save?.('mute')
    }
    if (key === 'music') {
      state.musicOff = !state.musicOff
      h.save?.('musicOff')
    }
    if (key === 'level') {
      state.difficulty = (state.difficulty % 4) + 1
      h.save?.('difficulty')
    }
    if (!state.mute) sound('pick')
    if (key === 'prev' || key === 'next')
      state.page = (state.page + (key === 'prev' ? -1 : 1) + groups.length) % groups.length
    if (key === 'cpu' || key === 'player') state.editEnemy = key === 'cpu'
    if (key.startsWith('id')) select(state, key)
    if (key === 'start') {
      openPlan(state)
      cancel()
    }
    if (key === 'auto') start(true)
    if (key === 'help') {
      state.guide = null
      state.guideIndex = 0
      state.help = true
      cancel()
    }
    if (key === 'pause') {
      pause = true
      cancel()
    }
    if (key === 'resume') {
      cancel()
      preview = null
      if (state.battle?.end) start(state.battle.auto, state.battle.raid, state.battle.local)
      pause = false
      state.help = false
    }
    if (key === 'home') {
      state.battle = null
      pause = false
      cancel()
    }
    music()
  }
  function pointer(type, p, id) {
    if (type === 'pointerdown') {
      const z = zones.find((z) => hit(z, p))
      if (!z || [...touches.values()].some((t) => t.key === z.key)) return
      touches.set(id, z)
      if (buttons.includes(z.key)) {
        held[z.key] = true
        presses[0][z.key] = true
        // Both thumbs can lift before the next render on a slow device.
        if (z.key === 'roll') {
          presses[0].rollX = stick.x
          presses[0].rollZ = stick.y
        }
      }
    }
    const z = touches.get(id)
    if (!z) return
    if (type === 'pointerup' || type === 'pointercancel') {
      touches.delete(id)
      if (z.key === 'joy') {
        stick.x = 0
        stick.y = 0
      } else if (buttons.includes(z.key)) held[z.key] = false
      else if (type === 'pointerup' && hit(z, p)) act(z.key)
    } else if (z.key === 'joy') {
      stick.x = clamp((p.x - z.x) / (z.w * 0.32), -1, 1)
      stick.y = clamp((p.y - z.y) / (z.h * 0.32), -1, 1)
    }
  }
  function key(code, down) {
    if (editor) {
      if (down) edit(editor.key(code))
      return
    }
    if (down && keys[code]) return
    keys[code] = down
    if (!down) return
    if (code === 'Tab') return act('settings')
    if (state.locked != null) {
      if (code === 'Escape' || code === 'Backspace') act('back')
      if (code === 'KeyF') act('check')
      if (code === 'Enter') {
        if (state.loadingProgress) act('retry')
        else if (!locked(state, state.locked)) act('use')
        else if (freePick(state, state.locked)) act('claim')
        else if (state.points >= price(state.locked)) act('redeem')
        else act(canVerify(state, state.locked) ? 'check' : 'earn')
      }
      return
    }
    if (state.draft) {
      if (state.draft.pick != null) {
        if (code === 'Escape' || code === 'Backspace') act('discard')
        return
      }
      const key = {
        KeyR: 'add',
        KeyB: state.draft.army ? 'room' : 'army',
        Enter: 'fight',
        Escape: 'back',
        Backspace: 'back',
        KeyC: 'difficulty',
        KeyT: 'clock',
        KeyQ: 'solo',
        KeyE: 'squad',
        KeyF: 'mirror',
      }[code]
      if (key) act(key)
      if (/^Digit[1-6]$/.test(code)) {
        const n = Number(code.slice(-1)) - 1
        act(
          (keys.ShiftLeft || keys.ShiftRight ? '-' : '+') + (state.draft.pair + Math.floor(n / 3)) + (n % 3),
        )
      }
      return
    }
    if (state.help) {
      if (preview && code === 'Escape') {
        preview = null
        return
      }
      const entry = arts[state.first].find((a) => code === h.bindings[0][a.key])
      if (entry && !state.guide) return act('demo-' + entry.key)
      if (!preview && !state.battle?.raid) {
        if (code === 'Digit1') return act('guide-stats')
        if (code === 'Digit2') return act('guide-combo')
        if (state.guide) {
          if (code === 'Escape') return act('guide-list')
          if (code === 'ArrowLeft' || code === 'ArrowRight') {
            const count = state.guide === 'combo' ? 2 : arts[state.first].length
            state.guideIndex = (state.guideIndex + (code === 'ArrowLeft' ? -1 : 1) + count) % count
            return
          }
          if (code === 'Enter')
            return act(
              state.guide === 'combo' ? 'guide-play' : 'demo-' + arts[state.first][state.guideIndex].key,
            )
        }
      }
      if (entry) return act('demo-' + entry.key)
    }
    if (code === 'KeyP') {
      if (!state.battle?.end && !pause) act(state.help ? 'resume' : 'help')
      return
    }
    if (code === 'Escape') {
      if (state.help) act('resume')
      else if (state.battle && !state.battle.end) act(pause ? 'resume' : 'pause')
    }
    if (code === 'Enter')
      act(state.help || pause || state.battle?.end ? 'resume' : state.battle ? 'none' : 'start')
    if (
      code === 'KeyM' &&
      (!state.battle || (!state.battle.local && !Object.values(h.bindings[0]).includes(code)))
    ) {
      act('music')
      return
    }
    if (state.help || pause) return
    if (!state.battle && code === 'KeyC') {
      act('level')
      return
    }
    if (!state.battle && /^Digit[1-5]$/.test(code))
      act('id' + (state.page * pageSize + Number(code.slice(-1)) - 1))
    if (!state.battle && ['KeyQ', 'PageUp', 'KeyE', 'PageDown'].includes(code))
      act(code === 'KeyQ' || code === 'PageUp' ? 'prev' : 'next')
    if (!state.battle && code === 'KeyF') act(state.editEnemy ? 'player' : 'cpu')
    if (!state.battle && code === 'KeyZ') {
      start(false, false, true)
      return
    }
    if (code === 'F2' && state.battle && !state.battle.online) {
      const g = state.battle
      g.debugUsed = true
      g.debug = !g.debug
      g.inspection = false
    }
    if (state.battle?.debug) {
      if (code === 'F3') state.battle.inspection = !state.battle.inspection
      if (code === 'F4') {
        state.battle.inspection = true
        state.battle.single = true
      }
    }
    if (state.battle && !state.battle.end) mapping.press(code, state.battle.local, presses)
  }
  function update(dt) {
    const g = state.battle
    tune(g && !g.end && !pause && !state.help && !state.draft ? g : null, dt)
    // Catch up short stalls at 60 Hz, but never simulate more than nine steps at once.
    dt = Math.min(dt, 9 / 60)
    now += dt
    if (preview && state.help) {
      if (h.sync?.() !== false) preview.update(dt)
      return
    }
    if (!g || pause || state.help || g.end || h.sync?.() === false) return
    const input = mapping.read(keys, g.local, held, stick)
    if (g.inspection && !g.single) return
    remain += g.inspection ? 1 / 60 : dt
    g.single = false
    const { x, z } = input
    while (remain >= 1 / 60) {
      input.pressed = presses[0]
      input.x = x || input.pressed.rollX || 0
      input.z = z || input.pressed.rollZ || 0
      if (input.second) input.second.pressed = presses[1]
      const packet = g.online ? h.pk.next(input) : input
      if (!packet) {
        remain = 0
        break
      }
      step(g, 1 / 60, packet)
      if (g.fighters[0].move) g.participated = true
      presses = [{}, {}]
      remain -= 1 / 60
      if (g.end) break
    }
    if (!state.mute) mix(g.sounds, now)
    g.sounds.length = 0
    if (g.end) {
      if (g.online) h.pk.complete(g)
      else settle(state, g)
      if (g.reward) h.save?.('points')
      music()
      cancel()
    }
  }
  function draw() {
    music()
    h.sync?.()
    const g = state.battle
    if (editor) {
      zones = settingsPanel(h, editor)
      return
    }
    if (preview && state.help) {
      zones = arena(h, preview.game, images, now, stick, held)
      return
    }
    zones =
      g?.online && g.end
        ? []
        : state.draft
          ? formationScreen(h, state, images, touches.values().next().value?.key)
          : state.help || pause || g?.end
            ? screen(h, state, images)
            : g
              ? arena(h, g, images, now, stick, held)
              : menu(h, state, images, now, false, touches.values().next().value?.key)
  }
  return {
    online(ids, me, seed, map, army, sides = ids.map((_, i) => i), bots = []) {
      editor = null
      cancel()
      pause = false
      remain = 0
      const setup = {
        online: true,
        humans: ids.length,
        map,
        sides,
        captains: [...ids, ...bots],
        teams: Array(Math.max(...sides) + 1).fill(roomArmies[army]),
      }
      const g = match(ids[0], setup.captains[1], false, seed, false, false, 2, setup)
      g.me = me
      state.battle = g
    },
    disconnect() {
      state.battle = null
      cancel()
      music()
    },
    pointer,
    draw,
    cancel,
    update,
    key,
    get zones() {
      return zones
    },
    get paused() {
      return pause
    },
  }
}
