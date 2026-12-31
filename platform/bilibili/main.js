import { installAccess } from './access.js'
import { initProgress, restore, snapshot } from '../../src/progress.js'
import { loadout } from '../../src/loadout.js'
import { play } from '../../src/play.js'
const images = [],
  voices = {},
  state = {}
const res = __ASSETS__
function sound(id) {
  const v = (voices[id] ??= new Audio('./' + res[id + '.mp3']))
  v.volume = id === 'swish' ? 0.22 : id === 'impact' ? 0.83 : id === 'hit' ? 0.74 : 0.5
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
    for (const id of ['swish', 'hit', 'impact', 'land', 'block']) {
      voices[id] = new Audio('./' + res[id + '.mp3'])
      voices[id].preload = 'auto'
    }
    const canvas = this.game.canvas
    canvas.setAttribute('aria-label', '万梗大乱斗')
    document.fonts.load('900 40px Arena')
    const h = { canvas, ctx: this.game.context, font: 'Arena, sans-serif', store: state, platform: 'toy' }
    initProgress(state)
    installAccess(h, './' + res['toy-sdk.js'])
    const key = 'meme-fighter.progress.v1'
    try {
      const saved = localStorage.getItem(key)
      if (saved) restore(state, saved)
      h.save = () => {
        try {
          localStorage.setItem(key, snapshot(state))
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
    h.music = (on) => {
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
    const app = (this.app = play(h, images, sound))
    const layout = () => {
      app.cancel()
      const w = innerWidth,
        height = innerHeight,
        k = 720 / Math.min(w, height)
      const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2600000 / (w * height)))
      this.scale.resize(Math.floor(w * d), Math.floor(height * d))
      canvas.style.width = w + 'px'
      canvas.style.height = height + 'px'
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
      if (w < height && matchMedia('(pointer: coarse)').matches) {
        h.box.right -= 39
        h.box.bottom -= 35
      }
    }
    layout()
    window.addEventListener('resize', layout)
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
      canvas.addEventListener(type, (e) => {
        const r = canvas.getBoundingClientRect()
        if (type === 'pointerdown') canvas.setPointerCapture(e.pointerId)
        app.pointer(
          type,
          { x: ((e.clientX - r.left) * h.w) / r.width, y: ((e.clientY - r.top) * h.h) / r.height },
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
      if (/^F[1-4]$/.test(e.code)) e.preventDefault()
      if (!e.repeat) app.key(e.code, true)
    })
    window.addEventListener('keyup', (e) => app.key(e.code, false))
    this.game.events.on('postrender', () => {
      h.ctx.save()
      h.ctx.setTransform(canvas.width / h.w, 0, 0, canvas.height / h.h, 0, 0)
      app.draw()
      h.ctx.restore()
    })
    if (typeof __TEST__ !== 'undefined' && __TEST__) window.testArena = { app, h }
  }
  update(_, delta) {
    if (!document.hidden) this.app.update(Math.min(delta / 1000, 0.05))
  }
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: innerWidth,
  height: innerHeight,
  scene: Fighter,
  banner: false,
  loader: { imageLoadType: 'HTMLImageElement' },
  audio: { noAudio: true },
  input: { mouse: false, touch: false, keyboard: false },
  backgroundColor: '#110f24',
})
