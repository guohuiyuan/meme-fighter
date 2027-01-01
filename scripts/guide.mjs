import fs from 'node:fs'
import assert from 'node:assert/strict'
import { roster } from '../src/combat.js'
import { engineWorld } from '../src/duel.js'
import { arts } from '../src/arts.js'
import { tips } from '../src/finishers.js'
import { plan, laneDepth } from '../src/reach.js'
import { trainingGame, practiceStep, lesson, skillNote } from '../src/training.js'

const doc = [
  '# 万梗大乱斗 · 实战手册',
  '',
  '在选角或单机战斗中按 P 打开出招表，点「技能数值」切换技能，点「连招教学」看按键慢放。手机按招式短名操作。下表使用默认键位。1P 用 J 攻击、K 跳跃、L 防御、H 翻滚，Y、U、I 放小招，O 放必杀。2P 用 Z、X、C、V。选角或暂停时按 Tab 可自定义两人的键位，游戏内提示会同步更新。',
  '',
  '## 怎么读数值',
  '',
  '- 所有示例在霓虹天街同一纵深、双方满状态下通过战斗引擎逐帧实测。每秒 60 帧，第 1 帧按下第一键，普通攻击简称「攻」。距离按角色脚下中心计算，贴身两拳示例距离 49。中途可以根据目标位移调整站位。',
  '- 前摇是第一段发动前的动作帧，后摇是最后一段动作结束后的收招帧。命中帧从按键开始计算，含弹道飞行。命中停顿、跳跃落地和动作中间的多段间隔会影响实际时间。同一帧的多次扣血合并记录。',
  '- 伤害列为该距离对静止、不防守目标实际扣血，包含连击减伤、标记、场地余波和特殊加成。距离变化、护盾、无敌与反弹会改变结果。分身攻击受电脑决策影响，单招召唤只统计直接伤害。',
  '- 主击削防是配置的单次基础值，特殊段数可覆盖。防御压力超过 180 才破防，会随时间衰减。霸体帧内，优先级不高于自身的一般攻击无法打断招式，仍然扣血。反弹等级须达到飞弹抗性并在反弹窗口接触弹体。',
  '- 每套列出原始法力开销，不减去回蓝和返还。抓人时，破防后补一拳、松攻击靠近，抓稳后再打两下接技能。第三拳会让对手脱手。',
  '- 翻滚测试在首次受伤后到末击前，逐帧分别尝试一次向右翻滚，列出扣血最少的样本。没有滚出不代表无法防御、受身或换线。跳跃、召唤、开盾起手也可能在第一击前被躲开。范围为首段发动时的距离，纵深按中心线上下各算，飞弹射程按直线估算。',
  '',
  '## 通用招式',
  '',
  '普通攻击前三段基础伤害为 18、21、28，第四段为 38。跑攻为 35，空中攻击为 29。Grok 的普通攻击起手慢 2 帧，横向判定多 10 单位。普攻命中后在收招阶段接技能，打空则要等动作结束。',
  '',
  '轻点翻滚消耗 36 SP，标准地滚共 24 帧，体力充足时起手获得 19 帧无敌，体力不足时为 12 帧。对方金色光弧消失后再打。',
  '',
  '## 角色索引',
  '',
  roster.map((r, i) => '[' + r.name + '](#' + (i + 1) + '-' + r.name.toLowerCase() + ')').join(' · '),
  '',
]
const output = []
function measure(id, route, defend = false) {
  const g = trainingGame(id, id === 4 ? 0 : 4, route.distance)
  const [, b] = engineWorld(g).fighters
  const hits = [],
    events = new Set()
  let roll = 0
  for (let i = 0; i < route.duration; i++) {
    const hp = b.hp
    practiceStep(g, route.taps, i + 1 === defend ? { x: 1, roll: true } : {})
    if (!roll && b.tag === 'roll') roll = g.tick
    if (defend && g.tick >= defend && !roll && !b.quickRoll) return null
    if (b.hp < hp) hits.push([g.tick, hp - b.hp])
    for (const fx of g.fx) if (fx.finisher) events.add(fx.finisher)
  }
  return { hits, damage: b.maxhp - b.hp, roll, bonus: [...events].join('、') }
}
function reach(a, e) {
  const s = plan(a, e)
  if (s.summon) return '前方 74 · 错线 18'
  if (s.global) return '全场'
  if (s.flight) {
    const p = s.flight
    const travel = p.hx + Math.round(p.vx * ((p.turn || p.life) - 1))
    return (
      (p.homing ? '追踪' : p.turn ? '折返' : p.fan ? '散射' : '直射') +
      '约 ' +
      travel +
      ' · 纵深 ' +
      laneDepth
    )
  }
  if (e.effect === 'exposure') return '锁定 410 · 首拍 108 × 32'
  if (e.effect === 'fault') return '前方 286 · 纵深 27'
  return (s.front ? '向前 ' : '两侧各 ') + s.range + ' · 纵深 ' + s.depth
}
for (const [id, list] of arts.entries()) {
  const actor = engineWorld(trainingGame(id, id === 4 ? 0 : 4, 68)).fighters[0]
  const skill = {},
    routes = []
  doc.push(
    '## ' + (id + 1) + ' ' + roster[id].name,
    '',
    lesson(id, 1).strategy + ' ' + tips[id],
    '',
    '| 1P / 2P | 技能 | MP | 起手距离 | 实测分段伤害 | 命中帧 | 前摇 / 后摇 | 主击削防 | 优先级 / 霸体帧 | 反弹 / 弹抗 | 首段范围 |',
    '|---|---|---:|---:|---|---|---|---:|---|---|---|',
  )
  for (const e of list) {
    const action = actor.actions[e.key]
    const distance =
      {
        thrust: 135,
        fault: 168,
        brand: 75,
        return: 110,
        snowball: 240,
        express: 195,
        exposure: 195,
        seek: 105,
        query: 120,
        snapshot: 165,
        pierce: 130,
        sleep: 130,
        crescent: 105,
      }[e.effect] || 68
    const route = { distance, taps: [{ tick: 1, key: e.key }], duration: e.effect === 'copy' ? 16 : 180 }
    const { hits, damage } = measure(id, route)
    assert.ok(damage || e.effect === 'copy', e.name)
    const values = {
      distance,
      damage,
      parts: hits.map((h) => h[1]).join('+'),
      frames: hits.map((h) => h[0]).join('/'),
      startup: action.frames[0].t,
      ground: !!action.needGround,
      reach: reach(actor, e),
    }
    skill[e.key] = values
    doc.push(
      '| ' +
        [
          e.p1 + ' / ' + e.p2,
          e.name,
          e.mp,
          distance,
          values.parts ? (hits.length > 1 ? values.parts + ' = ' : '') + damage : '召唤',
          values.frames || '无',
          values.startup + ' / ' + e.recovery,
          e.pressure,
          e.priority + ' / ' + e.armor,
          e.reflect + ' / ' + e.resistance,
          values.reach,
        ].join(' | ') +
        ' |',
    )
  }
  doc.push(
    '',
    ...list.map(
      (e) =>
        '- **' +
        e.p1 +
        ' ' +
        e.name +
        '**　' +
        e.command +
        '，' +
        (skill[e.key].ground ? '地面释放' : '可空放') +
        '。' +
        skillNote(id, e) +
        '。',
    ),
    '',
    '### 连招与打法',
    '',
  )
  for (const index of [0, 1]) {
    const route = lesson(id, index)
    const { hits, damage, bonus } = measure(id, route)
    let defense
    const last = hits.at(-1)[0]
    for (let tick = hits[0][0] + 1; tick < last; tick++) {
      const attempt = measure(id, route, tick)
      if (attempt?.roll && attempt.roll < last && (!defense || attempt.damage < defense.damage))
        defense = attempt
    }
    const mp = route.taps.reduce((n, t) => n + t.mp, 0) + (id === 2 && index ? 105 : 0)
    const escape =
      hits.length === 1
        ? '仅一次命中，提前躲开'
        : defense
          ? '第 ' + defense.roll + ' 帧右滚，实扣 ' + defense.damage
          : '末击前未滚出'
    routes.push({ damage, count: hits.length, mp, escape, bonus })
    const seq = route.taps
      .map(
        (t) =>
          t.label +
          ' (' +
          t.p1 +
          ' / ' +
          t.p2 +
          ') 第 ' +
          t.tick +
          ' 帧（' +
          ((t.tick - 1) / 60).toFixed(2) +
          ' 秒）',
      )
      .join(' → ')
    doc.push(
      '**' + route.name + '**　' + seq,
      '',
      route.tip +
        ' 同线起手距离 ' +
        route.distance +
        '，消耗 ' +
        mp +
        ' MP' +
        (route.taps[0].key === 'jump' ? ' 和 8 SP' : '') +
        '。',
      '',
      '- 实测 ' +
        hits.length +
        ' 次扣血，共 ' +
        damage +
        ' 伤害' +
        (bonus ? '，触发「' + bonus + '」' : '') +
        '。',
      '- ' + hits.map(([tick, n]) => '第 ' + tick + ' 帧扣 ' + n).join('，') + '。',
      '- 翻滚测试中，' + escape + '。',
      '',
    )
  }
  output.push({ skill, routes })
}
function save(file, content) {
  if (process.argv.includes('--check'))
    assert.equal(
      fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n'),
      content,
      'Run node scripts/guide.mjs to refresh ' + file,
    )
  else fs.writeFileSync(file, content)
}
save(
  'src/measurements.js',
  '// Generated by node scripts/guide.mjs from deterministic combat simulations.\nexport const measurements = [\n' +
    output.map((o) => '  ' + JSON.stringify(o) + ',').join('\n') +
    '\n]\n',
)
save('docs/GUIDE.md', doc.join('\n').replaceAll(' / ,', ' / 逗号'))
console.log(
  'Verified ' +
    output.length +
    ' fighters, ' +
    arts.flat().length +
    ' skills, ' +
    output.length * 2 +
    ' routes.',
)
