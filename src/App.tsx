import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  Clock3,
  FileCode2,
  GitBranch,
  ListChecks,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import './App.css'
import type { FlightEvent, FlightSession } from './shared/session'

const sampleSession: FlightSession = {
  id: 'demo',
  task: 'Fix payment callback idempotency',
  createdAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
  updatedAt: new Date().toISOString(),
  finishedAt: new Date().toISOString(),
  cwd: '/workspace/demo',
  initialGit: { status: '', changedFiles: [], diffStat: '' },
  finalGit: {
    status: ' M src/payment/callback.ts\n M tests/payment-callback.test.ts',
    changedFiles: ['src/payment/callback.ts', 'tests/payment-callback.test.ts'],
    diffStat: '2 files changed, 86 insertions(+), 19 deletions(-)',
    diff: '',
  },
  events: [
    { id: '1', kind: 'system', timestamp: new Date(Date.now() - 1000 * 60 * 42).toISOString(), title: 'Session started', body: 'Fix payment callback idempotency' },
    { id: '2', kind: 'note', timestamp: new Date(Date.now() - 1000 * 60 * 36).toISOString(), title: 'Note', body: 'Repeated callbacks may overwrite a completed payment.' },
    { id: '3', kind: 'command', timestamp: new Date(Date.now() - 1000 * 60 * 20).toISOString(), title: 'Command passed', command: 'npm test', exitCode: 0, durationMs: 8421, stdout: 'payment callback tests passed' },
    { id: '4', kind: 'snapshot', timestamp: new Date(Date.now() - 1000 * 60 * 10).toISOString(), title: 'Git snapshot', git: { status: ' M src/payment/callback.ts', changedFiles: ['src/payment/callback.ts'], diffStat: '1 file changed, 38 insertions(+), 8 deletions(-)' } },
  ],
  summary: {
    commandCount: 1,
    failedCommandCount: 0,
    noteCount: 1,
    changedFileCount: 2,
    snapshotCount: 1,
    durationMs: 1000 * 60 * 42,
    verificationCommands: ['npm test'],
    riskCount: 0,
    risks: [],
    nextSteps: [],
    prDescription: '## AI Dev Flight Recorder\n\nTask: Fix payment callback idempotency\n\n### Evidence\n- Commands recorded: 1\n- Verification commands: 1\n- Failed commands: 0\n- Changed files observed: 2\n- Notes captured: 1\n\n### Risks\n- No unresolved risks detected by local rules.',
  },
}

const formatTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(value))

const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value))

