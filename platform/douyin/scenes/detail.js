import { loadout } from '../src/loadout.js'
import { play } from '../src/play.js'
import { createAssetScope } from '../asset-scope.js'
export function createScene(h) {
  const scope = createAssetScope(),
    images = [],
    voices = {}
  const path = (name) => (/^\d/.test(name) ? 'assets/' : 'detail/assets/') + name
  h.sync = loadout(
    h.store,
    images,
    (name) => scope.get(path(name)),
    (name) => scope.release(path(name)),
  )
  function sound(id) {
    if (!voices[id]) {
      const v = dy.createInnerAudioContext()
      v.src = 'detail/assets/' + id + '.mp3'
      v.volume = id === 'swish' ? 0.22 : id === 'impact' ? 0.83 : id === 'hit' ? 0.74 : 0.5
      voices[id] = v
    }
    voices[id].stop()
    voices[id].play()
  }
  let track,
    playing = false,
    interrupted = false
  h.music = (on) => {
    const want = on && !interrupted
    if (want === playing) return
    playing = want
    if (!want) return track?.pause()
    if (!track) {
      track = dy.createInnerAudioContext()
      track.src = 'detail/assets/midnight.mp3'
      track.loop = true
      track.volume = 0.28
    }
    track.play()
  }
  const suspend = () => {
    interrupted = true
    app.silence()
  }
  const resume = () => {
    interrupted = false
  }
  const app = play(h, images, sound)
  dy.onAudioInterruptionBegin?.(suspend)
  dy.onAudioInterruptionEnd?.(resume)
  app.silence = () => {
    h.music(false)
    for (const v of Object.values(voices)) v.stop()
  }
  app.dispose = () => {
    app.cancel()
    dy.offAudioInterruptionBegin?.(suspend)
    dy.offAudioInterruptionEnd?.(resume)
    track?.destroy()
    for (const v of Object.values(voices)) v.destroy()
    scope.dispose()
  }
  return app
}
