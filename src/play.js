import { initProgress, settle, locked } from './progress.js'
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
export function play(h, images, sound) {
  const state = h.store
  initProgress(state)
  state.page ??= 0
  state.first ??= 0
  state.second ??= 1
  const stick = { x: 0, y: 0 }
  let zones = [],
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
    if (state.battle?.engine) resetDuel(state.battle)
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
    )
    music()
  }
  let revision = 0
  async function checkAccess() {
    if (state.checking || state.locked == null) return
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
      state.locked = null
      state.editEnemy = false
      if (pendingLocal) {
        pendingLocal = false
        start(false, false, true)
      } else select(state, 'id' + id)
      if (!state.mute) sound('pick')
    }
  }
  function act(key) {
    if (state.locked != null) {
      if (key === 'check') checkAccess()
      if (key === 'back') {
        pendingLocal = false
        revision++
        state.checking = false
        state.locked = null
        state.notice = ''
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
    if (key === 'start' || key === 'auto') start(key === 'auto')
    if (key === 'help') {
      state.help = true
      cancel()
    }
    if (key === 'pause') {
      pause = true
      cancel()
    }
    if (key === 'resume') {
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
      if (['attack', 'ult', 'skill', 'lift', 'slam', 'jump', 'dash', 'guard'].includes(z.key)) {
        held[z.key] = true
        presses[0][z.key] = true
      }
    }
    const z = touches.get(id)
    if (!z) return
    if (type === 'pointerup' || type === 'pointercancel') {
      touches.delete(id)
      if (z.key === 'joy') {
        stick.x = 0
        stick.y = 0
      } else if (['attack', 'ult', 'skill', 'lift', 'slam', 'jump', 'dash', 'guard'].includes(z.key))
        held[z.key] = false
      else if (type === 'pointerup' && hit(z, p)) act(z.key)
    } else if (z.key === 'joy') {
      stick.x = clamp((p.x - z.x) / (z.w * 0.32), -1, 1)
      stick.y = clamp((p.y - z.y) / (z.h * 0.32), -1, 1)
    }
  }
  function key(code, down) {
    if (down && keys[code]) return
    keys[code] = down
    if (!down) return
    if (state.locked != null) {
      if (code === 'Escape' || code === 'Backspace') act('back')
      if (code === 'Enter') act('check')
      return
    }
    if (code === 'KeyI' || code === 'F1' || (code === 'KeyV' && !state.battle?.local)) {
      if (!state.battle?.end && !pause) act(state.help ? 'resume' : 'help')
      return
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (state.help) act('resume')
      else if (state.battle && !state.battle.end) act(pause ? 'resume' : 'pause')
    }
    if (code === 'Enter')
      act(state.help || pause || state.battle?.end ? 'resume' : state.battle ? 'none' : 'start')
    if (code === 'KeyM' && !state.battle?.local) {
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
    if (code === 'F2' && state.battle) {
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
    const action = {
      KeyJ: 'attack',
      KeyK: 'jump',
      Space: 'jump',
      KeyL: 'guard',
      KeyU: 'dash',
      KeyO: 'skill',
      KeyR: 'lift',
      KeyT: 'slam',

      KeyH: 'ult',
      KeyZ: 'attack2',
      KeyX: 'jump2',
      KeyC: 'guard2',
      KeyV: 'dash2',
      KeyB: 'skill2',
      KeyM: 'lift2',
      Comma: 'slam2',

      KeyN: 'ult2',
    }[code]
    if (action) presses[action.endsWith('2') ? 1 : 0][action.replace(/2$/, '')] = true
  }
  function update(dt) {
    now += dt
    const g = state.battle
    if (!g || pause || state.help || g.end || h.sync?.() === false) return
    const input = {
      x:
        Math.abs(stick.x) > 0.18
          ? stick.x
          : Number(!!(keys.KeyD || (!g.local && keys.ArrowRight))) -
            Number(!!(keys.KeyA || (!g.local && keys.ArrowLeft))),
      z:
        Math.abs(stick.y) > 0.18
          ? stick.y
          : Number(!!(keys.KeyS || (!g.local && keys.ArrowDown))) -
            Number(!!(keys.KeyW || (!g.local && keys.ArrowUp))),
      jump: held.jump || keys.Space || keys.KeyK,
      guard: held.guard || keys.KeyL,
      dash: held.dash || keys.KeyU,
      attack: held.attack || keys.KeyJ,
      skill: held.skill || keys.KeyO,
      lift: held.lift || keys.KeyR,
      slam: held.slam || keys.KeyT,

      ult: held.ult || keys.KeyH,
      second: g.local
        ? {
            x: Number(!!keys.ArrowRight) - Number(!!keys.ArrowLeft),
            z: Number(!!keys.ArrowDown) - Number(!!keys.ArrowUp),
            attack: keys.KeyZ,
            jump: keys.KeyX,
            guard: keys.KeyC,
            dash: keys.KeyV,
            skill: keys.KeyB,
            lift: keys.KeyM,
            slam: keys.Comma,

            ult: keys.KeyN,
          }
        : null,
    }
    if (g.inspection && !g.single) return
    remain += g.inspection ? 1 / 60 : dt
    g.single = false
    while (remain >= 1 / 60) {
      input.pressed = presses[0]
      if (input.second) input.second.pressed = presses[1]
      step(g, 1 / 60, input)
      if (g.fighters[0].move) g.participated = true
      presses = [{}, {}]
      remain -= 1 / 60
    }
    if (!state.mute) for (const id of new Set(g.sounds)) sound(id)
    g.sounds.length = 0
    if (g.end) {
      settle(state, g)
      if (g.reward) h.save?.('points')
      music()
      cancel()
    }
  }
  function draw() {
    music()
    h.sync?.()
    const g = state.battle
    zones =
      state.help || pause || g?.end
        ? screen(h, state, images)
        : g
          ? arena(h, g, images, now, stick, held)
          : menu(h, state, images, now, false, touches.values().next().value?.key)
  }
  return {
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
