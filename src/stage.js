// A procedural moon observatory. All coordinates scale with the viewport, no background bitmap.
export function stage(p, w, h, mid, cam, time) {
  const { c, disc, poly, rect, line, gradient, burst } = p
  const horizon = mid - h * 0.214,
    center = w * 0.5 + (460 - cam) * 0.34,
    moonX = w * 0.68 + (460 - cam) * 0.08
  const unit = Math.min(w, h),
    r = unit * 0.109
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
    for (let j = -2; j < 32; j++) {
      const x = (j * w) / 28 + (460 - cam) * (0.035 + i * 0.025)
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
  for (let j = -3; j < 23; j++) {
    const x = (j * w) / 19 + (460 - cam) * 0.13,
      D = horizon * (0.07 + 0.026 * ((j * j) % 5))
    rect(x, horizon - D, w * 0.048, D, '#2c2c54')
    if (j % 3 === 0)
      poly([x - 5, horizon - D, x + w * 0.024, horizon - D * 1.6, x + w * 0.05 + 4, horizon - D], '#26274e')
    for (let i = 0; i < 3; i++) rect(x + 5 + i * 8, horizon - D + 6, 3, 5, '#ffc58a99')
  }
  const stone = gradient(0, horizon, 0, h, '#8a7898', '#161e44')
  stone.addColorStop(0.29, '#504b73')
  rect(-48, horizon, w + 96, h - horizon + 48, stone)
  for (let j = -14; j <= 14; j++)
    line(center + j * w * 0.059, horizon, center + j * w * 0.157, h + 38, '#25274d78', 2)
  for (let j = 0; j < 10; j++) {
    const Y = horizon + ((h - horizon) * j * j) / 72
    line(-48, Y, w + 48, Y, '#2623499a', 2)
    line(-48, Y + 2, w + 48, Y + 2, '#ceb2bc42', 1)
  }
  const rail = horizon - h * 0.043
  for (let j = -1; j < 11; j++) {
    const x = (j * w) / 9 + (460 - cam) * 0.22
    rect(x - 5, rail - 4, 10, horizon - rail + 6, '#272546')
    rect(x - 8, rail - 6, 16, 8, '#edb382')
    disc(x, rail - 13, 6, '#ffe8a3')
    disc(x, rail - 13, 14, '#ffb54b26')
  }
  line(-44, rail, w + 44, rail, '#312643', 6)
  line(-44, rail - 3, w + 44, rail - 3, '#fdd9a6', 2)
  line(-44, horizon, w + 44, horizon, '#ffd699ad', 3)
  c.save()
  c.translate(center, mid)
  c.scale(1, (unit * 0.19) / (w * 0.4))
  const R = w * 0.4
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
