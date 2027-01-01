import { roomArmies, roomSize, roomLimit, validSides } from '../../src/troops.js'
import { roster } from '../../src/combat.js'
import { maps, teamNames, teamColors } from '../../src/maps.js'
import {
  eligible,
  findMatch,
  lockstep,
  privateOptions,
  profile,
  score,
  saveProfile,
  strength,
  validRoom,
  validSeats,
} from './versus.js'

const errors = {
  not_logged_in: '请先登录 B 站',
  not_supported: '请在支持联机的 B 站 Toy 中打开',
  not_enabled: '当前作品未开通房间能力',
  consent_required: '需要在 B 站确认授权',
  rate_limited: '操作频繁，请稍后重试',
  room_full: '房间已满',
  room_not_found: '房间不存在',
  room_lost: '连接已断开',
  network: '网络异常，请稍后重试',
  307044: '操作频繁，请稍后再试',
}
function label(e) {
  return errors[e?.code] || '服务暂不可用，请稍后重试'
}
const escapeText = (value) =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const btn = (action, title, style = '') =>
  '<button type="button" data-act="' + action + '" class="' + style + '">' + title + '</button>'
const back = btn('home', '返回选人')
const board = btn('board', 'PK 连胜榜', 'jade')
const hub = btn('hub', '返回大厅')
const join = btn('join', '加入')
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
export function installPK(h, app) {
  const panel = document.createElement('section')
  panel.id = 'pk'
  panel.hidden = true
  document.body.append(panel)
  let current,
    revision = 0,
    map = 0,
    army = 0,
    page = 0,
    top = [],
    mine = '',
    lastRead = 0
  const show = (title, body) => {
    panel.hidden = false
    panel.innerHTML = '<div class="pk-card"><h2>' + title + '</h2>' + body + '</div>'
  }
  const hide = () => {
    panel.hidden = true
  }
  function open(message = '') {
    show(
      '联机 PK',
      '<p>' +
        roster[h.store.first].name +
        ' · 返回选人可换斗士</p>' +
        (message ? '<p class="warning">' + escapeText(message) + '</p>' : '') +
        '<div>' +
        btn('find', '实力匹配  1v1', 'hot') +
        board +
        '</div>' +
        '<p>近分匹配 · 无小兵 · 仅匹配计入全服最高连胜</p>' +
        '<div>' +
        btn('map', maps[map].name + ' · ' + maps[map].size + ' >') +
        btn('army', army ? '每队 ' + roomSize(army) + ' 兵 >' : '无小兵 >') +
        '</div>' +
        '<div>' +
        btn('create', '好友开房', 'jade') +
        '<input maxlength="24" aria-label="房间号" placeholder="房间号" autocomplete="off" spellcheck="false">' +
        join +
        '</div>' +
        '<p>房主可加入电脑、调整队伍 · 同色是队友</p>' +
        back,
    )
  }
  function renderBoard() {
    const rows = top
      .slice(page * 6, page * 6 + 6)
      .map(
        (r) =>
          '<li><b>' +
          r.rank +
          '</b><span>' +
          escapeText(r.nickname || '玩家') +
          '</span><strong>' +
          r.score +
          ' 连胜</strong></li>',
      )
      .join('')
    show(
      'PK 连胜总榜',
      '<p>全服历史最高 · 真人匹配 · 前 100 名</p><ol>' +
        (rows || '<p>等待首位擂主</p>') +
        '</ol><p>' +
        mine +
        '</p><div>' +
        (page ? btn('prev', '上一页') : '') +
        hub +
        (top.length > (page + 1) * 6 ? btn('next', '下一页') : '') +
        '</div>',
    )
  }
  async function ranking() {
    const n = ++revision
    page = 0
    if (lastRead && Date.now() - lastRead < 5000) return renderBoard()
    show('PK 连胜总榜', '<p>读取全服榜单…</p>' + hub)
    try {
      const toy = await h.sdk()
      if (!toy?.getRankList) throw { code: 'not_supported' }
      const params = { board: 1, period: 'all' }
      const list = await toy.getRankList({ ...params, limit: 100 })
      if (n !== revision) return
      top = list.filter((r) => Number.isInteger(r.rank) && Number.isInteger(r.score) && r.score > 0)
      lastRead = Date.now()
      mine = '游客可查看 · 登录后可上榜'
      renderBoard()
      const my = await toy.getMyRank?.(params)
      if (n === revision && my) {
        mine = my.ranked ? '我的排名  ' + my.rank + '  ·  最高 ' + my.score + ' 连胜' : '我的排名 · 尚未上榜'
        renderBoard()
      }
    } catch (e) {
      if (n === revision && !panel.querySelector('ol'))
        show(
          'PK 连胜总榜',
          '<p>' + (e?.code === 'not_supported' ? '请在 B 站 Toy 中查看全服榜单' : label(e)) + '</p>' + hub,
        )
    }
  }
  function release() {
    revision++
    const s = current
    current = null
    if (!s) return
    clearInterval(s.timer)
    clearTimeout(s.timeout)
    for (const off of s.off) off?.()
    if (s.started) app.disconnect()
    s.room.leave().catch(() => {})
  }
  function stop(message) {
    release()
    open(message)
  }
  async function opponentLeft(s) {
    if (s.done || s !== current) return
    s.done = true
    clearTimeout(s.timeout)
    release()
    if (!s.reserve) return open('成员离线，本场结束')
    const token = revision
    show('对手已离开', '<p>正在保留原有战绩…</p>')
    try {
      if (await s.reserve) await saveProfile(s.toy, s.stats)
      if (revision === token) open('对手已离开，本场不计，保留连胜')
    } catch {
      if (revision === token) open('对手已离开，战绩恢复失败')
    }
  }
  async function connect(kind) {
    const ranked = kind === 'find',
      id = h.store.first
    const code = panel.querySelector('input')?.value.trim().toUpperCase()
    if (kind === 'join' && !code) return panel.querySelector('input').focus()
    const rev = ++revision
    show('联机 PK', '<p>正在连接 B 站房间…</p>' + hub)
    try {
      const toy = await h.sdk()
      if (!toy?.room || !(await toy.isSupport('room'))) throw { code: 'not_supported' }
      const stats = ranked ? await profile(toy) : { elo: 1200, streak: 0 }
      if (rev !== revision) return
      const power = strength(stats.elo, id)
      const room = ranked
        ? await findMatch(toy.room, power, map)
        : kind === 'create'
          ? await toy.room.create(privateOptions(map, army))
          : await toy.room.join({ code })
      if (rev !== revision) {
        await room.leave()
        return
      }
      current = {
        room,
        toy,
        ranked,
        id,
        stats,
        off: [],
        players: new Map(),
        results: new Map(),
        since: Date.now(),
      }
      if (!validRoom(room, ranked, power)) return stop('房间模式不符，请核对房号')
      lobby(current)
    } catch (e) {
      if (rev === revision) stop(label(e))
    }
  }
  function lobby(s) {
    const { room, ranked, stats, id } = s
    const me = room.myId
    const teams = new Map()
    let bots = []
    function rosterState() {
      const members = room.members
      const sides = members.map((m, i) => teams.get(m.openId) ?? i)
      return { sides: sides.concat(bots.map((b) => b.side)), bots: bots.map((b) => b.id) }
    }
    function syncSeats() {
      if (!room.isHost || ranked || s.started || s.starting) return
      bots = bots.slice(0, roomLimit - room.members.length)
      const seats = rosterState()
      const signature = JSON.stringify(seats)
      if (room.members.length > 1 && s.broadcast !== signature) {
        room.send({ type: 'seats', ...seats, ids: room.members.map((m) => m.openId) })
        s.broadcast = signature
      }
    }
    s.editSeats = (action) => {
      if (!room.isHost || ranked || s.started || s.starting) return
      const people = room.members
      const { sides } = rosterState()
      const i = Number(action.split('-')[1]),
        j = i - people.length
      if (action === 'add' && sides.length < roomLimit) {
        const used = [...s.players.values()].map((p) => p.id).concat(bots.map((b) => b.id))
        bots.push({
          side: ((sides[people.findIndex((m) => m.isHost)] ?? 0) + 1) % 4,
          id: roster.findIndex((_, k) => !used.includes(k)),
        })
      } else if (action.startsWith('team-') && sides[i] != null) {
        const side = (sides[i] + 1) % 4
        if (people[i]) teams.set(people[i].openId, side)
        else bots[j].side = side
      } else if (action.startsWith('kick-') && bots[j]) bots.splice(j, 1)
      else if (action.startsWith('hero-') && bots[j]) bots[j].id = (bots[j].id + 1) % roster.length
      refresh()
    }
    const hello = { type: 'pick', id, elo: stats.elo, ranked }
    s.players.set(me, hello)
    function refresh() {
      if (s !== current || s.started) return
      const members = room.members
      const ready = members.every((m) => s.players.has(m.openId) && m.status === 'online')
      if (ranked) {
        show(
          '寻找实力相近的对手',
          '<p>评分 ' +
            stats.elo +
            ' · 当前 ' +
            stats.streak +
            ' 连胜</p>' +
            '<p>' +
            roster[id].name +
            ' · 1 对 1 · 无小兵</p><p>正在匹配… ' +
            Math.floor((Date.now() - s.since) / 1000) +
            ' 秒</p>' +
            btn('hub', '取消匹配'),
        )
        if (ready && members.length === 2 && room.isHost) start()
      } else {
        syncSeats()
        const { sides } = rosterState()
        const rows = sides
          .map((side, i) => {
            const m = members[i]
            const who = m
              ? escapeText(m.nickname || '玩家') + (m.openId === me ? ' · 我' : '')
              : '电脑 ' + (i - members.length + 1)
            const hero = m
              ? roster[s.players.get(m.openId)?.id]?.name || '连接中'
              : roster[bots[i - members.length].id].name
            const color = '<b style="color:' + teamColors[side] + '">' + teamNames[side] + '</b>'
            return (
              '<li class="seat">' +
              (room.isHost ? btn('team-' + i, color + ' ›') : color) +
              '<span>' +
              who +
              '</span>' +
              (!m && room.isHost
                ? btn('hero-' + i, hero + ' ›') + btn('kick-' + i, '×', 'kick')
                : '<strong>' + hero + '</strong>') +
              '</li>'
            )
          })
          .join('')
        const key = rows + ready + room.isHost
        if (s.lastView === key) return
        s.lastView = key
        show(
          '房间 ' + escapeText(room.code),
          '<p>' +
            maps[room.props.map].name +
            ' · 每队 ' +
            roomSize(room.props.army) +
            ' 兵 · ' +
            members.length +
            '/' +
            room.maxMembers +
            ' 人</p><ol>' +
            rows +
            '</ol>' +
            '<p>' +
            (validSides(sides) ? '同色是队友 · 共 ' + sides.length + ' 名角色' : '至少两队才能开战') +
            '</p><div>' +
            btn('hub', '离开房间') +
            (room.isHost && sides.length < roomLimit ? btn('add', '＋ 加入电脑', 'jade') : '') +
            (room.isHost && validSides(sides) && ready ? btn('begin', '开战', 'hot') : '') +
            '</div>',
        )
      }
    }
    function start() {
      if (!room.isHost || s.started || s.starting || current !== s) return
      const ids = room.members.map((m) => m.openId)
      const seats = rosterState()
      if (!validSides(seats.sides) || ids.some((uid) => !s.players.has(uid))) return
      s.starting = true
      const data = {
        type: 'start',
        ...seats,
        ids,
        seed: Math.floor(Math.random() * 2147483646) + 1,
        players: ids.map((uid) => s.players.get(uid)),
      }
      room
        .setOpen(false)
        .then(() => {
          if (s !== current) return
          room.send(data)
          begin(data)
        })
        .catch((e) => {
          if (s === current) stop(label(e))
        })
    }
    s.begin = start
    function begin(data) {
      if (s.started) return
      const { ids, players, seed } = data
      // Ranked games are always two humans. Preserve compatibility with earlier clients.
      const sides = ranked ? [0, 1] : data.sides
      const bots = ranked ? [] : data.bots
      if (
        !Array.isArray(ids) ||
        !Array.isArray(players) ||
        ids.length < 1 ||
        ids.length > room.maxMembers ||
        !validSeats(sides, bots, ids.length) ||
        ids.length !== room.members.length ||
        new Set(ids).size !== ids.length ||
        ids.some((uid) => !room.members.some((m) => m.openId === uid)) ||
        !Number.isInteger(seed) ||
        seed < 1 ||
        players.length !== ids.length ||
        players.some((p) => !Number.isInteger(p?.id) || !roster[p.id] || p.ranked !== ranked) ||
        players[ids.indexOf(me)]?.id !== id ||
        players[ids.indexOf(me)]?.elo !== stats.elo ||
        (ranked && !eligible(players))
      )
        return stop('对局资料不符，未计成绩')
      clearInterval(s.timer)
      s.started = true
      s.seed = seed
      s.ids = ids
      s.me = ids.indexOf(me)
      s.playersBySlot = players
      s.team = sides[s.me]
      s.link = lockstep(room, ids, seed, () => {
        if (s === current) stop('同步超时，本场取消')
      })
      hide()
      app.online(
        players.map((p) => p.id),
        s.me,
        seed,
        room.props.map,
        ranked ? 0 : room.props.army,
        sides,
        bots,
      )
      // Reserve the loss first. Quitting or closing the page cannot preserve a streak.
      if (ranked) {
        s.against = strength(players[1 - s.me].elo, players[1 - s.me].id)
        s.reserve = score(s.toy, stats, id, s.against, 0).catch(() => null)
      }
    }
    s.off.push(
      room.onMessage(({ from, data }) => {
        if (current !== s || from === me || !data || !room.members.some((m) => m.openId === from)) return
        if (!s.started) {
          if (
            data.type === 'pick' &&
            Number.isInteger(data.id) &&
            roster[data.id] &&
            data.ranked === ranked
          ) {
            if (!s.players.has(from)) {
              room.send(hello)
              s.broadcast = null
            }
            s.players.set(from, data)
            refresh()
          }
          if (
            !ranked &&
            data.type === 'seats' &&
            from === room.hostId &&
            Array.isArray(data.ids) &&
            data.ids.length === room.members.length &&
            data.ids.every((uid) => room.members.some((m) => m.openId === uid)) &&
            Array.isArray(data.sides) &&
            data.sides.every((n) => Number.isInteger(n) && n >= 0 && n < 4) &&
            Array.isArray(data.bots) &&
            data.bots.every((id) => Number.isInteger(id) && !!roster[id]) &&
            data.sides.length === data.ids.length + data.bots.length &&
            data.sides.length <= roomLimit
          ) {
            data.ids.forEach((uid, i) => teams.set(uid, data.sides[i]))
            bots = data.bots.map((id, i) => ({ id, side: data.sides[data.ids.length + i] }))
            refresh()
          }
          if (data.type === 'start' && from === room.hostId) begin(data)
        } else if (data.seed === s.seed) {
          if (data.type === 'result') {
            s.results.set(from, data.result)
            confirmResult(s)
          } else if (data.type === 'quit' && !s.done) opponentLeft(s)
          else s.link.receive(from, data)
        }
      }),
      room.onMemberChange(({ type, member }) => {
        if (s !== current || s.done) return
        if (type === 'leave') {
          s.players.delete(member.openId)
          if (s.started || s.starting) return opponentLeft(s)
        }
        if (!s.started) {
          room.send(hello)
          refresh()
        }
      }),
      room.onConnectionChange(({ state }) => {
        if (current === s && state === 'closed' && !s.done) stop('与房间断开连接')
      }),
      room.onError((e) => {
        if (current === s && !s.done) stop(label(e))
      }),
    )
    s.timer = setInterval(() => {
      if (s !== current || s.started) return
      if (ranked && Date.now() - s.since > 60000) return stop('暂时没有实力接近的对手，请稍后再试')
      room.send(hello)
      refresh()
    }, 1500)
    room.send(hello)
    refresh()
  }
  function complete(g) {
    const s = current
    if (!s || s.done || s.result) return
    s.winner = g.winner
    s.result = [g.tick, g.winner, ...g.fighters.map((f) => Math.round(f.hp * 100))].join(',')
    s.results.set(s.room.myId, s.result)
    s.room.send({ type: 'result', seed: s.seed, result: s.result })
    show('比赛结束', '<p>核对各方结算结果…</p>')
    s.timeout = setTimeout(() => {
      if (current === s && !s.done) stop('结算超时，未计胜场')
    }, 10000)
    confirmResult(s)
  }
  async function confirmResult(s) {
    if (!s.result || s.done || s.ids.some((uid) => !s.results.has(uid))) return
    if (s.ids.some((uid) => s.results.get(uid) !== s.result)) return stop('结果不一致，未计胜场')
    s.done = true
    clearTimeout(s.timeout)
    const win = s.winner === s.team,
      draw = s.winner < 0
    let msg = '好友房不计入连胜榜'
    if (s.ranked) {
      try {
        const reserve = await s.reserve
        if (!reserve) throw Error('save')
        const saved = win || draw ? await score(s.toy, s.stats, s.id, s.against, win ? 1 : 0.5) : reserve
        msg = '评分 ' + saved.elo + ' · 当前 ' + saved.streak + ' 连胜'
        lastRead = 0
      } catch {
        msg = '战绩同步失败，榜单可能未更新'
      }
    }
    if (s !== current) return
    await wait(350)
    if (s !== current) return
    release()
    show(
      draw ? '平局' : win ? '胜利！' : teamNames[s.winner] + '胜出',
      '<p>' + msg + '</p><div>' + hub + board + '</div>',
    )
  }
  panel.addEventListener('click', (e) => {
    const action = e.target.dataset.act
    if (!action) return
    if (action === 'home') {
      release()
      hide()
    }
    if (action === 'hub') stop('')
    if (action === 'board') ranking()
    if (action === 'next' || action === 'prev') {
      page += action === 'next' ? 1 : -1
      renderBoard()
    }
    if (action === 'map') {
      map = (map + 1) % maps.length
      open()
    }
    if (action === 'add' || /^(team|hero|kick)-/.test(action)) current?.editSeats(action)
    if (action === 'army') {
      army = (army + 1) % roomArmies.length
      open()
    }
    if (['find', 'create', 'join'].includes(action)) connect(action)
    if (action === 'begin') current?.begin()
    if (action === 'stay') hide()
    if (action === 'quit' && current) {
      current.room.send({ type: 'quit', seed: current.seed })
      stop('已退出对局')
    }
  })
  return {
    open,
    complete,
    get visible() {
      return !panel.hidden
    },
    next: (input) => current?.link?.next(input),
    exit() {
      app.cancel()
      show(
        '退出对局？',
        '<p>对战仍在进行，匹配中途退出会中断连胜</p><div>' +
          btn('stay', '继续', 'hot') +
          btn('quit', '退出') +
          '</div>',
      )
    },
  }
}
