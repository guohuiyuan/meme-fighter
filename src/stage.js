import { pen } from './paint.js'
// One reusable far layer per host. Camera transforms still run at render rate.
function distant(p, w, h, horizon, pan, farScale, time, map, tier) {
  const { disc, poly, rect, gradient, burst } = p
  const moonX = w * 0.5 + w * 0.18 * farScale + pan * 0.08
  const unit = Math.min(w, h),
    r = unit * 0.109 * farScale
  if (map) landscape(p, w, horizon, pan, farScale, time, map, tier)
  else {
    const sky = gradient(0, -42, 0, horizon, '#10271f', '#ffd28d')
    sky.addColorStop(0.49, '#486250')
    sky.addColorStop(0.8, '#cd8e5c')
    rect(-48, -48, w + 96, horizon + 65, sky)
    for (let j = 0; j < (tier ? 24 : 74); j++) {
      const x = ((w + 40) * ((j * 317) % 79)) / 79 - 18,
        y = ((j * 61) % 99) * 0.007 * horizon
      if (j % 13) disc(x, y, 1 + (j % 4) * 0.27, '#fff6cfbb')
      else burst(x, y, 5 + 2 * Math.sin(time * 2 + j), '#fff8e2', 4, 0.2)
    }
    const y = horizon * 0.51
    for (let i = 5; i; i--) disc(moonX, y, r * (1 + 0.27 * i), '#ffe19e0c')
    disc(moonX, y, r, '#fff1d2')
    disc(moonX, y, r * 1.11, '#ffffff00', 1.4, '#fbeab6aa')
    for (let j = 0; j < 8; j++) {
      const X = ((j * 317 + w * 4 + time * (j + 4)) % (w + 360)) - 180,
        Y = horizon * (0.52 + (j % 4) * 0.085)
      poly(
        [X - 139, Y, X + 37, Y - 4, X + 94, Y - 1, X + 159, Y - 1, X + 88, Y + 3, X - 32, Y + 2],
        '#ffdac657',
      )
    }
    // Three parallax ridges and a distant city of lit windows.
    for (let i = 0; i < 3; i++) {
      const pts = [-64, horizon + 6]
      for (let j = -6; j < 36; j++) {
        const x = w * 0.5 + (((j - 14) * w) / 28) * farScale + pan * (0.035 + i * 0.025)
        const height =
          horizon *
          (0.11 +
            Math.abs((j % 28) - 14) * 0.01 +
            0.067 * Math.sin(j * 2.7 + i * 14) +
            0.047 * Math.sin(j * 0.86 + i) -
            i * 0.052)
        pts.push(x, horizon - height)
      }
      poly([...pts, w + 80, horizon + 6], ['#8b7854', '#515b40', '#323e2e'][i])
    }
    for (let j = -7; j < 27; j++) {
      const x = w * 0.5 + (((j - 9.5) * w) / 19) * farScale + pan * 0.15,
        D = horizon * (0.07 + 0.026 * ((j * j) % 5))
      rect(x, horizon - D, w * 0.049 * farScale, D, '#273028')
      if (j % 3 === 0)
        poly([x - 5, horizon - D, x + w * 0.024, horizon - D * 1.6, x + w * 0.05 + 4, horizon - D], '#242820')
      for (let i = 0; i < (tier ? 1 : 3); i++) rect(x + 5 + i * 8, horizon - D + 6, 3, 5, '#ffc58a99')
    }
  }
}
function backdrop(host, p, w, h, y, pan, k, t, id) {
  const tier = host?.quality || 0
  if (!host?.layer || host.noLayer || y <= 0) return distant(p, w, h, y, pan, k, t, id, tier)
  try {
    const layer = (host.sky ??= host.layer())
    if (!layer || layer === host.canvas) throw new Error('layer')
    const pw = Math.ceil(w + 80),
      ph = Math.ceil(y + 40)
    const key = host.skyKey
    if (
      !key ||
      key.id !== id ||
      key.tier !== tier ||
      key.w !== w ||
      key.h !== h ||
      Math.abs(key.pan - pan) > 24 ||
      Math.abs(key.y - y) > 8 ||
      Math.abs(key.t - t) >= (tier ? 0.5 : 0.125)
    ) {
      const scale = Math.min(1, Math.sqrt(720000 / (pw * ph)))
      const width = Math.ceil(pw * scale),
        height = Math.ceil((ph * scale) / 32) * 32
      if (layer.width !== width) layer.width = width
      if (layer.height !== height) layer.height = height
      const ctx = layer.getContext('2d')
      ctx.setTransform(scale, 0, 0, scale, 40 * scale, 40 * scale)
      distant(pen({ ctx }), w, h, y, pan, k, t, id, tier)
      host.skyKey = { id, w, h, t, y, pan, scale, tier }
    }
    const last = host.skyKey
    p.c.drawImage(
      layer,
      -40 + (pan - last.pan) * 0.1,
      (-40 * y) / last.y,
      layer.width / last.scale,
      ((layer.height / last.scale) * y) / last.y,
    )
  } catch {
    host.noLayer = true
    distant(p, w, h, y, pan, k, t, id, tier)
  }
}
// Terrain follows the same projection as fighter contact points. Distant layers move less.
export function stage(p, w, h, { cx, mid, cam, px, depth, width, map = 0 }, time, host) {
  const { disc, line, burst } = p
  const center = cx + (width / 2 - cam) * px
  const horizon = mid - 211 * depth
  const farScale = 0.79 + 0.21 * px
  const pan = (width / 2 - cam) * px
  const tier = host?.quality || 0
  backdrop(host, p, w, h, horizon, pan, farScale, time, map)
  if (tier && host.layer && !host.noLayer) {
    try {
      // Cache a slightly wider terrain slice. Scale around the same world origin
      // as the fighters, so even a zoom or a screen shake never moves the gates.
      const layer = (host.floorLayer ??= host.layer())
      if (!layer || layer === host.canvas || layer === host.sky) throw new Error('layer')
      const pitch = depth / px
      let key = host.floorKey
      const ratio = key && px / key.px
      if (
        !key ||
        key.w !== w ||
        key.h !== h ||
        key.mid !== mid ||
        key.map !== map ||
        key.width !== width ||
        key.tier !== tier ||
        Math.abs(key.pitch - pitch) > 0.001 ||
        ratio < 1 ||
        ratio > 1.4 ||
        Math.abs(cam - key.cam) * key.px > 100
      ) {
        const base = px * 0.87
        const scale = Math.min(0.86, Math.sqrt(650000 / ((w + 288) * (h + 80))))
        const W = Math.ceil((w + 288) * scale),
          H = Math.ceil((h + 80) * scale)
        if (layer.width !== W) layer.width = W
        if (layer.height !== H) layer.height = H
        const ctx = layer.getContext('2d')
        ctx.setTransform(scale, 0, 0, scale, 0, 40 * scale)
        ctx.clearRect(0, -40, W / scale, H / scale)
        const origin = cx + 144 + (width / 2 - cam) * base
        terrain(pen({ ctx }), w + 288, h, origin, mid, base, base * pitch, width, map, tier)
        key = host.floorKey = { w, h, mid, map, width, tier, pitch, cam, px: base, origin, scale }
      }
      const k = px / key.px
      p.c.drawImage(
        layer,
        center - key.origin * k,
        mid - (mid + 40) * k,
        (layer.width * k) / key.scale,
        (layer.height * k) / key.scale,
      )
    } catch {
      host.noLayer = true
    }
  }
  if (!tier || !host.layer || host.noLayer) terrain(p, w, h, center, mid, px, depth, width, map, tier)
  for (let j = 0; j < (tier === 2 ? 0 : tier ? 8 : map ? 39 : 16); j++) {
    const x = ((((w + 48) * ((j * 37) % 17)) / 17 + time * 12) % (w + 48)) - 24
    const Y = (h * 3 + j * 187 - time * 21) % (h * 0.67)
    if (map === 3) line(x, h * 0.7 - Y, x - 6, h * 0.7 - Y + 20, '#ffd4a450', 1.6)
    else if (map === 2) disc(x, h * 0.7 - Y, 1 + (j % 3), '#ffffffb0')
    else
      burst(
        x,
        map ? h * 0.7 - Y : Y,
        2 + (j % 4),
        map ? '#ffcabfce' : '#fff1bcb5',
        map ? 5 : 4,
        map ? 0.68 : 0.27,
        time * 0.63,
      )
  }
}