const formatDuration = (ms: number) => {
  const minutes = Math.max(1, Math.round(ms / 60000))
  if (minutes < 60) return `${minutes}m`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

const eventIcon = (event: FlightEvent) => {
  if (event.kind === 'command') return <Terminal size={16} />
  if (event.kind === 'snapshot') return <GitBranch size={16} />
  if (event.kind === 'note') return <Clipboard size={16} />
  return <Activity size={16} />
}

const commandPreview = (event: FlightEvent) => {
  const output = [event.stdout, event.stderr].filter(Boolean).join('\n').trim()
  const suffix = event.outputTruncated ? '\n\nOutput was truncated by aiflight.' : ''
  return `${output || 'No command output captured.'}${suffix}`
}

function App() {
  const [session, setSession] = useState<FlightSession>(sampleSession)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetch('/session-data.json')
      .then((response) => (response.ok ? response.json() : sampleSession))
      .then(setSession)
      .catch(() => setSession(sampleSession))
  }, [])

  const summary = session.summary
  const commands = useMemo(() => session.events.filter((event) => event.kind === 'command'), [session.events])
  const failedCommands = commands.filter((event) => event.exitCode !== 0)
  const files = session.finalGit?.changedFiles ?? []
  const risks = summary?.risks ?? []
  const nextSteps = summary?.nextSteps ?? []
  const health = risks.length === 0 && failedCommands.length === 0 ? 'Ready' : failedCommands.length ? 'Blocked' : 'Review'

  const copyPr = async () => {
    await navigator.clipboard.writeText(summary?.prDescription ?? '')
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  return (
    <main className="shell">
      <aside className="timeline" aria-label="Session timeline">
        <div className="brand">
          <span className="mark">AF</span>
          <div>
            <strong>aiflight</strong>
            <span>development evidence</span>
          </div>
        </div>
        <div className="session-meta">
          <span>Session</span>
          <strong>{session.id}</strong>
          <span>{formatDate(session.createdAt)}</span>
        </div>
        <ol>
          {session.events.map((event) => (
            <li key={event.id}>
              <span className={`event-icon ${event.kind}`}>{eventIcon(event)}</span>
              <div>
                <time>{formatTime(event.timestamp)}</time>
                <strong>{event.title}</strong>
                <p>{event.command ?? event.body ?? `${event.git?.changedFiles.length ?? 0} files observed`}</p>
              </div>
            </li>
          ))}
        </ol>
      </aside>

      <section className="report">
        <header className="topbar">
          <div>
            <p className="eyebrow">AI Dev Flight Recorder</p>
            <h1>{session.task}</h1>
          </div>
          <div className={`status-pill ${health.toLowerCase()}`}>
            <ShieldCheck size={18} />
            {health}
          </div>
        </header>

        <section className="metrics" aria-label="Session metrics">
          <div>
            <Clock3 size={18} />
            <span>Duration</span>
            <strong>{formatDuration(summary?.durationMs ?? 0)}</strong>
          </div>
          <div>
            <Terminal size={18} />
            <span>Commands</span>
            <strong>{commands.length}</strong>
          </div>
          <div>
            <FileCode2 size={18} />
            <span>Changed files</span>
            <strong>{files.length}</strong>
          </div>
          <div>
            <AlertTriangle size={18} />
            <span>Risks</span>
            <strong>{risks.length}</strong>
          </div>
        </section>

        <section className="workspace-grid">
          <div className="panel command-panel">
            <div className="panel-title">
              <Terminal size={18} />
              <h2>Command Evidence</h2>
            </div>
            {commands.length === 0 ? (
              <p className="muted">No commands recorded yet.</p>
            ) : (
              commands.map((command) => (
                <details className="command-row" key={command.id}>
                  <summary>
                    <span>
                      <strong>{command.command}</strong>
                      <small>{command.durationMs ?? 0}ms</small>
                    </span>
                    <code className={command.exitCode === 0 ? 'ok' : 'fail'}>exit {command.exitCode}</code>
                  </summary>
                  <pre>{commandPreview(command)}</pre>
                </details>
              ))
            )}
          </div>

          <div className="panel files-panel">
            <div className="panel-title">
              <FileCode2 size={18} />
              <h2>Change Surface</h2>
            </div>
            <p className="statline">{session.finalGit?.diffStat || 'No diff stat captured.'}</p>
            <div className="git-breakdown" aria-label="Git change breakdown">
              <span>{session.finalGit?.stagedFiles?.length ?? 0} staged</span>
              <span>{session.finalGit?.unstagedFiles?.length ?? 0} unstaged</span>
              <span>{session.finalGit?.untrackedFiles?.length ?? 0} untracked</span>
            </div>
            <div className="file-list">
              {files.length === 0 ? <p className="muted">No changed files observed.</p> : files.map((file) => <span key={file}>{file}</span>)}
            </div>
          </div>
        </section>

        <section className="panel pr-panel">
          <div className="panel-title">
            <Clipboard size={18} />
            <h2>PR Description</h2>
            <button type="button" onClick={copyPr}>{copied ? 'Copied' : 'Copy'}</button>
          </div>
          <pre>{summary?.prDescription}</pre>
        </section>
      </section>

      <aside className="inspector" aria-label="Risk inspector">
        <section className="inspector-section">
          <div className="panel-title">
            {risks.length ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            <h2>Risk Check</h2>
          </div>
          {risks.length === 0 ? (
            <p className="success">No unresolved risks detected by local rules.</p>
          ) : (
            <ul className="risk-list">{risks.map((risk) => <li key={risk}>{risk}</li>)}</ul>
          )}
        </section>

        <section className="inspector-section">
          <div className="panel-title">
            <ListChecks size={18} />
            <h2>Next Steps</h2>
          </div>
          {nextSteps.length === 0 ? (
            <p className="success">No follow-up required by local rules.</p>
          ) : (
            <ul className="risk-list neutral">{nextSteps.map((step) => <li key={step}>{step}</li>)}</ul>
          )}
        </section>

        <section className="inspector-section">
          <h2>Verification</h2>
          <dl>
            <div><dt>Failed commands</dt><dd>{failedCommands.length}</dd></div>
            <div><dt>Verification commands</dt><dd>{summary?.verificationCommands.length ?? 0}</dd></div>
            <div><dt>Snapshots</dt><dd>{summary?.snapshotCount ?? 0}</dd></div>
            <div><dt>Working dir</dt><dd>{session.cwd}</dd></div>
          </dl>
        </section>
      </aside>
    </main>
  )
}

export default App
