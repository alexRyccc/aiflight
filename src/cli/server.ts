import { existsSync, readFileSync } from 'fs'
import { createServer } from 'http'
import { relative, resolve } from 'path'
import { fileURLToPath } from 'url'
import type { FlightSession } from '../shared/session.js'

const contentType = (file: string) => {
  const ext = file.split('.').pop()
  if (ext === 'js') return 'text/javascript'
  if (ext === 'css') return 'text/css'
  if (ext === 'svg') return 'image/svg+xml'
  if (ext === 'json') return 'application/json'
  return 'text/html'
}

export const serveReport = (
  session: FlightSession,
  options: { host?: string; port?: number; onReady?: (url: string) => void } = {},
) => {
  const distDir = resolve(fileURLToPath(new URL('../../dist', import.meta.url)))
  const indexFile = resolve(distDir, 'index.html')
  if (!existsSync(indexFile)) {
    throw new Error('Report UI is not built. Run `npm run build` in the aiflight project.')
  }

  const server = createServer((req, res) => {
    const url = req.url ?? '/'
    if (url === '/session-data.json') {
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(session))
      return
    }

    const requestPath = decodeURIComponent(url === '/' ? '/index.html' : url.split('?')[0])
    const file = resolve(distDir, requestPath.replace(/^\/+/, ''))
    const outsideDist = relative(distDir, file).startsWith('..')
    if (outsideDist || !existsSync(file)) {
      res.statusCode = 404
      res.end('Not found')
      return
    }

    res.setHeader('content-type', contentType(file))
    res.end(readFileSync(file))
  })

  server.listen(options.port ?? 0, options.host ?? '127.0.0.1', () => {
    const address = server.address()
    const port = typeof address === 'object' && address ? address.port : options.port
    options.onReady?.(`http://${options.host ?? '127.0.0.1'}:${port}`)
  })

  return server
}