function terrain(p, w, h, center, mid, px, depth, width, map, tier) {
  const { c, disc, poly, rect, line, gradient, burst } = p
  const horizon = mid - 211 * depth
  const [stoneTop, stoneMid, stoneLow, trim] = [
    ['#ad9878', '#615846', '#242823', '#f5cf93'],
    ['#ef996f', '#9c4947', '#34201a', '#ffd375'],
    ['#f5f6e9', '#87ae9e', '#29443b', '#d5ffdb'],
    ['#ac5c34', '#4a3025', '#171713', '#ffd063'],
  ][map]
  const stone = gradient(0, horizon, 0, h, stoneTop, stoneLow)
  stone.addColorStop(0.29, stoneMid)
  rect(-48, horizon, w + 96, h - horizon + 48, stone)
  // Project long stone joints across the entire viewport, even at maximum zoom-out.
  const spacing = (tier === 2 ? 168 : 84) * px
  const tileDepth = (tier === 2 ? 96 : 48) * depth
  const distance = h + 55 - mid
  const count = Math.ceil((Math.max(center, w - center) + 85) / (spacing * 0.76))
  for (let j = -count; j <= count; j++) {
    const offset = (j + 0.5) * spacing
    line(
      center + offset * 0.76,
      horizon,
      center + offset * (1 + (0.24 * distance) / (mid - horizon)),
      h + 55,
      '#231f1a78',
      2 * px,
    )
  }
  for (let j = tier === 2 ? -2 : -4; j < distance / tileDepth + 1; j++) {
    const y = mid + j * tileDepth
    line(-58, y, w + 58, y, '#211f1b9a', 2 * px)
    if (!tier) line(-58, y + 2 * px, w + 58, y + 2 * px, '#e3c39e42', px)
  }
  const rail = horizon - 32 * px
  const posts = Math.ceil((Math.max(center, w - center) + 70) / (107 * px))
  for (let j = -posts; j <= posts; j++) {
    const x = center + j * 107 * px
    if (x < -64 || x > w + 64 || (tier && j % 2)) continue
    rect(x - 5 * px, rail - 4 * px, 10 * px, horizon - rail + 6 * px, '#2e271e')
    rect(x - 8 * px, rail - 6 * px, 16 * px, 8 * px, '#edb382')
    disc(x, rail - 13 * px, 6 * px, map ? trim : '#ffe8a3')
    if (!tier) disc(x, rail - 13 * px, 14 * px, '#ffb54b26')
  }
  line(-54, rail, w + 54, rail, '#31281f', 6 * px)
  line(-54, rail - 3 * px, w + 54, rail - 3 * px, '#fdd9a6', 2 * px)
  line(-54, horizon, w + 54, horizon, '#ffd699ad', 3 * px)
  // Team-coloured gateposts sit just outside the playable ends of the platform.
  for (const side of [-1, 1]) {
    const x = center + side * (width / 2 + 36) * px
    if (x < -95 || x > w + 95) continue
    c.save()
    c.translate(x, horizon + 7 * depth)
    c.scale(px * side, px)
    const color = side < 0 ? '#67e5a3' : '#ff6955'
    rect(-20, -121, 40, 120, '#31261d')
    rect(-16, -114, 5, 105, '#654737')
    for (const y of [-117, -44, -14]) {
      rect(-23, y, 46, 8, '#211b15')
      rect(-23, y, 46, 2, '#f4bf82')
    }
    poly([-42, -123, 0, -144, 42, -123, 26, -115, -26, -115], '#34271c', 2, '#efb677')
    disc(0, -149, 17, '#ffd67633')
    disc(0, -149, 6, '#ffedb9')
    poly([-10, -113, 10, -113, 10, -51, 0, -61, -10, -51], color)
    burst(0, -87, 8, '#fffde2', 4, 0.32)
    rect(-28, -7, 56, 11, '#211c18')
    c.restore()
    const edge = center + side * (width / 2) * px
    line(edge, mid - 142 * depth, edge, mid + 142 * depth, '#f8be8475', 3 * px)
    for (const z of [-142, 0, 142]) burst(edge, mid + z * depth, 9 * px, color, 4, 0.48)
  }
  c.save()
  c.translate(center, mid)
  const R = Math.min(width * 0.44, 460)
  c.scale(px, (depth * 160) / R)
  for (const m of [0.44, 0.52, 0.85, 0.95, 1]) disc(0, 0, R * m, '#00000000', m === 1 ? 5 : 2, trim + '95')
  for (let j = 0; j < 36; j++) {
    c.rotate(Math.PI / 18)
    if (j % 3 === 0) poly([R * 0.87, 0, R * 0.96, -12, R * 1.04, 0, R * 0.96, 12], '#ffe3a5aa')
    else if (!tier) line(R * 0.9, 0, R * 0.95, 0, '#ffdb9699', 4)
  }
  burst(0, 0, R * 0.83, trim + '42', [8, 5, 6, 4][map], 0.44, 0.4)
  burst(0, 0, R * 0.47, '#ffd49a44', 8, 0.32)
  c.restore()
}

