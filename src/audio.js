// In mix order. The second column is the padded duration of the packaged MP3
// in seconds. Never seek into a voice whose previous transient is still playing.
const cues = {
  ko: [0.72, 0.68],
  shatter: [0.8, 0.55],
  reflect: [0.73, 0.39],
  impact: [0.78, 0.39],
  hit: [0.66, 0.24],
  jab: [0.66, 0.26],
  block: [0.59, 0.27],
  ult: [0.54, 0.64],
  skill: [0.43, 0.38],
  land: [0.45, 0.33],
  swish: [0.28, 0.2],
  pick: [0.38, 0.13],
}
const priority = Object.keys(cues)
export function mixer(play) {
  const voices = new Map()
  let alternate = false
  return (events, time) => {
    if (!events.length) return
    // Leave room for the soundtrack. Count the quieter tails at reduced weight.
    let headroom = 1.34
    for (const [id, v] of voices) {
      if (time >= v.end) voices.delete(id)
      else headroom -= v.gain * (time < v.attackEnd ? 1 : 0.35)
    }
    for (const key of priority) {
      if (!events.includes(key)) continue
      if (key === 'swish' && (events.includes('hit') || events.includes('impact'))) continue
      let id = key
      if (key === 'hit' || (key === 'impact' && voices.has(key))) {
        id = alternate ? 'jab' : 'hit'
        if (voices.has(id)) id = alternate ? 'hit' : 'jab'
        alternate = id === 'hit'
      }
      if (voices.has(id)) continue
      const [volume, duration] = cues[id]
      const gain = Math.min(headroom, volume)
      if (gain < 0.12) break
      headroom -= gain
      voices.set(id, { gain, end: time + duration, attackEnd: time + Math.min(0.19, duration * 0.65) })
      play(id, gain)
    }
  }
}
