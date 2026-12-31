// Terrain follows the same projection as fighter contact points. Distant layers move less.
export function stage(p, w, h, { cx, mid, cam, px, depth, width }, time) {
  const { c, disc, poly, rect, line, gradient, burst } = p
  const center = cx + (width / 2 - cam) * px
  const horizon = mid - 211 * depth
  const farScale = 0.79 + 0.21 * px
  const pan = (width / 2 - cam) * px
  const moonX = w * 0.5 + w * 0.18 * farScale + pan * 0.08
  const unit = Math.min(w, h),
    r = unit * 0.109 * farScale
  const sky = gradient(0, -42, 0, horizon, '#101841', '#f6a685')
  sky.addColorStop(0.49, '#585897')
  sky.addColorStop(0.8, '#d58a99')
  rect(-48, -48, w + 96, horizon + 65, sky)
  for (let j = 0; j < 74; j++) {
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
    poly([...pts, w + 80, horizon + 6], ['#80638d', '#514877', '#333761'][i])
  }
  for (let j = -7; j < 27; j++) {
    const x = w * 0.5 + (((j - 9.5) * w) / 19) * farScale + pan * 0.15,
      D = horizon * (0.07 + 0.026 * ((j * j) % 5))
    rect(x, horizon - D, w * 0.049 * farScale, D, '#2c2c54')
    if (j % 3 === 0)
      poly([x - 5, horizon - D, x + w * 0.024, horizon - D * 1.6, x + w * 0.05 + 4, horizon - D], '#26274e')
    for (let i = 0; i < 3; i++) rect(x + 5 + i * 8, horizon - D + 6, 3, 5, '#ffc58a99')
  }
  const stone = gradient(0, horizon, 0, h, '#8a7898', '#161e44')
  stone.addColorStop(0.29, '#504b73')
  rect(-48, horizon, w + 96, h - horizon + 48, stone)
  // Project long stone joints across the entire viewport, even at maximum zoom-out.
  const spacing = 84 * px
  const tileDepth = 48 * depth
  const distance = h + 55 - mid
  const count = Math.ceil((Math.max(center, w - center) + 85) / (spacing * 0.76))
  for (let j = -count; j <= count; j++) {
    const offset = (j + 0.5) * spacing
    line(
      center + offset * 0.76,
      horizon,
      center + offset * (1 + (0.24 * distance) / (mid - horizon)),
      h + 55,
      '#25274d78',
      2 * px,
    )
  }
  for (let j = -4; j < distance / tileDepth + 1; j++) {
    const y = mid + j * tileDepth
    line(-58, y, w + 58, y, '#2623499a', 2 * px)
    line(-58, y + 2 * px, w + 58, y + 2 * px, '#ceb2bc42', px)
  }
  const rail = horizon - 32 * px
  const posts = Math.ceil((Math.max(center, w - center) + 70) / (107 * px))
  for (let j = -posts; j <= posts; j++) {
    const x = center + j * 107 * px
    rect(x - 5 * px, rail - 4 * px, 10 * px, horizon - rail + 6 * px, '#272546')
    rect(x - 8 * px, rail - 6 * px, 16 * px, 8 * px, '#edb382')
    disc(x, rail - 13 * px, 6 * px, '#ffe8a3')
    disc(x, rail - 13 * px, 14 * px, '#ffb54b26')
  }
  line(-54, rail, w + 54, rail, '#312643', 6 * px)
  line(-54, rail - 3 * px, w + 54, rail - 3 * px, '#fdd9a6', 2 * px)
  line(-54, horizon, w + 54, horizon, '#ffd699ad', 3 * px)
  // Team-coloured gateposts sit just outside the playable ends of the platform.
  for (const side of [-1, 1]) {
    const x = center + side * (width / 2 + 36) * px
    if (x < -95 || x > w + 95) continue
    c.save()
    c.translate(x, horizon + 7 * depth)
    c.scale(px * side, px)
    const color = side < 0 ? '#5cddff' : '#ff7866'
    rect(-20, -121, 40, 120, '#30294a')
    rect(-16, -114, 5, 105, '#594464')
    for (const y of [-117, -44, -14]) {
      rect(-23, y, 46, 8, '#141c3a')
      rect(-23, y, 46, 2, '#f4bf82')
    }
    poly([-42, -123, 0, -144, 42, -123, 26, -115, -26, -115], '#262342', 2, '#efb677')
    disc(0, -149, 17, '#ffd67633')
    disc(0, -149, 6, '#ffedb9')
    poly([-10, -113, 10, -113, 10, -51, 0, -61, -10, -51], color)
    burst(0, -87, 8, '#fffde2', 4, 0.32)
    rect(-28, -7, 56, 11, '#171e3d')
    c.restore()
    const edge = center + side * (width / 2) * px
    line(edge, mid - 142 * depth, edge, mid + 142 * depth, '#f8be8475', 3 * px)
    for (const z of [-142, 0, 142]) burst(edge, mid + z * depth, 9 * px, color, 4, 0.48)
  }
  c.save()
  c.translate(center, mid)
  const R = 408
  c.scale(px, (depth * 160) / R)
  for (const m of [0.44, 0.52, 0.85, 0.95, 1]) disc(0, 0, R * m, '#00000000', m === 1 ? 5 : 2, '#f5cf9395')
  for (let j = 0; j < 36; j++) {
    c.rotate(Math.PI / 18)
    if (j % 3 === 0) poly([R * 0.87, 0, R * 0.96, -12, R * 1.04, 0, R * 0.96, 12], '#ffe3a5aa')
    else line(R * 0.9, 0, R * 0.95, 0, '#ffdb9699', 4)
  }
  burst(0, 0, R * 0.83, '#ffd49a26', 8, 0.44, 0.4)
  burst(0, 0, R * 0.47, '#ffd49a44', 8, 0.32)
  c.restore()
  for (let j = 0; j < 16; j++) {
    const x = ((((w + 48) * ((j * 37) % 17)) / 17 + time * 12) % (w + 48)) - 24
    const Y = (h * 3 + j * 187 - time * 21) % (h * 0.67)
    burst(x, Y, 2 + (j % 4), '#fff1bcb5', 4, 0.27, time * 0.63)
  }
}
