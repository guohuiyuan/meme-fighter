import fs from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
export function serve(dir = 'dist/bilibili', port = 4173) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.ttf': 'font/ttf',
    '.mp3': 'audio/mpeg',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
  }
  const server = createServer((req, res) => {
    const name = req.url.split('?')[0].split('/').pop() || 'index.html'
    const file = path.join(dir, name)
    if (!/^[\w.-]+$/.test(name) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404)
      res.end()
      return
    }
    res.setHeader('Content-Type', mime[path.extname(file)] || 'text/plain')
    res.end(fs.readFileSync(file))
  })
  return server.listen(port, '127.0.0.1')
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  serve()
  console.log('http://127.0.0.1:4173/toy/meme-fighter/')
}
