import { keyLabel } from './keymap.js'
import { match, step } from './combat.js'
import { engineWorld } from './duel.js'
import { arts } from './arts.js'
import { tips } from './finishers.js'
import { demoHint } from './telegraph.js'

// Explain conditional effects separately from the measured stationary sample.
const conditions = [
  { skill: '卷中后 2 秒内接海啸，打同一人翻倍', ult: '普通 210，回潮标记后 420' },
  {
    skill: '获得 40 护盾，击退两侧近敌',
    lift: '最多 2 人，每个分身有 225 生命',
    ult: '获得 80 护盾，每个分身另引爆 110',
  },
  { skill: '每次续射 35 MP，第三次改射 172 重炮', slam: '三发各 21，近身能同时命中' },
  { skill: '催眠 90 帧，别用普攻提前打醒', ult: '普通催眠 85 帧，睡梦中引爆可打 588' },
  { lift: '反弹窗前 5 帧绝反，飞弹三倍伤害', slam: '四段地刺，每人只受一次 68 伤害' },
  { skill: '去程挂印，回程再中同一人打 108', slam: '焰印每 18 帧爆一次，共三次，每次 19' },
  {
    skill: '冰封 66 帧，再中吐息会碎冰',
    lift: '起手 54，砸中空中敌人 108',
    ult: '落地震心伤害翻倍，另发双向冰浪',
    slam: '横扫 43，另发 34 伤害的月刃',
  },
  { ult: '获得 98 护盾，持续 300 帧', skill: '消耗余盾，每点额外增加 2 伤害' },
  { slam: '月阵每 24 帧一拍，三拍各削防 72', ult: '距离至少 200 时，每拍由 33 提升至 66' },
  { ult: '前四拳中三拳，末拳 4.5 倍并返还 55 MP' },
  { slam: '脚下每 30 帧震一次，三拍各削防 82', ult: '敌人越多末段越强，最多按 4 人算' },
  {
    skill: '两发打中同一人，2 秒内接星尾追背',
    lift: '受伤或反弹，回爪由 68 提升至 170',
    slam: '双星两发命中后追背，伤害变为 203',
  },
  { skill: '三发各 36，贴身可同时命中', ult: '震心 122 × 32，地面两倍，跳砸四倍' },
  { skill: '14 动作帧后补判一次，同一人只中一次', ult: '盖章后 2 秒内接，末段由 130 提升至 520' },
  { slam: '空中按下急降，落地由 53 提升至 212' },
  { ult: '自己加 67 盾，队友加 105 盾，半血以下治疗翻倍' },
  { ult: '每段基础 62，每前冲 100 额外增加 46' },
  { skill: '打中距离至少 85，伤害由 48 提升至 192' },
  { lift: '定格 82 帧，后撤后接天幕', ult: '首拍命中定格敌人触发显影，末拍范围扩大' },
  { skill: '橙盾 91 帧内可反破近身地面轻击', ult: '生命不超过 30% 时，伤害和范围都变三倍' },
]
export function skillNote(id, e) {
  return conditions[id][e.key] || demoHint(id, e, tips)
}

