#!/usr/bin/env node
import { spawnSync } from 'child_process'
import { existsSync, readFileSync, rmSync } from 'fs'
import { createServer } from 'http'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { Command } from 'commander'
import type { FlightEvent, FlightSession } from '../shared/session.js'
import { getGitSnapshot } from './git.js'
import { buildSummary } from './summary.js'
import {
  currentPath,
  hasCurrentSession,
  loadCurrentSession,
  reportDataPath,
  saveCurrentSession,
  saveReportData,
} from './storage.js'

const now = () => new Date().toISOString()
const makeId = () => new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)
const eventId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const appendEvent = (cwd: string, event: FlightEvent) => {
  const session = loadCurrentSession(cwd)
  session.events.push(event)
  saveCurrentSession(cwd, session)
  return session
}

const ensureCurrent = (cwd: string) => {
  if (!hasCurrentSession(cwd)) {
    throw new Error('No active aiflight session. Run `aiflight start "<task>"` first.')
  }
}

const openUrl = (url: string) => {
  const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open'
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url]
  spawnSync(command, args, { stdio: 'ignore', shell: false })
}

const serveReport = (cwd: string) => {
  const reportFile = reportDataPath(cwd)
  if (!existsSync(reportFile)) {
    throw new Error('No report data found. Run `aiflight finish` first.')
  }

  const distDir = join(fileURLToPath(new URL('../../dist', import.meta.url)))
  const indexFile = join(distDir, 'index.html')
  if (!existsSync(indexFile)) {
    throw new Error('Report UI is not built. Run `npm run build` in the aiflight project.')
  }

  const server = createServer((req, res) => {
    const url = req.url ?? '/'
    if (url === '/session-data.json') {
      res.setHeader('content-type', 'application/json')
      res.end(readFileSync(reportFile))
      return
    }

    const safePath = url === '/' ? '/index.html' : url.split('?')[0]
    const file = join(distDir, safePath)
    if (!file.startsWith(distDir) || !existsSync(file)) {
      res.statusCode = 404
      res.end('Not found')
      return
    }

    const ext = file.split('.').pop()
    const type = ext === 'js' ? 'text/javascript' : ext === 'css' ? 'text/css' : 'text/html'
    res.setHeader('content-type', type)
    res.end(readFileSync(file))
  })

  server.listen(0, () => {
    const address = server.address()
    const port = typeof address === 'object' && address ? address.port : 0
    const url = `http://127.0.0.1:${port}`
    console.log(`Aiflight report is running at ${url}`)
    openUrl(url)
  })
}

const program = new Command()

program.name('aiflight').description('Record AI-assisted development sessions.').version('0.1.0')

program
  .command('start')
  .argument('<task>', 'Task name or goal')
  .action((task: string) => {
    const cwd = process.cwd()
    if (hasCurrentSession(cwd)) {
      throw new Error('An active session already exists. Run `aiflight finish` before starting another.')
    }

    const session: FlightSession = {
      id: makeId(),
      task,
      createdAt: now(),
      updatedAt: now(),
      cwd,
      initialGit: getGitSnapshot(cwd),
      events: [
        {
          id: eventId(),
          kind: 'system',
          timestamp: now(),
          title: 'Session started',
          body: task,
        },
      ],
    }

    saveCurrentSession(cwd, session)
    console.log(`Started aiflight session ${session.id}`)
  })

program
  .command('note')
  .argument('<text>', 'Note text')
  .action((text: string) => {
    const cwd = process.cwd()
    ensureCurrent(cwd)
    appendEvent(cwd, {
      id: eventId(),
      kind: 'note',
      timestamp: now(),
      title: 'Note',
      body: text,
    })
    console.log('Note recorded.')
  })

program
  .command('run')
  .argument('<command...>', 'Command to execute and record')
  .action((parts: string[]) => {
    const cwd = process.cwd()
    ensureCurrent(cwd)
    const command = parts.join(' ')
    const start = Date.now()
    const result = spawnSync(command, {
      cwd,
      shell: true,
      encoding: 'utf8',
    })
    appendEvent(cwd, {
      id: eventId(),
      kind: 'command',
      timestamp: now(),
      title: result.status === 0 ? 'Command passed' : 'Command failed',
      command,
      exitCode: result.status ?? 1,
      durationMs: Date.now() - start,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
    })
    process.stdout.write(result.stdout ?? '')
    process.stderr.write(result.stderr ?? '')
    console.log(`Recorded command exit code ${result.status ?? 1}.`)
  })

program.command('snapshot').action(() => {
  const cwd = process.cwd()
  ensureCurrent(cwd)
  const git = getGitSnapshot(cwd)
  appendEvent(cwd, {
    id: eventId(),
    kind: 'snapshot',
    timestamp: now(),
    title: 'Git snapshot',
    git,
  })
  console.log(`Snapshot recorded with ${git.changedFiles.length} changed file(s).`)
})

program.command('status').action(() => {
  const cwd = process.cwd()
  ensureCurrent(cwd)
  const session = loadCurrentSession(cwd)
  const last = session.events.at(-1)
  console.log(`Task: ${session.task}`)
  console.log(`Session: ${session.id}`)
  console.log(`Events: ${session.events.length}`)
  console.log(`Last event: ${last?.title ?? 'none'}`)
})

program.command('finish').action(() => {
  const cwd = process.cwd()
  ensureCurrent(cwd)
  const session = loadCurrentSession(cwd)
  session.finishedAt = now()
  session.finalGit = getGitSnapshot(cwd, true)
  session.summary = buildSummary(session)
  saveCurrentSession(cwd, session)
  saveReportData(cwd, session)
  rmSync(currentPath(cwd), { force: true })
  console.log(`Finished session ${session.id}. Report data written to .aiflight/report-session.json`)
})

program.command('open').action(() => {
  serveReport(process.cwd())
})

program.parseAsync().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
