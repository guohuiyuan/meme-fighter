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
  const app = play(h, images, sound)
  app.silence = () => {
    for (const v of Object.values(voices)) v.stop()
  }
  app.dispose = () => {
    app.cancel()
    for (const v of Object.values(voices)) v.destroy()
    scope.dispose()
  }
  return app
}
