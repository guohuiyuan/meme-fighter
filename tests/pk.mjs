// Browser test of the bundled SDK. A local parent emulates Toy; all outbound traffic is intercepted.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { unzipSync } from 'fflate'
const files = unzipSync(fs.readFileSync('.probe/test/bilibili.zip'))
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
function host() {
  const ns = 'toy-sdk-rpc',
    members = [],
    store = {},
    board = []
  window.log = []
  let options,
    seq = 0
  const windows = Array.from(document.querySelectorAll('iframe'), (f) => f.contentWindow)
  const emit = (i, update) =>
    windows[i].postMessage(
      { ns, type: 'event', payload: { event: 'room', handle: 1, seq: ++seq, update } },
      '*',
    )
  window.onmessage = ({ source, data }) => {
    if (data.ns !== ns) return
    const send = (info) => source.postMessage({ ns, ...info }, '*')
    if (data.type === 'ready') return send({ type: 'hello', meta: { room: true, toyId: 123 } })
    const req = data.payload,
      i = windows.indexOf(source),
      uid = 'user' + i
    const { kind, op, args } = req
    const reply = (value) => send({ type: 'response', id: data.id, payload: { ok: true, data: value } })
    if (op !== 'relay') window.log.push([i, kind, op, req.score])
    if (kind === 'storage') {
      if (op === 'set') store[uid] = req.items
      return reply({ items: store[uid] || [] })
    }
    if (kind === 'rank') {
      if (op === 'submit') {
        board.push({ rank: 1, nickname: '玩家' + i, score: req.score, avatar: '', scoreNote: req.scoreNote })
        return reply({ score: req.score })
      }
      return reply(op === 'list' ? board : { ranked: false })
    }
    if (kind !== 'room') return reply({})
    if (op === 'list')
      return reply({
        rooms: members.length
          ? [
              {
                roomId: 'roomA',
                props: options.props,
                members: members.length,
                maxMembers: options.maxMembers,
              },
            ]
          : [],
      })
    if (op === 'join' || op === 'create') {
      if (!members.length) options = args.createIfNone || args
      const member = { openId: uid, isHost: !members.length, nickname: '玩家' + i, status: 'online' }
      members.forEach((m) => emit(+m.openId.slice(4), { type: 'member', data: { type: 'join', member } }))
      members.push(member)
      return reply({
        myId: uid,
        handle: 1,
        maxMembers: options.maxMembers,
        snapshot: {
          roomId: 'roomA',
          hostId: members[0].openId,
          members,
          code: '123456',
          props: options.props,
          state: {},
          open: true,
        },
      })
    }
    if (op === 'relay')
      for (const member of members)
        if (member.openId !== uid)
          emit(+member.openId.slice(4), { type: 'relay', data: { data: args.data, from: uid } })
    if (op === 'leave')
      members.splice(
        members.findIndex((m) => m.openId === uid),
        1,
      )
    reply({})
  }
}
try {
  for (const count of [2, 3, 4]) {
    const page = await browser.newPage({ viewport: { width: count * 390, height: 740 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(10000)
    const origin = 'https://www.bilibili.com'
    await page.route('**/*', (route) => {
      const u = new URL(route.request().url())
      if (u.origin === origin && u.pathname === '/mock')
        return route.fulfill({
          contentType: 'text/html',
          body:
            '<body style="margin:0">' +
            Array.from(
              { length: count },
              (_, i) =>
                '<iframe style="width:390px;height:720px;border:0" src="https://toy.bilibili.com/p' +
                i +
                '/"></iframe>',
            ).join(''),
        })
      const name = u.pathname.split('/').pop() || 'index.html'
      if (!Object.hasOwn(files, name)) return route.abort()
      const types = {
        html: 'text/html;charset=utf-8',
        js: 'application/javascript',
        png: 'image/png',
        ttf: 'font/ttf',
        mp3: 'audio/mpeg',
      }
      return route.fulfill({ body: Buffer.from(files[name]), contentType: types[name.split('.').pop()] })
    })
    await page.goto(origin + '/mock')
    await page.evaluate(host)
    const frames = page
      .frames()
      .filter((f) => f.parentFrame())
      .sort((a, b) => a.url().localeCompare(b.url()))
    const every = (fn) => Promise.all(frames.map((f, i) => f.evaluate(fn, i)))
    const click = (f, action) => f.locator('[data-act="' + action + '"]').evaluate((el) => el.click())
    try {
      await Promise.all(
        frames.map((f) => f.waitForFunction(() => window.testArena?.app.zones.some((z) => z.key === 'pk'))),
      )
      await every((i) => {
        const { app, h } = testArena
        h.store.first = [0, 4, 6, 1][i]
        h.store.mute = true
        h.store.musicOff = true
        window.step = app.update
        app.update = () => {}
        const z = app.zones.find((z) => z.key === 'pk')
        app.pointer('pointerdown', z, 1)
        app.pointer('pointerup', z, 1)
      })
      for (let n = 0; n < (count === 4 ? 5 : 1); n++) await click(frames[0], 'army')
      if (count === 2) await page.screenshot({ path: 'reports/pk.png' })
      await click(frames[0], count === 2 ? 'find' : 'create')
      await frames[0].waitForFunction(() => document.querySelector('#pk h2')?.innerText.match(/寻找|123456/))
      for (const f of frames.slice(1)) {
        if (count !== 2) await f.locator('input').fill('123456')
        await click(f, count === 2 ? 'find' : 'join')
      }
      if (count !== 2) {
        await frames[0].waitForFunction(
          (n) =>
            document.querySelectorAll('#pk li strong').length === n &&
            !document.querySelector('#pk').innerText.includes('连接中'),
          count,
        )
        if (count === 3) {
          for (const act of [
            'team-2',
            'team-2',
            'team-2',
            'add',
            'add',
            'hero-4',
            'kick-4',
            'add',
            'add',
            'add',
            'add',
          ])
            await click(frames[0], act)
          await frames[1].waitForFunction(() => document.querySelectorAll('#pk li').length === 8)
          await page.screenshot({ path: 'reports/pk-roster.png' })
        }
        await frames[0].evaluate(() => document.querySelector('[data-act=begin]').click())
      }
      await Promise.all(
        frames.map((f) => f.waitForFunction(() => testArena.h.store.battle?.online && testArena.h.sync())),
      )
      assert.deepEqual(
        await every(() => testArena.h.store.battle.fighters.length),
        Array(count).fill(count === 2 ? 2 : count === 3 ? 14 : 44),
      )
      assert.deepEqual(
        await every(() => testArena.h.store.battle.me),
        frames.map((_, i) => i),
      )
      assert.deepEqual(await every(() => testArena.h.store.battle.time), Array(count).fill(null))
      if (count === 3) {
        assert.deepEqual(
          await every(() => testArena.h.store.battle.fighters.slice(0, 8).map((f) => f.team)),
          Array(3).fill([0, 1, 1, 1, 1, 1, 1, 1]),
        )
        assert.deepEqual(await every(() => testArena.h.store.battle.humans), [3, 3, 3])
      }
      await every((i) => {
        if (i === 0) testArena.app.key('KeyD', true)
      })
      if (count === 4)
        await frames[3].evaluate(() => {
          testArena.app.key('KeyU', true)
          testArena.app.key('KeyU', false)
        })
      for (let j = 0; j < 95; j++) {
        if (j === 24)
          await frames[0].evaluate(() => {
            testArena.app.key('KeyO', true)
            testArena.app.key('KeyO', false)
          })
        if (j === 38) await frames[0].evaluate(() => testArena.app.key('KeyJ', true))
        const ticks = await every(() => {
          for (let i = 0; i < 4; i++) window.step(1 / 60)
          return testArena.h.store.battle.tick
        })
        if (j > 60 && Math.min(...ticks) > 224) break
      }
      if (count === 4)
        assert.deepEqual(await every(() => testArena.h.store.battle.fighters[44]?.copyOf), [3, 3, 3, 3])
      await page.screenshot({ path: 'reports/pk' + count + '.png' })
      await every(() => {
        const b = testArena.h.store.battle
        b.time = (298 - b.tick) / 60 + 0.00001
      })
      for (let j = 0; j < 40; j++) {
        await every(() => {
          for (let i = 0; i < 4; i++) window.step(1 / 60)
        })
        if ((await every(() => !!testArena.h.store.battle?.end)).every(Boolean)) break
      }
      await Promise.all(
        frames.map((f) =>
          f.waitForFunction(() => document.querySelector('[data-act="board"]') && !testArena.h.store.battle),
        ),
      )
      if (count === 3) {
        const messages = await every(() => document.querySelector('#pk h2').innerText)
        assert.equal(messages[1], messages[2])
        assert.ok(
          messages.every((t) => /胜|平局/.test(t)),
          messages.join(','),
        )
      }
      const log = await page.evaluate(() => window.log)
      const scores = log.filter(([, kind, op]) => kind === 'rank' && op === 'submit')
      assert.equal(scores.length, count === 2 ? 1 : 0)
      if (count === 2) {
        await click(frames[1], 'board')
        await frames[1].waitForFunction(() =>
          document.querySelector('li strong')?.innerText.includes('1 连胜'),
        )
        await page.screenshot({ path: 'reports/pk-board.png' })
        await Promise.all(frames.map((f) => click(f, 'hub')))
        await click(frames[0], 'find')
        await frames[0].waitForFunction(() => document.querySelector('#pk').innerText.includes('当前 1 连胜'))
        await click(frames[1], 'find')
        await Promise.all(frames.map((f) => f.waitForFunction(() => testArena.h.store.battle?.online)))
        await frames[1].evaluate(() => testArena.h.pk.exit())
        await click(frames[1], 'quit')
        await frames[0].waitForFunction(() => document.querySelector('#pk').innerText.includes('保留连胜'))
        assert.equal(
          await frames[0].evaluate(
            async () => JSON.parse((await toy.getCloudStorage(['pk_v1'])).pk_v1).streak,
          ),
          1,
        )
      }
      assert.deepEqual(errors, [])
      console.log(count, 'clients on bundled Toy SDK, scores', scores)
    } catch (e) {
      console.log(
        errors,
        await page.evaluate(() => window.log.slice(-12)),
        await every(() => [document.querySelector('#pk')?.innerText, testArena?.h.store.battle?.tick]),
      )
      throw e
    } finally {
      await page.close()
    }
  }
} finally {
  await browser.close()
}
