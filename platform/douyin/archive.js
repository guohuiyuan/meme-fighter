import { initProgress, restore, snapshot } from './src/progress.js'
export function archive(s, api) {
  initProgress(s)
  s.loadingProgress = true
  const changed = new Set()
  let loaded = false,
    reading = false,
    writing = false,
    dirty = false,
    timer,
    after = 0,
    readAfter = 0,
    closed = false
  async function flush() {
    if (!loaded || writing || !dirty || closed) return
    if (Date.now() < after) {
      timer ??= setTimeout(
        () => {
          timer = null
          flush()
        },
        after - Date.now() + 5,
      )
      return
    }
    writing = true
    dirty = false
    after = Date.now() + 10000
    try {
      const r = await api.saveArchive(snapshot(s))
      if (!r.ok) throw r
      s.saveFailed = false
    } catch (e) {
      dirty = true
      s.saveFailed = true
      console.warn('saveArchive', e.code, e.logid)
    } finally {
      writing = false
      if (!s.saveFailed) flush()
    }
  }
  async function open() {
    if (loaded) return flush()
    if (reading || Date.now() < readAfter || closed) return
    reading = true
    readAfter = Date.now() + 10000
    try {
      const r = await api.loadArchive()
      if (!r.ok || typeof r.exist !== 'boolean') throw r
      if (r.exist) restore(s, r.archive, changed)
      loaded = true
      s.loadingProgress = false
      s.saveFailed = false
      flush()
    } catch (e) {
      s.saveFailed = true
      console.warn('loadArchive', e.code, e.logid)
    } finally {
      reading = false
    }
  }
  return {
    open,
    save(key) {
      changed.add(key)
      dirty = true
      return open()
    },
    close() {
      closed = true
      clearTimeout(timer)
    },
  }
}
