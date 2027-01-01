// Bilibili Toy only. 'open', 'follow', or 'triple' (follow plus like, coin and favorite).
export const access = { mode: 'follow', bvid: '' }

export async function verify(toy, config = access) {
  if (config.mode === 'open') return ''
  if (!toy?.getAuthorRelation) return '请在 B 站 Toy 内登录后检测'
  const triple = config.mode === 'triple'
  if (!triple && config.mode !== 'follow') return '解锁配置有误'
  if (triple && !/^BV[0-9A-Za-z]{10}$/.test(config.bvid)) return '作者尚未配置配套视频'
  let timer
  try {
    const [relation, video] = await Promise.race([
      Promise.all([
        toy.getAuthorRelation(),
        triple ? toy.getVideoUserActions({ videos: [{ bvid: config.bvid }] }) : null,
      ]),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('timeout')), 9000)
      }),
    ])
    if (relation?.status !== 'ok' || typeof relation.data?.isFollowing !== 'boolean')
      return '请检查登录状态后重试'
    const needed = relation.data.isFollowing ? [] : ['关注']
    if (triple) {
      const v = video?.items?.find((x) => x.bvid === config.bvid)
      if (!['ok', 'partial'].includes(video?.status) || v?.status !== 'ok') return '未能读取配套视频互动状态'
      if (v.liked !== true) needed.push('点赞')
      if (!Number.isInteger(v.coinCount) || v.coinCount < 1) needed.push('投币')
      if (v.favorited !== true) needed.push('收藏')
    }
    return needed.length ? '还需' + needed.join('、') + '，完成后再检测' : ''
  } catch (e) {
    return e?.code === 307044 ? '操作频繁，请稍后重试' : '检测失败，请稍后重试'
  } finally {
    clearTimeout(timer)
  }
}

export function installAccess(h, src) {
  h.store.gate = access.mode
  h.store.video = access.bvid
  h.sdk = async () => {
    // The Toy container can serve the document in a separate iframe origin.
    const hosted = window.self !== window.top || /(^|\.)bilibili(toy)?\.com$/i.test(location.hostname)
    if (!window.toy && hosted) {
      try {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script')
          const timer = setTimeout(reject, 6000)
          script.onload = () => {
            clearTimeout(timer)
            resolve()
          }
          script.onerror = () => {
            clearTimeout(timer)
            reject()
          }
          script.src = src
          document.head.append(script)
        })
      } catch {
        return null
      }
    }
    return window.toy
  }
  h.verify = async () => verify(await h.sdk())
}
