import { installAccess } from './access.js'
import { installPK } from './pk.js'
import { initProgress, restore, snapshot } from '../../src/progress.js'
import { loadout } from '../../src/loadout.js'
import { play } from '../../src/play.js'
import { pixelRatio } from '../../src/quality.js'
const images = [],
  voices = {},
  state = {}
const res = __ASSETS__
function sound(id, gain) {
  const v = (voices[id] ??= new Audio('./' + res[id + '.mp3']))
  v.volume = gain
  v.currentTime = 0
  v.play().catch(() => {})
}
class Fighter extends Phaser.Scene {
  create() {
    const cache = new Map()
    function get(name) {
      if (!cache.has(name)) {
        const img = new Image()
        img.src = './' + res[name]
        cache.set(name, img)
      }
      const img = cache.get(name)
      return img.complete && img.naturalWidth ? img : null
    }
    for (const id of __XHS__ ? [] : ['swish', 'hit', 'jab', 'impact', 'land', 'block']) {
      voices[id] = new Audio('./' + res[id + '.mp3'])
      voices[id].preload = 'auto'
    }
    const canvas = this.game.canvas
    canvas.setAttribute('aria-label', '万梗大乱斗')
    document.fonts.load('900 40px Arena')
    const h = {
      canvas,
      ctx: this.game.context,
      font: 'Arena, sans-serif',
      store: state,
      platform: __XHS__ ? 'xhs' : 'toy',
    }
    h.layer = () => document.createElement('canvas')
    h.touch = matchMedia('(pointer: coarse)').matches
    h.mobile = h.touch || navigator.maxTouchPoints > 0
    h.keyboard = !h.touch
    const controlsKey = 'meme-fighter.keymap.v1'
    try {
      h.bindings = JSON.parse(localStorage.getItem(controlsKey))
    } catch {
      // A blocked storage area or damaged keyboard profile must not affect progress.
    }
    h.saveBindings = (bindings) => {
      try {
        localStorage.setItem(controlsKey, JSON.stringify(bindings))
        return true
      } catch {
        return false
      }
    }
    initProgress(state)
    if (!__XHS__) installAccess(h, './' + res['toy-sdk.js'])
    const key = 'meme-fighter.progress.v1'
    try {
      const saved = localStorage.getItem(key)
      if (saved) restore(state, saved)
      h.save = () => {
        try {
          localStorage.setItem(key, snapshot(state))
          state.saveFailed = false
        } catch {
          state.saveFailed = true
        }
      }
    } catch {
      state.saveFailed = true
    }
    let track,
      playing = false,
      focused = true
    h.music = __XHS__
      ? () => {}
      : (on) => {
          const want = on && focused && !document.hidden
          if (want === playing) return
          playing = want
          if (!want) return track?.pause()
          if (!track) {
            track = new Audio('./' + res['midnight.mp3'])
            track.loop = true
            track.volume = 0.28
          }
          track.play().catch(() => {})
        }
    h.sync = loadout(state, images, get, (name) => cache.delete(name))
    const app = (this.app = play(h, images, __XHS__ ? () => {} : sound))
    if (!__XHS__) h.pk = installPK(h, app)
    let sideways = false
    // A quality switch changes only the backing store. Keep captured pointers and safe zones.
    h.resizeSurface = () => {
      const w = innerWidth, height = innerHeight
      if (!w || !height) return
      const d = pixelRatio(w, height, devicePixelRatio, 2600000, h.quality)
      const pw = Math.floor(w * d), ph = Math.floor(height * d)
      if (canvas.width !== pw || canvas.height !== ph) this.scale.resize(pw, ph)
      canvas.style.width = w + 'px'
      canvas.style.height = height + 'px'
    }
    const layout = () => {
      if (!innerWidth || !innerHeight) return
      app.cancel()
      const w = innerWidth,
        height = innerHeight,
        k = 720 / Math.min(w, height)
      h.resizeSurface()
      const v = getComputedStyle(document.querySelector('#insets'))
      h.w = w * k
      h.h = height * k
      const pad = Math.max(25, k * parseFloat(v.paddingLeft), k * parseFloat(v.paddingRight), h.w * 0.045)
      h.box = {
        left: pad,
        right: h.w - pad,
        top: Math.max(23, k * parseFloat(v.paddingTop)),
        bottom: h.h - Math.max(30, k * parseFloat(v.paddingBottom), h.h * 0.05),
      }
      if (__XHS__) {
        // MiniTool overlays a status bar and a top-right capsule on the canvas.
        h.box.top = Math.max(h.box.top, k * Math.min(height * 0.22, w > height ? 42 : 96))
        if (w > height) h.box.right -= k * Math.min(100, w * 0.14)
        h.box.bottom = Math.min(h.box.bottom, h.h - 30 * k)
      } else if (w < height && matchMedia('(pointer: coarse)').matches) {
        h.box.right -= 39
        h.box.bottom -= 35
      }
      // Some mobile WebViews keep a portrait viewport even with the phone sideways.
      // Map the safe rectangle and the inverse touch transform together.
      h.canTurn =
        height > w * 1.2 && (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches)
      if (w > height) sideways = false
      h.turned = sideways && h.canTurn
      if (h.turned) {
        const { left, top, right, bottom } = h.box
        h.box = { left: top, right: bottom, top: h.w - right, bottom: h.w - left }
        ;[h.w, h.h] = [h.h, h.w]
      }
    }
    h.turn = () => {
      if (!h.canTurn) return
      sideways = !sideways
      layout()
    }
    layout()
    window.addEventListener('resize', layout)
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
      canvas.addEventListener(type, (e) => {
        const r = canvas.getBoundingClientRect()
        if (type === 'pointerdown') {
          h.touch = e.pointerType === 'touch'
          canvas.setPointerCapture(e.pointerId)
        }
        const u = (e.clientX - r.left) / r.width,
          v = (e.clientY - r.top) / r.height
        app.pointer(
          type,
          h.turned ? { x: v * h.w, y: (1 - u) * h.h } : { x: u * h.w, y: v * h.h },
          e.pointerId,
        )
      })
    const stop = () => {
      focused = false
      h.music(false)
      app.cancel()
      for (const v of Object.values(voices)) v.pause()
    }
    this.game.events.on('focus', () => {
      focused = true
    })
    this.game.events.on('visible', () => {
      focused = true
    })
    this.game.events.on('blur', stop)
    this.game.events.on('hidden', stop)
    window.addEventListener('keydown', (e) => {
      if (h.pk?.visible || e.ctrlKey || e.metaKey || e.altKey) return
      h.keyboard = true
      h.touch = false
      if (/^(F[2-4]|Tab|Space|Arrow\w+|Slash|Numpad\w+)$/.test(e.code)) e.preventDefault()
      if (!e.repeat) app.key(e.code, true)
    })
    window.addEventListener('keyup', (e) => {
      if (!h.pk?.visible) app.key(e.code, false)
    })
    this.game.events.on('postrender', () => {
      h.ctx.save()
      if (h.turned) h.ctx.setTransform(0, canvas.height / h.w, -canvas.width / h.h, 0, canvas.width, 0)
      else h.ctx.setTransform(canvas.width / h.w, 0, 0, canvas.height / h.h, 0, 0)
      app.draw()
      h.ctx.restore()
    })
    if (typeof __TEST__ !== 'undefined' && __TEST__) window.testArena = { app, h, loop: this.game.loop }
  }
  update(_, delta) {
    if (!document.hidden) this.app.update(delta / 1000)
  }
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: innerWidth,
  height: innerHeight,
  scene: Fighter,
  // Phaser's focus warm-up limits a 30 Hz WebView to one 60 Hz tick per frame.
  // play() already integrates real elapsed time in fixed steps.
  fps: { smoothStep: false },
  banner: false,
  loader: { imageLoadType: 'HTMLImageElement' },
  audio: { noAudio: true },
  input: { mouse: false, touch: false, keyboard: false },
  backgroundColor: '#211c18',
})
