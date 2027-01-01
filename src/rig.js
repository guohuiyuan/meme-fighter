import { frames } from './atlas.js'
import { compact } from './catalog.js'
import { pose, definition } from './motion.js'
export { pose }
import { roster, clamp } from './combat.js'

export function head(p, images, id, x, y, size, row = 0) {
  const img = images['heads.png']
  if (!img) return
  const c = p.c,
    d = img.width / 8,
    index = id * 3 + row
  c.drawImage(
    img,
    (index % 8) * d,
    Math.floor(index / 8) * d,
    d,
    d,
    x - size * 0.5,
    y - size * 0.5,
    size,
    size,
  )
}
export function drawFighter(p, f, images, x, y, k, t) {
  const { c, line, disc, poly } = p
  const mob = f.team === 1 && (f.role === 'guard' || f.role === 'heavy')
  const ally = f.team === 0 && f.role === 'guard'
  const frame = f.sprite ?? pose(f)
  const img = images['pose' + f.id + '.png'],
    box = frames[f.id]?.[frame]
  if (!img || !box) {
    disc(x, y - 61 * k, 56 * k, roster[f.id].ink, 3, roster[f.id].color)
    if (images['heads.png']) head(p, images, f.id, x, y - 61 * k, 106 * k)
    else p.txt(roster[f.id].name, x, y - 61 * k, 19 * k, '#fff9ea', 2)
    return
  }
  const [sx, sy, sw, sh, anchor, permille] = box,
    axe = f.id === 4
  const height = compact(f.id) ? 139 : f.id === 7 ? 152 : 177
  const m = f.move,
    impact = f.boxes
      ? f.boxes.attack
        ? 1
        : m?.fired
          ? 0.4
          : 0
      : m
        ? clamp(1 - Math.abs(m.frame - definition(f).impact) / 10, 0, 1)
        : 0
  const col = mob ? '#ff485e' : roster[f.id].color

  c.save()
  c.translate(x, y)
  c.scale(k * f.dir, k)
  if (!f.hp) c.globalAlpha *= clamp((1.02 - f.down) * 3, 0, 1)
  if (f.immune && !f.roll) c.globalAlpha *= 0.76 + 0.22 * Math.sin(t * 44)
  if (f.tumble && f.y) {
    c.translate(0, -height * 0.43)
    c.rotate(-clamp(0.16 + (420 - f.vy) * 0.0006, 0, 0.82))
    c.translate(0, height * 0.43)
  }
  if (f.flash && !f.guard && f.stun) {
    const force = f.recoil * f.dir * Math.min(1, f.flash * 7)
    c.translate(force * 0.81, 0)
    c.rotate(force * 0.006)
  }
  if (f.broken) c.rotate(-0.09 + 0.055 * Math.sin(t * 10))
  if (f.action === 'guardHit') c.rotate(-0.045)
  const unit = ((height / 165) * permille) / 1000
  if (f.roll && f.id !== 7) {
    const u = f.phaseTime / f.phaseLength
    const a = clamp((u - 0.085) / 0.815, 0, 1)
    const theta = Math.PI * 2 * (a - Math.sin(2 * Math.PI * a) * 0.08)
    const tuck = Math.sin(Math.PI * a)
    // Rotate the tucked drawing around the hips, planting the entry and exit feet.
    const pivot = sh * unit * 0.5
    const radius = pivot * (1 - tuck) + height * 0.333 * tuck
    c.translate(0, -radius)
    c.rotate(theta)
    c.translate((anchor - sw * 0.5) * unit * tuck, pivot)
  }
  const draw = (ox) => c.drawImage(img, sx, sy, sw, sh, ox - anchor * unit, -sh * unit, sw * unit, sh * unit)
  if (f.roll) {
    c.save()
    c.globalAlpha *= 0.48
    const a = f.phaseTime / f.phaseLength
    const angle = f.id === 7 ? Math.PI * 2 * a : 0
    const radius = height * (f.id === 7 ? 0.245 : 0.37)
    c.translate(f.id === 7 ? -height * 0.1 : 0, f.id === 7 ? -radius : -sh * unit * 0.5)
    c.rotate(angle)
    for (let i = 0; i < 2; i++) {
      c.rotate(Math.PI)
      c.beginPath()
      c.arc(0, 0, radius, i * 0.29, 1.8)
      c.lineWidth = 3
      c.strokeStyle = i ? col : '#fff8d2'
      c.stroke()
    }
    c.restore()
  } else if (Math.abs(f.vx) > 460) {
    c.save()
    c.globalAlpha *= 0.19
    draw(-32)
    c.globalAlpha *= 0.48
    draw(-59)
    c.restore()
  }
  if (m && (m.name === 'launch' || m.rush || m.kind === 'rise' || m.air) && m.fired && impact > 0.18) {
    c.save()
    c.globalAlpha *= impact * 0.33
    draw(-36)
    c.globalAlpha *= 0.5
    draw(-66)
    c.restore()
  }
  draw(0)
  if (f.shield > 0) {
    c.save()
    c.globalAlpha *= 0.64
    if (f.id === 7) {
      const hex = []
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * (i + 0.5)) / 3
        hex.push(height * 0.59 * Math.cos(a), height * (0.59 * Math.sin(a) - 0.52))
      }
      poly(hex, '#ffcd4b27', 5, '#ffde61')
    } else
      disc(
        0,
        -height * 0.52,
        height * 0.56,
        '#ffbf431d',
        f.counter ? 6 : 3,
        f.counter ? '#ff7234' : '#ffd681',
      )
    for (let i = 0; i < 4; i++) {
      const ang = t * 3 + i * Math.PI * 0.5
      p.burst(
        Math.cos(ang) * height * 0.56,
        (-0.52 + Math.sin(ang) * 0.56) * height,
        f.counter ? 18 : 11,
        '#fffabe',
        4,
        0.33,
      )
    }
    c.restore()
  }
  if (f.sleep > 0 && f.stasis === 'ice') {
    const h = height,
      w = h * 0.34
    p.poly(
      [-w, -h * 0.22, -w * 0.84, -h * 0.83, 0, -h * 1.09, w * 0.84, -h * 0.86, w, -h * 0.2, 0, 4],
      '#8cf6e84d',
      4,
      '#d6fff2',
    )
    for (const side of [-1, 1]) {
      p.poly(
        [0, 4, side * w, -h * 0.2, side * w * 0.84, -h * 0.83, side * w * 0.4, -h * 0.32],
        '#4cdbbd99',
        2,
        '#eefff6',
      )
      p.burst(side * w * 0.85, -h * (side > 0 ? 0.72 : 0.33), 13 + 4 * Math.sin(t * 9), '#ffffeb', 4, 0.24, t)
    }
  } else if (f.sleep > 0 && f.stasis !== 'flash') {
    disc(0, -height * 0.49, height * 0.56, '#ffa67852', 4, '#fff4d2')
    disc(-32, -height * 0.82, 10, '#ffffffbf')
    p.txt('Z z z', 22, -height - 6 * Math.sin(t * 5), 25, '#fff', 5, 0.13, '#7c3a23')
  }
  if (f.broken) {
    for (let j = 0; j < 3; j++) {
      const a = t * 6 + j * 2.094
      p.burst(Math.cos(a) * 32, -height * 0.93 + Math.sin(a) * 9, 9 + Math.sin(a) * 2, '#ffe44a', 5, 0.46, a)
    }
    if (f.followHits === 1) {
      c.save()
      c.scale(f.dir, 1)
      p.txt('可抓', f.dir * 49, -height * 0.64, 22, '#ffe84c', 5, 0.12)
      c.restore()
    }
  }
  if (f.grabHits != null) {
    c.save()
    c.scale(f.dir, 1)
    const tx = -f.dir * 52,
      ty = -height * 0.78
    for (let n = 0; n < 2; n++)
      disc(tx + n * 17 - 8, ty, 6, n < f.grabHits ? '#ffca38' : '#2d241c', 2, '#fff2b9')
    if (f.grabHits === 2) p.txt('接技能', tx, ty - 22, 20, '#ffec78', 5, 0.1)
    c.restore()
  }
  if (f.rising) {
    c.save()
    c.translate(0, -height * 0.4)
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.arc(0, 0, 64 + i * 8, -1.58 + f.phaseTime * 0.09, 1.18 - i * 0.38)
      c.strokeStyle = i === 1 ? '#fff' : col
      c.lineWidth = 8 - i * 2
      c.stroke()
    }
    c.restore()
  }
  if (f.guard) {
    c.save()
    const load = f.guardLoad ?? 0
    const shield = load > 0.7 ? '#ff6336' : load > 0.42 ? '#ffc737' : '#76efac'
    c.globalAlpha *= f.action === 'guardHit' ? 1 : 0.72
    if (load > 0) {
      const x = height * 0.31
      p.rect(x - 4, -height * 0.81, 8, height * 0.47, '#281b14')
      p.rect(x - 2, -height * (0.34 + 0.47 * (1 - load)), 4, height * 0.47 * (1 - load), shield)
    }
    for (let j = 0; j < 2; j++) {
      const xx = height * (0.225 + j * 0.049)
      poly(
        [
          xx - 12,
          -height * 0.88,
          xx + 14,
          -height * 0.66,
          xx + 13,
          -height * 0.46,
          xx - 9,
          -height * 0.23,
          xx + 5,
          -height * 0.55,
        ],
        shield,
        1.2,
        '#fff',
      )
    }
    c.restore()
  }
  if (impact && m?.kind === 'attack' && m.name !== 'arc') {
    c.save()
    c.globalAlpha *= impact * 0.84
    if (frame === 16 || frame === 18) {
      const d = frame === 18 ? -1 : 1
      const ribbon = []
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20 - 0.5) * 2.43
        ribbon.push(10 + Math.cos(a) * 104, -89 - d * Math.sin(a) * 118)
      }
      for (let i = 20; i >= 0; i--) {
        const a = (i / 20 - 0.5) * 2.43
        ribbon.push(10 + Math.cos(a) * (104 - i * 1.2), -89 - d * Math.sin(a) * (118 - i * 0.68))
      }
      poly(ribbon, col, 3, '#fff')
    } else if (axe) {
      const points = []
      for (let j = 0; j <= 16; j++) {
        const a = -1.33 + j * 0.139
        points.push(13 + Math.cos(a) * 109, -91 + Math.sin(a) * 97)
      }
      for (let j = 16; j >= 0; j--) {
        const a = -1.33 + j * 0.139
        points.push(13 + Math.cos(a) * (109 - j), -91 + Math.sin(a) * (97 - j))
      }
      poly(points, '#ffca56', 2, '#fff5dd')
    } else {
      const h = height * (frame === 16 ? 0.92 : 0.55)
      for (let i = -1; i <= 1; i++) line(35, -h + i * 9, 92 - Math.abs(i) * 12, -h + i * 6 - 6, col, 3)
    }
    c.restore()
  }
  if (f.flash > 0.04) {
    c.save()
    c.globalAlpha *= 0.26
    disc(0, -height * 0.5, height * 0.18, '#ffffff')
    c.restore()
  }
  c.restore()
}
