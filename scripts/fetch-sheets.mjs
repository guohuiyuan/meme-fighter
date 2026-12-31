import { execFileSync, execFile } from 'node:child_process'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
const sha = 'bb4b344e8f31cf577d90bde6b9612259561fd638'
const dir = '.cache/chans'
fs.mkdirSync(dir, { recursive: true })
function get(url, path) {
  execFileSync(
    'curl.exe',
    [
      '-fsSL',
      '--retry',
      '2',
      '--max-time',
      '90',
      '-H',
      'Accept: application/vnd.github+json',
      url,
      '-o',
      path,
    ],
    { stdio: 'inherit' },
  )
}
const index = dir + '/index.json'
if (!fs.existsSync(index))
  get('https://api.github.com/repos/lmy414/ai-chan-sheets/git/trees/' + sha + '?recursive=1', index)
const { tree } = JSON.parse(fs.readFileSync(index))
const fetched = []
const jobs = []
for (const kind of ['01', '04', '02']) {
  for (let i = 1; i <= 20; i++) {
    const code = String(i).padStart(2, '0')
    if (kind === '04' && !['09', '11', '05', '01', '06', '18'].includes(code)) continue
    const item = tree.find(
      (t) =>
        t.path.startsWith('设定图/' + code + '_') &&
        t.path.includes('/原图切片/横版完整设定图_' + kind + '_'),
    )
    if (!item) throw Error(code + ' ' + kind)
    fetched.push({ path: item.path, sha: item.sha })
    jobs.push(async () => {
      const path = dir + '/' + code + '-' + kind + '.png'
      if (!fs.existsSync(path))
        await new Promise((resolve, reject) =>
          execFile(
            'curl.exe',
            [
              '-fsSL',
              '--retry',
              '3',
              '--max-time',
              '150',
              'https://raw.githubusercontent.com/lmy414/ai-chan-sheets/' + sha + '/' + encodeURI(item.path),
              '-o',
              path,
            ],
            { windowsHide: true },
            (error) => (error ? reject(error) : resolve()),
          ),
        )
      const data = fs.readFileSync(path)
      if (
        createHash('sha1')
          .update('blob ' + data.length + '\0')
          .update(data)
          .digest('hex') !== item.sha
      )
        throw Error(path)
      console.log(item.path)
    })
  }
}
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (jobs.length) await jobs.shift()()
  }),
)
fs.writeFileSync(
  'art.json',
  JSON.stringify(
    {
      source: 'https://github.com/lmy414/ai-chan-sheets',
      revision: sha,
      license: 'assets/credits.txt',
      files: fetched,
    },
    null,
    2,
  ),
)
