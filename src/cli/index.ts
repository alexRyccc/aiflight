#!/usr/bin/env node
import { spawnSync } from 'child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { Command } from 'commander'
import type { FlightEvent, FlightSession } from '../shared/session.js'
import { getGitSnapshot, isGitRepository } from './git.js'
import { buildSummary, exportMarkdown } from './report.js'
import { serveReport } from './server.js'
import {
  currentPath,
  hasCurrentSession,
  latestSession,
  listSessions,
  loadCurrentSession,
  loadSession,
  reportDataPath,
  saveCurrentSession,
  saveReportData,
  sessionPath,
} from './storage.js'

const now = () => new Date().toISOString()
const makeId = () => `${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 17)}-${Math.random().toString(36).slice(2, 6)}`
const eventId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
const maxOutputBytes = 120_000

const printTable = (rows: string[][]) => {
  const widths = rows[0].map((_, index) => Math.max(...rows.map((row) => row[index].length)))
  for (const row of rows) {
    console.log(row.map((cell, index) => cell.padEnd(widths[index])).join('  '))
  }
}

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

const resolveSession = (cwd: string, id?: string) => {
  if (id) {
    if (!existsSync(sessionPath(cwd, id))) throw new Error(`Session ${id} was not found.`)
    return loadSession(cwd, id)
  }
  const session = latestSession(cwd)
  if (!session) throw new Error('No sessions found. Run `aiflight start "<task>"` first.')
  return session
}

const openUrl = (url: string) => {
  const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open'
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url]
  spawnSync(command, args, { stdio: 'ignore', shell: false })
}

const limitOutput = (value = '') => {
  if (value.length <= maxOutputBytes) return { text: value, truncated: false }
  return {
    text: `${value.slice(0, maxOutputBytes)}\n\n[aiflight truncated command output at ${maxOutputBytes} characters]`,
    truncated: true,
  }
}

const program = new Command()

program.name('aiflight').description('Record AI-assisted development sessions.').version('0.2.0')

program
  .command('start')
  .argument('<task>', 'Task name or goal')
  .option('--force', 'Replace an unfinished current session pointer')
  .action((task: string, options: { force?: boolean }) => {
    const cwd = process.cwd()
    if (hasCurrentSession(cwd) && !options.force) {
      throw new Error('An active session already exists. Run `aiflight finish` before starting another, or pass --force.')
    }
    if (options.force) rmSync(currentPath(cwd), { force: true })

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
    const stdout = limitOutput(result.stdout ?? '')
    const stderr = limitOutput(result.stderr ?? '')
    appendEvent(cwd, {
      id: eventId(),
      kind: 'command',
      timestamp: now(),
      title: result.status === 0 ? 'Command passed' : 'Command failed',
      command,
      exitCode: result.status ?? 1,
      durationMs: Date.now() - start,
      stdout: stdout.text,
      stderr: stderr.text,
      outputTruncated: stdout.truncated || stderr.truncated,
    })
    process.stdout.write(result.stdout ?? '')
    process.stderr.write(result.stderr ?? '')
    console.log(`Recorded command exit code ${result.status ?? 1}.`)
  })

program.command('snapshot').description('Record current Git status and diff stats').action(() => {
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

program.command('status').description('Show the active session').action(() => {
  const cwd = process.cwd()
  ensureCurrent(cwd)
  const session = loadCurrentSession(cwd)
  const last = session.events.at(-1)
  const commands = session.events.filter((event) => event.kind === 'command')
  console.log(`Task: ${session.task}`)
  console.log(`Session: ${session.id}`)
  console.log(`Events: ${session.events.length}`)
  console.log(`Commands: ${commands.length}`)
  console.log(`Last event: ${last?.title ?? 'none'}`)
})

program.command('finish').description('Finalize the active session and prepare report data').action(() => {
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

program.command('list').description('List recorded sessions').action(() => {
  const cwd = process.cwd()
  const sessions = listSessions(cwd)
  if (sessions.length === 0) {
    console.log('No aiflight sessions found.')
    return
  }

  printTable([
    ['ID', 'STATUS', 'CMDS', 'FAIL', 'FILES', 'RISKS', 'TASK'],
    ...sessions.map((session) => [
      session.id,
      session.finishedAt ? 'done' : 'open',
      String(session.commandCount),
      String(session.failedCommandCount),
      String(session.changedFileCount),
      String(session.riskCount),
      session.task,
    ]),
  ])
})

program
  .command('show')
  .argument('[id]', 'Session id, defaults to latest')
  .description('Print a concise session report')
  .action((id?: string) => {
    const session = resolveSession(process.cwd(), id)
    const summary = session.summary ?? buildSummary(session)
    console.log(`Task: ${session.task}`)
    console.log(`Session: ${session.id}`)
    console.log(`Commands: ${summary.commandCount} (${summary.failedCommandCount} failed)`)
    console.log(`Changed files: ${summary.changedFileCount}`)
    console.log(`Risks: ${summary.riskCount}`)
    if (summary.risks.length) {
      console.log('\nRisks:')
      for (const risk of summary.risks) console.log(`- ${risk}`)
    }
  })

program
  .command('export')
  .argument('[id]', 'Session id, defaults to latest')
  .option('-f, --format <format>', 'markdown or json', 'markdown')
  .option('-o, --out <path>', 'Output file path')
  .description('Export a session report')
  .action((id: string | undefined, options: { format: string; out?: string }) => {
    const cwd = process.cwd()
    const session = resolveSession(cwd, id)
    const format = options.format.toLowerCase()
    if (!['markdown', 'json'].includes(format)) throw new Error('Format must be markdown or json.')

    const output = format === 'json' ? `${JSON.stringify(session, null, 2)}\n` : `${exportMarkdown(session)}\n`
    const out = options.out ?? join(cwd, '.aiflight', `${session.id}.${format === 'json' ? 'json' : 'md'}`)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, output, 'utf8')
    console.log(`Exported ${format} report to ${out}`)
  })

program
  .command('open')
  .argument('[id]', 'Session id, defaults to latest')
  .option('--host <host>', 'Host to bind', '127.0.0.1')
  .option('--port <port>', 'Port to bind, defaults to a random free port')
  .option('--no-browser', 'Do not open the browser automatically')
  .description('Serve the report UI for a session')
  .action((id: string | undefined, options: { host: string; port?: string; browser?: boolean }) => {
    const session = resolveSession(process.cwd(), id)
    serveReport(session, {
      host: options.host,
      port: options.port ? Number(options.port) : undefined,
      onReady: (url) => {
        console.log(`Aiflight report is running at ${url}`)
        if (options.browser !== false) openUrl(url)
      },
    })
  })

program.command('doctor').description('Check local project readiness for recording').action(() => {
  const cwd = process.cwd()
  const rows = [
    ['Check', 'Result'],
    ['Git repository', isGitRepository(cwd) ? 'ok' : 'missing'],
    ['Active session', hasCurrentSession(cwd) ? 'yes' : 'no'],
    ['Stored sessions', String(listSessions(cwd).length)],
    ['Latest report data', existsSync(reportDataPath(cwd)) ? 'found' : 'missing'],
  ]
  printTable(rows)
})

program.parseAsync().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
