export const ink = '#211c18',
  gold = '#ffcc46',
  white = '#fff9ea',
  jade = '#74e7ae',
  coral = '#ff7960'
export function pen(h) {
  const c = h.ctx
  function rect(x, y, w, d, col) {
    c.fillStyle = col
    c.fillRect(x, y, w, d)
  }
  function path(points) {
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.closePath()
  }
  function fill(col, line, stroke = ink) {
    c.fillStyle = col
    c.fill()
    if (line) {
      c.lineJoin = 'round'
      c.strokeStyle = stroke
      c.lineWidth = line
      c.stroke()
    }
  }
  function poly(points, col, line = 0, stroke) {
    path(points)
    fill(col, line, stroke)
  }
  function disc(x, y, r, col, line, stroke) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    fill(col, line, stroke)
  }
  function bar(x, y, w, d, col, skew = 8, line = 0, stroke) {
    const a = x - w / 2,
      b = y - d / 2
    poly([a + skew, b, a + w + skew, b, a + w - skew, b + d, a - skew, b + d], col, line, stroke)
  }
  function txt(s, x, y, n, col = white, border = 0, slant = 0, stroke = ink, align = 'center', max = 1e4) {
    c.save()
    c.translate(x, y)
    c.transform(1, 0, -slant, 1, 0, 0)
    c.font = '900 ' + n + 'px ' + h.font
    c.textAlign = align
    c.textBaseline = 'middle'
    if (max < 1e4) {
      const ratio = Math.min(1, max / Math.max(1, c.measureText(String(s)).width))
      if (ratio < 1) c.scale(ratio, ratio)
    }
    if (border) {
      c.lineJoin = 'round'
      c.strokeStyle = stroke
      c.lineWidth = border
      c.strokeText(String(s), 0, 0)
    }
    c.fillStyle = col
    c.fillText(String(s), 0, 0)
    c.restore()
  }
  function line(x, y, X, Y, col, w = 2) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(X, Y)
    c.strokeStyle = col
    c.lineWidth = w
    c.stroke()
  }
  function gradient(x, y, X, Y, a, b) {
    const g = c.createLinearGradient(x, y, X, Y)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    return g
  }
  function burst(x, y, r, col, count = 12, jag = 0.65, angle = 0) {
    const points = []
    for (let i = 0; i < count * 2; i++) {
      const a = (Math.PI * i) / count + angle,
        k = r * (i % 2 ? jag : 1)
      points.push(x + k * Math.cos(a), y + k * Math.sin(a))
    }
    poly(points, col)
  }
  function icon(key, x, y, n, col = ink) {
    c.save()
    c.translate(x, y)
    c.scale(n / 40, n / 40)
    c.lineCap = 'round'
    if (key === 'bot') {
      line(0, -8, 0, -17, col, 4)
      disc(0, -17, 3, col)
      rect(-20, -2, 40, 10, col)
      bar(0, 3, 30, 25, col, 0, 3, col)
      for (const s of [-1, 1]) disc(s * 7, 2, 3, ink)
      rect(-6, 9, 12, 2, ink)
    } else if (key === 'sound' || key === 'mute') {
      poly([-17, -6, -10, -6, 0, -15, 0, 15, -10, 6, -17, 6], col)
      if (key === 'mute') {
        line(7, -5, 17, 5, col, 4)
        line(17, -5, 7, 5, col, 4)
      } else
        for (const r of [9, 17]) {
          c.beginPath()
          c.arc(-1, 0, r, -0.74, 0.74)
          c.lineWidth = 3
          c.strokeStyle = col
          c.stroke()
        }
    } else if (key === 'roll') {
      c.beginPath()
      c.arc(0, 0, 14, 0.19 * Math.PI, 1.85 * Math.PI)
      c.lineWidth = 5
      c.strokeStyle = col
      c.stroke()
      poly([3, -6, 17, 1, 19, -15], col)
    } else if (key === 'back') {
      line(12, 0, -14, 0, col, 4)
      line(-14, 0, -3, -11, col, 4)
      line(-14, 0, -3, 11, col, 4)
    } else if (key === 'bolt') poly([4, -20, -15, 3, -2, 3, -7, 20, 16, -5, 3, -5, 10, -20], col)
    else if (key === 'play') poly([-10, -16, 16, 0, -10, 16], col)
    else if (key === 'pause') {
      rect(-12, -14, 8, 28, col)
      rect(4, -14, 8, 28, col)
    } else if (key === 'fist') {
      for (let i = 0; i < 4; i++) bar(-13 + i * 9, -8 + Math.abs(i - 1) * 2, 7, 16, col, 0)
      poly([-16, 3, 17, 3, 16, 9, 9, 16, -9, 16], col)
      bar(-12, 4, 15, 7, col, 1)
    }
    c.restore()
  }
  return { c, rect, path, poly, disc, bar, txt, line, burst, icon, gradient }
}
export function region(key, x, y, w, h = w) {
  return { key, x, y, w, h }
}
export function hit(z, p) {
  return z && Math.abs(z.x - p.x) < z.w / 2 && Math.abs(z.y - p.y) < z.h / 2
}
export function button(p, z, text, color, icon, pressed = false) {
  const { x, y, w, h } = z,
    cy = y + (pressed ? 5 : 0),
    dark = color === gold,
    fg = dark ? ink : white
  p.bar(x, y + 7, w - 14, h - 6, ink, 8, 5)
  p.bar(x, cy, w - 14, h - 7, color, 8, 5)
  p.bar(x, cy - h * 0.5 + 8, w - 21, 4, '#ffffff70', 1)
  p.bar(x - 1, cy + h * 0.5 - 10, w - 19, 7, '#2916072d', 1)
  const size = Math.min(h * 0.45, w / (text.length + 2.48))
  if (icon) p.icon(icon, x - (text.length * 0.46 + 0.21) * size, cy, size * 1.02, fg)
  p.txt(text, x + (icon ? size * 0.72 : 0), cy - 1, size, fg, 1.3, 0.12, fg)
}