function landscape(p, w, y, pan, k, t, id, tier) {
  const { c, gradient, disc, line, poly, rect } = p
  const [night, dawn] = [[], ['#af3526', '#ffd980'], ['#0d251f', '#94ce9f'], ['#141611', '#cd482b']][id]
  const sky = gradient(0, 0, 0, y, night, dawn)
  rect(-50, -60, w + 100, y + 64, sky)
  const x = w * 0.67 + pan * 0.075,
    r = Math.min(y * 0.31, 103 * k)
  if (id === 2) {
    const stride = tier ? 6 : 2
    for (let i = -12; i <= w / 9 + 12; i += stride) {
      const a = i * 9 + pan * 0.06,
        b = y * (0.41 + 0.12 * Math.sin(i * 0.113 + t * 0.4) + 0.06 * Math.cos(i * 0.04))
      const g = gradient(0, b - y * 0.44, 0, b, '#9aff9400', '#adff888c')
      g.addColorStop(0.78, '#96ff813a')
      rect(a, b - y * 0.44, stride * 9 + 1, y * 0.44, g)
    }
    for (let j = 0; j < 17; j++) {
      const a = ((j - 2) * w) / 12 + pan * 0.14,
        b = y * (0.39 + 0.27 * Math.sin(j * 8.3)),
        d = w * 0.14
      poly([a - d, y, a, b, a + d, y], '#4e7967')
      poly([a - d, y, a, b, a - d * 0.16, b + (y - b) * 0.56, a - d * 0.36, b + (y - b) * 0.47], '#cffae4')
      poly(
        [
          a,
          b,
          a + d * 0.56,
          b + 0.56 * (y - b),
          a + d * 0.18,
          b + 0.32 * (y - b),
          a + d * 0.13,
          b + 0.5 * (y - b),
        ],
        '#97d4b1',
      )
    }
    rect(-50, y * 0.83, w + 100, y * 0.18, '#3b7461')
    for (let i = 0; i < (tier ? 8 : 32); i++)
      rect(
        ((i * 137 + pan * 0.37 + w * 2 + t * 11) % (w + 120)) - 90,
        y * (0.84 + (i % 8) * 0.019),
        20 + (i % 6) * 15,
        2,
        '#cbffdfa1',
      )
    for (let i = -2; i < 12; i++) {
      const a = (i * w) / 9 + pan * 0.47,
        d = (38 + ((i * i) % 31)) * k
      poly(
        [a - d * 0.5, y, a - d * 0.17, y - d * 0.83, a + d * 0.17, y - d, a + d * 0.34, y],
        '#5f8d76',
        2,
        '#c2ffcc',
      )
      poly([a - d * 0.5, y, a - d * 0.17, y - d * 0.83, a + d * 0.17, y - d, a, y], '#ebfff0')
    }
    return
  }
  for (let i = 5; i > 0; i--) disc(x, y * 0.46, r * (1 + i * 0.15), '#ffdf9311')
  disc(x, y * 0.46, r, id === 1 ? '#fff2af' : '#ff8665')
  if (id === 3) {
    for (let i = 0; i < 7; i++) rect(x - r, y * 0.46 + i * r * 0.14, r * 2, 2 + i, '#ac3c24')
    for (let layer = 0; layer < 2; layer++)
      for (let j = -9; j < 35; j++) {
        const a = (w / 22) * j + pan * (layer ? 0.34 : 0.13),
          h = y * (0.26 + 0.16 * Math.cos(j * 14) + (!layer ? 0.27 : 0))
        rect(a, y - h, w / 22 + 1, h, layer ? '#201813' : '#6a2f21')
        const neon = j % 2 ? '#ffdc65' : '#ff6549'
        if (j % 3) line(a, y - h, a + w / 22, y - h, neon, 2)
        if (j % 4 === 0) rect(a + 6, y - h - 31, 2, 33, neon)
        for (let b = 9; b < h; b += tier ? 35 : 14)
          rect(a + 6, y - h + b, w / 37, 3, b % 3 ? neon + '7c' : '#ffa34c90')
      }
    for (let i = 0; i < 6; i++) {
      const a = ((i * 473 + t * 119 + 2 * w) % (w + 280)) - 120
      line(a, y * (0.19 + i * 0.11), a - 73, y * (0.19 + i * 0.11) + 6, i % 2 ? '#ff6945' : '#b5ff88', 3)
    }
    return
  }
  for (let i = 0; i < 3; i++)
    for (let j = -4; j < 14; j++) {
      const a = (j * w) / 8 + pan * (0.08 + 0.11 * i)
      poly(
        [a - w * 0.28, y, a, y * (0.38 + 0.13 * i + 0.16 * Math.cos(4 * j + i)), a + w * 0.28, y],
        ['#e48069', '#b0533b', '#743626'][i],
      )
    }
  for (const side of [-1, 1]) {
    c.save()
    c.translate(w * (0.5 + side * 0.32) + pan * 0.52, y)
    const s = Math.min(k, y / 300, w / 920)
    c.scale(s, s)
    for (const a of [-95, 95]) {
      rect(a - 11, -197, 22, 200, '#732338')
      rect(a - 10, -197, 6, 196, '#f0653c')
      rect(a - 14, -49, 28, 50, '#321e15')
      const q = a * 1.38
      line(q, -194, q, -130, '#281b11', 3)
      disc(q, -124, 23, '#ffab4340')
      disc(q, -124, 15, '#ff9843', 3, '#b83234')
      rect(q - 8, -108, 16, 6, '#412317')
    }
    rect(-129, -157, 258, 10, '#ee5932')
    rect(-145, -198, 290, 16, '#c0362f')
    poly([-176, -226, -112, -209, 112, -209, 176, -226, 151, -195, -151, -195], '#391e15')
    rect(-16, -193, 32, 52, '#4e1c28', 3, '#ffbb5b')
    c.restore()
  }
}