// Inputs are one-based 60 Hz ticks. Both the guide generator and the replay
// run these through the same pad as a human player, including hitstop.
const routes = [
  [
    'lift',
    '回潮引浪',
    145,
    'skill:1 ult:57',
    '回潮把人拉回，看到海啸键亮起再接。',
    '先用回潮拦路，留够法力再贴身。',
  ],
  [
    'slam',
    '双份草稿',
    125,
    'lift:1 lift:61',
    '第一人落地后再召一人，等回蓝再放星火。',
    '站在分身后面，敌人近身就用重印破防。',
  ],
  [
    'ult',
    '三次追问',
    120,
    'skill:1 attack:30 attack:41 attack:52',
    '看到攻击键亮起就点，第三次追射重炮。',
    '同线用追问，敌人换线改用散射。',
  ],
  [
    'skill',
    '噩梦引爆',
    105,
    'skill:1 ult:65',
    '等泡泡催眠再放极夜，中间不要补拳。',
    '先让泡泡追人，没睡着就别急着交大招。',
  ],
  [
    'lift',
    '拉近交叉斩',
    61,
    'attack:1 ult:17',
    '普攻命中再接蚀月，第一斧把人拉近。',
    '挑月斧迎击飞弹，裂地截住直线冲锋。',
  ],
  [
    'slam',
    '狐火折返',
    110,
    'skill:1 ult:68',
    '等回程狐火引爆，再开封卷吸近对手。',
    '保持同线让狐火打两次，用烙印封路。',
  ],
  [
    'lift',
    '冰封升坠',
    100,
    'skill:1 lift:51',
    '看到冰封再升坠，距离太远就再喷一次。',
    '吐息先手，近身升坠，背后有人用摆尾。',
  ],
  [
    'skill',
    '蓄盾冲撞',
    235,
    'ult:1 skill:71',
    '站在共振外沿开盾，不震飞目标再冲撞。',
    '余盾越厚冲撞越痛，别先用盾硬吃攻击。',
  ],
  [
    'slam',
    '远月压制',
    265,
    'slam:1 ult:63',
    '泛音铺阵后保持远距，满月吃到远月加成。',
    '优先拉开到 200 以上，月阵守住前方。',
  ],
  [
    'ult',
    '单拳爆发',
    48,
    'attack:1 ult:16',
    '第一拳试探，打中就开大，留意对方翻滚。',
    '贴身打灵感，前四拳至少中三拳才有爆拳。',
  ],
  [
    'slam',
    '回声聚拢',
    220,
    'skill:1 ult:100',
    '等收音往返两次再开扩音，给减伤留时间。',
    '快讯守脚下，扩音留给多人扎堆时使用。',
  ],
  [
    'lift',
    '双星追背',
    105,
    'skill:1 slam:65',
    '双星两发打中同一人，星尾亮起再追背。',
    '星尾没亮就先换线，镜爪迎击对方光波。',
  ],
  [
    'ult',
    '跳砸震心',
    70,
    'jump:1 ult:13',
    '原地起跳，在空中按翻天，落地贴身砸中。',
    '尽量贴住对手，远处先用喷嚏封住换线。',
  ],
  [
    'skill',
    '盖章下班',
    108,
    'skill:1 ult:62',
    '看到下班键亮起再出手，末段打同一人。',
    '盖章克制防御，等对方收滚再接冲撞。',
  ],
  [
    'ult',
    '空中急降',
    120,
    'jump:1 slam:13',
    '跳到对手附近再急降，地面直接按没有加成。',
    '蹬地躲近身攻击，空中急降惩罚追击。',
  ],
  [
    'lift',
    '近身开宴',
    65,
    'attack:1 ult:17',
    '普攻确认后开午茶，兼顾击退和队友回复。',
    '半血以下治疗翻倍，危险时退步拉开。',
  ],
  [
    'slam',
    '空中直送',
    255,
    'jump:1 ult:9',
    '保持同线，在空中按直送，留足冲刺距离。',
    '从远处起步，贴脸或靠墙时改用甩尾。',
  ],
  [
    'slam',
    '跳刺锋尖',
    145,
    'jump:1 skill:9',
    '原地起跳后突刺，保持棍尖距离吃到四倍。',
    '用突刺守中距离，贴身先重劈破防。',
  ],
  [
    'lift',
    '闪光显影',
    95,
    'lift:1 ult:47',
    '先闪光定格敌人，再用天幕锁定落点。',
    '连拍压制远处，等追兵贴身再闪光后撤。',
  ],
  [
    'ult',
    '落地雪球',
    330,
    'jump:1 slam:16',
    '起跳躲开低打点，空中按雪球，落地滚出。',
    '雪球越远越痛，残血时贴近再开雪崩。',
  ],
]

function binding(id, key) {
  if (key === 'attack' || key === 'jump')
    return {
      key,
      label: key === 'attack' ? '攻' : '跳',
      mp: 0,
      p1: keyLabel(undefined, 0, key),
      p2: keyLabel(undefined, 1, key),
    }
  return arts[id].find((a) => a.key === key)
}
export function lesson(id, index) {
  const [end, name, distance, sequence, tip, strategy] = routes[id]
  const taps = (index ? sequence : 'attack:1 attack:16 ' + end + ':28').split(' ').map((token) => {
    const [key, tick] = token.split(':')
    return { ...binding(id, key), tick: Number(tick) }
  })
  return {
    name: index ? name : '近身两拳',
    distance: index ? distance : 49,
    taps,
    strategy,
    tip: index ? tip : '第二拳命中再接' + taps[2].label + '，别打出第三拳。',
    duration: id === 1 && index ? 205 : 180,
  }
}

export function trainingGame(id, other, distance) {
  const g = match(id, other, false, 31, false, true, 2, { map: 3 })
  const [a, b] = engineWorld(g).fighters
  a.x = 200
  b.x = a.x + distance
  a.z = b.z = 50
  return g
}
export function practiceStep(g, taps, second = {}) {
  const tap = taps.find((t) => t.tick === g.tick + 1)
  step(g, 1 / 60, tap ? { [tap.key]: true, second } : { second })
}

export function comboReplay(id, other, index) {
  const route = lesson(id, index)
  let game, elapsed
  function reset() {
    elapsed = 0
    game = trainingGame(id, other, route.distance)
    game.demo = { route }
    game.demoView = { cam: 0, span: 0 }
  }
  function advance() {
    practiceStep(game, route.taps)
    const [a, b] = game.fighters
    game.demoView.cam = (a.x + b.x) / 2
    game.demoView.span = Math.max(580, Math.abs(b.x - a.x) + 320)
    game.sounds.length = 0
  }
  reset()
  advance()
  return {
    get game() {
      return game
    },
    update(dt) {
      elapsed += dt
      if (elapsed > route.duration / 39 + 0.65) {
        reset()
        advance()
      }
      const tick = Math.min(route.duration, Math.ceil(elapsed * 39))
      while (!game.end && game.tick < tick) advance()
    },
  }
}
