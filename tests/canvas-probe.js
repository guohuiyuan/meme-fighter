export function demo(h, feed) {
  let hp = 3
  return {
    update() {},
    draw() {
      const c = h.ctx,
        b = h.box
      c.fillStyle = '#213053'
      c.fillRect(0, 0, h.w, h.h)
      c.fillStyle = '#21e3ff'
      c.fillRect(b.cx - 140, b.cy - 120, 110, 200)
      c.fillStyle = '#ff5577'
      c.fillRect(b.cx + 30, b.cy - 120, 110, (200 * hp) / 3)
      c.fillStyle = '#ffe518'
      c.fillRect(b.cx - 140, b.cy + 110, 280, 92)
      c.fillStyle = 'black'
      c.font = 'bold 42px sans-serif'
      c.textAlign = 'center'
      c.fillText(feed ? 'PLAY' : hp ? 'ATTACK' : 'REPLAY', b.cx, b.cy + 170)
    },
    pointer(t, p) {
      if (t === 'pointerup' && Math.abs(p.x - h.box.cx) < 140 && Math.abs(p.y - h.box.cy - 156) < 46) {
        if (feed) return 'enter'
        hp = hp ? hp - 1 : 3
      }
    },
  }
}
