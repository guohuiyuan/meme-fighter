import fs from 'node:fs'
import { build } from 'esbuild'
import { zipSync } from 'fflate'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
const test = process.argv.includes('--test')
const landscape = process.argv.includes('--landscape')
const root = test ? '.probe/test' : landscape ? 'dist/landscape' : 'dist'
const toy = root + '/bilibili',
  dy = root + '/douyin'
for (const dest of landscape ? [dy] : [toy, dy]) {
  fs.rmSync(dest, { recursive: true, force: true })
  fs.mkdirSync(dest, { recursive: true })
}
if (!landscape) {
  const entries = {}
  function file(name, data) {
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
    const ext = path.extname(name)
    const out = name.slice(0, -ext.length) + '.' + hash + ext
    entries[out] = data
    fs.writeFileSync(toy + '/' + out, data)
    return out
  }
  const assets = {}
  for (const dir of ['assets', 'sounds', 'battle'])
    for (const f of fs.readdirSync(dir)) {
      assets[f] = file(f, fs.readFileSync(dir + '/' + f))
    }
  assets['toy-sdk.js'] = file('toy-sdk.js', fs.readFileSync('platform/bilibili/toy-sdk.js'))
  const engine = file('phaser.min.js', fs.readFileSync('node_modules/phaser/dist/phaser.min.js'))
  file('Phaser-LICENSE.txt', fs.readFileSync('node_modules/phaser/LICENSE.md'))
  const bundle = await build({
    entryPoints: ['platform/bilibili/main.js'],
    write: false,
    format: 'iife',
    target: 'es2019',
    bundle: true,
    minify: true,
    define: { __ASSETS__: JSON.stringify(assets), __TEST__: String(test), __XHS__: 'false' },
  })
  const app = file('fighter.js', bundle.outputFiles[0].contents)
  const html = fs
    .readFileSync('platform/bilibili/index.html', 'utf8')
    .replace('ENGINE', engine)
    .replace('FONT', assets['font.ttf'])
    .replace('APP', app)
  entries['index.html'] = Buffer.from(html)
  fs.writeFileSync(toy + '/index.html', html)
  fs.writeFileSync(root + '/bilibili.zip', zipSync(entries, { level: 9 }))
}
fs.cpSync('platform/douyin', dy, { recursive: true })
fs.cpSync('src', dy + '/src', { recursive: true })
fs.cpSync('assets', dy + '/assets', { recursive: true })
fs.cpSync('sounds', dy + '/detail/assets', { recursive: true })
fs.cpSync('battle', dy + '/detail/assets', { recursive: true })
if (landscape) {
  const config = JSON.parse(fs.readFileSync(dy + '/openplay.json'))
  fs.writeFileSync(
    dy + '/openplay.json',
    JSON.stringify({ ...config, orientation: 'landscape', feedOrientation: 'portrait' }),
  )
  fs.writeFileSync(
    dy + '/index.html',
    fs.readFileSync(dy + '/index.html', 'utf8').replace('content="portrait"', 'content="landscape"'),
  )
}
if (!test && !process.argv.includes('--local')) {
  const exe =
    process.env.DY_CLI ||
    (process.platform === 'win32'
      ? path.join(
          process.env.LOCALAPPDATA,
          'Programs/douyin-interact-bridge-cli/douyin-interact-bridge-cli.exe',
        )
      : 'douyin-interact-bridge-cli')
  fs.mkdirSync('reports', { recursive: true })
  for (const cmd of ['check', 'pack']) {
    const args = [cmd, dy, '--json']
    if (cmd === 'pack') args.push('--out', path.resolve(root + '/douyin.zip'))
    let out
    try {
      out = execFileSync(exe, args, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
        maxBuffer: 16000000,
      })
    } catch (e) {
      if (!e.stdout) throw e
      out = e.stdout
    }
    fs.writeFileSync('reports/' + (landscape ? 'landscape-' : '') + cmd + '.json', out)
    const r = JSON.parse(out)
    console.log(cmd, r.ok, r.errors?.slice(0, 4), r.warnings?.length)
    if (!r.ok) {
      console.error(r.error)
      process.exit(1)
    }
  }
}
