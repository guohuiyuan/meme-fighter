import { archive } from './archive.js'
import { pointerToCanvasUV } from './pointer-coordinates.js'
import { resolveSafeRegions, safeBox, isPointInteractive } from './safe-layout.js'
import { createScene } from './scenes/feed.js'
import { pixelRatio } from './src/quality.js'

const ready = dy.deferFeedReady()
const canvas = document.querySelector('canvas#main-canvas')
const host = { canvas, ctx: canvas.getContext('2d'), font: 'sans-serif', store: {}, platform: 'douyin' }
// Paint the sky directly. The converted host can sample the main surface
// when a secondary canvas is passed to drawImage, leaving a recursive trail.
const progress = archive(host.store, {
  loadArchive: () => dy.loadArchive(),
  saveArchive: (text) => dy.saveArchive(text),
})
host.save = progress.save
host.retryLoad = progress.open
let scene,
  snapshot,
  regions,
  current,
  desired,
  visible = false,
  frameId,
  last,
  started = false,
  pending,
  entering = false
const detail = () =>
  pending ||
  (pending = import('./scenes/detail.js').catch((e) => {
    pending = null
    throw e
  }))
host.mobile = true
host.resizeSurface = () => {
  const w = window.innerWidth, h = window.innerHeight
  if (w <= 0 || h <= 0) return
  const ratio = pixelRatio(w, h, window.devicePixelRatio, 2400000, host.quality)
  if (canvas.width !== Math.round(w * ratio)) canvas.width = Math.round(w * ratio)
  if (canvas.height !== Math.round(h * ratio)) canvas.height = Math.round(h * ratio)
}
function layout() {
  const w = window.innerWidth,
    h = window.innerHeight
  if (w <= 0 || h <= 0) return
  host.resizeSurface()
  const scale = 720 / Math.min(w, h)
  host.w = w * scale
  host.h = h * scale
  const transformRect = (r) => ({
    left: r.left * scale,
    right: r.right * scale,
    top: r.top * scale,
    bottom: r.bottom * scale,
  })
  regions = resolveSafeRegions({ left: 0, top: 0, right: host.w, bottom: host.h }, snapshot, desired, {
    transformRect,
  })
  host.box = safeBox(regions, snapshot, desired, { minWidth: 180, minHeight: 264 })
  if (host.box && desired === 'detail') {
    host.box.bottom -= Math.min(64, host.box.height * 0.075)
  }
  scene?.cancel?.()
}
function draw() {
  if (!host.box || !visible) return
  host.ctx.setTransform(canvas.width / host.w, 0, 0, canvas.height / host.h, 0, 0)
  if (current !== desired || !scene) {
    const c = host.ctx
    c.fillStyle = '#211c18'
    c.fillRect(0, 0, host.w, host.h)
    c.font = '38px ' + host.font
    c.textAlign = 'center'
    c.fillStyle = '#ffcc46'
    c.fillText(host.failed ? '加载失败，点击重试' : '正在进入擂台…', host.w / 2, host.h / 2)
    return
  }
  scene.draw()
  if (!started) {
    started = true
    ready()
    setTimeout(() => {
      if (current === 'feed') detail().catch(() => {})
      const path = 'assets/font.ttf'
      const family = dy.loadFont?.(path)
      if (family) host.font = '"' + family + '", sans-serif'
      else if (typeof FontFace === 'function' && document.fonts)
        new FontFace('Arena', 'url(' + path + ')')
          .load()
          .then((f) => {
            document.fonts.add(f)
            host.font = 'Arena, sans-serif'
          })
          .catch(() => {})
    }, 0)
  }
}
function frame(now) {
  if (!visible) return
  const dt = Math.max(0, (now - last) / 1000)
  last = now
  if (scene && current === desired && host.box) scene.update(dt)
  draw()
  frameId = requestAnimationFrame(frame)
}
function mount(name, factory) {
  if (name !== desired || current === name) return
  host.failed = false
  scene?.dispose?.()
  current = name
  scene = factory(host)
  draw()
}
function lifecycle(state) {
  visible = state.visible
  scene?.cancel?.()
  cancelAnimationFrame(frameId)
  if (!visible) {
    scene?.silence?.()
    return
  }
  progress.open()
  desired = state.scene || 'feed'
  if (desired !== 'detail') host.quality = 0
  layout()
  if (desired === 'detail')
    detail()
      .then((m) => mount('detail', m.createScene))
      .catch(() => {
        entering = false
        host.failed = true
      })
  else {
    entering = false
    mount('feed', createScene)
  }
  last = performance.now()
  frameId = requestAnimationFrame(frame)
}
for (const type of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel']) {
  canvas.addEventListener(type, (e) => {
    if (!visible || !host.box) return
    const uv = pointerToCanvasUV(e, canvas)
    if (!uv) return
    const p = { x: uv.x * host.w, y: uv.y * host.h }
    if (host.failed && type === 'pointerup' && isPointInteractive(p, regions, snapshot, desired)) {
      host.failed = false
      lifecycle({ scene: 'detail', visible: true })
      return
    }
    if (current !== desired || !scene) return
    if (!isPointInteractive(p, regions, snapshot, current)) {
      scene.pointer('pointercancel', p, e.pointerId)
      return
    }
    if (scene.pointer(type, p, e.pointerId) === 'enter' && !entering) {
      entering = true
      dy.enterDetail()
        .catch(() => {
          entering = false
        })
        .finally(() => {
          entering = false
        })
    }
  })
}
const sub = dy.watchSafeArea((s) => {
  snapshot = s
  layout()
})
window.addEventListener('resize', () => {
  snapshot = dy.refreshSafeArea()
  layout()
})
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) {
    visible = false
    cancelAnimationFrame(frameId)
    scene?.dispose?.()
    progress.close()
    sub.unsubscribe()
    dy.offLifecycleChange(lifecycle)
  }
})
dy.setPreferredFramesPerSecond?.(60)
dy.onLifecycleChange(lifecycle)
