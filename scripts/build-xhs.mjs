import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import { zipSync } from 'fflate'

// MiniTool's offline package accepts WOFF2 and JSON, but not TTF, MP3 or TXT.
const out = 'dist/xiaohongshu'
const files = {}
const assets = {}
for (const dir of ['assets', 'battle']) {
  for (const name of fs.readdirSync(dir).filter((name) => name.endsWith('.png'))) {
    assets[name] = name
    files[name] = fs.readFileSync(dir + '/' + name)
  }
}
files['licenses.json'] = Buffer.from(
  JSON.stringify({
    credits: fs.readFileSync('assets/credits.txt', 'utf8'),
    font: fs.readFileSync('assets/OFL-NotoSansSC.txt', 'utf8'),
    phaser: fs.readFileSync('node_modules/phaser/LICENSE.md', 'utf8'),
  }),
)
files['arena.woff2'] = execFileSync(process.env.PYTHON || 'python', [
  '-c',
  "import io,sys;from fontTools.ttLib import TTFont;f=TTFont('assets/font.ttf');f.flavor='woff2';b=io.BytesIO();f.save(b);sys.stdout.buffer.write(b.getvalue())",
])
files['phaser.min.js'] = fs.readFileSync('node_modules/phaser/dist/phaser.min.js')
const bundle = await build({
  entryPoints: ['platform/bilibili/main.js'],
  write: false,
  format: 'iife',
  target: 'es2019',
  bundle: true,
  minify: true,
  define: { __ASSETS__: JSON.stringify(assets), __TEST__: 'false', __XHS__: 'true' },
})
files['fighter.js'] = bundle.outputFiles[0].contents
files['index.html'] = Buffer.from(
  fs
    .readFileSync('platform/bilibili/index.html', 'utf8')
    .replace('href="data:,"', 'href="./0.png"')
    .replace("FONT') format('truetype')", "arena.woff2') format('woff2')")
    .replace(/#pk[^\n]*\n/g, '')
    .replace('ENGINE', 'phaser.min.js')
    .replace('APP', 'fighter.js'),
)
const zip = zipSync(files, { level: 9 })
const total = Object.values(files).reduce((sum, bytes) => sum + bytes.length, 0)
if (total > 30 * 1024 ** 2 || zip.length > 10 * 1024 ** 2 || Object.keys(files).length > 2000)
  throw Error('MiniTool package too large')
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
for (const [name, data] of Object.entries(files)) fs.writeFileSync(out + '/' + name, data)
fs.writeFileSync(out + '.zip', zip)
console.log(
  out + '.zip',
  Object.keys(files).length,
  'files',
  zip.length,
  'bytes compressed',
  total,
  'unpacked',
)
