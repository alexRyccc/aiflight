import { Activity, AlertTriangle, CheckCircle2, Clipboard, FileCode2, GitBranch, Terminal } from 'lucide-react'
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
    riskCount: 0,
    risks: [],
    prDescription: '## AI Dev Flight Recorder\n\nTask: Fix payment callback idempotency\n\n### Evidence\n- Commands recorded: 1\n- Failed commands: 0\n- Changed files observed: 2\n- Notes captured: 1\n\n### Risks\n- No unresolved risks detected by local rules.',
  },
}

const formatTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(value))

const duration = (session: FlightSession) => {
  const end = new Date(session.finishedAt ?? session.updatedAt).getTime()
  const start = new Date(session.createdAt).getTime()
  return `${Math.max(1, Math.round((end - start) / 60000))}m`
}

const eventIcon = (event: FlightEvent) => {
  if (event.kind === 'command') return <Terminal size={16} />
  if (event.kind === 'snapshot') return <GitBranch size={16} />
  if (event.kind === 'note') return <Clipboard size={16} />
  return <Activity size={16} />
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

  const commands = useMemo(() => session.events.filter((event) => event.kind === 'command'), [session.events])
  const failedCommands = commands.filter((event) => event.exitCode !== 0)
  const files = session.finalGit?.changedFiles ?? []
  const risks = session.summary?.risks ?? []

  const copyPr = async () => {
    await navigator.clipboard.writeText(session.summary?.prDescription ?? '')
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
            <span>AI development flight recorder</span>
          </div>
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
            <p className="eyebrow">Session {session.id}</p>
            <h1>{session.task}</h1>
          </div>
          <div className="status-pill">
            <CheckCircle2 size={18} />
            {session.finishedAt ? 'Finished' : 'Recording'}
          </div>
        </header>

        <section className="metrics" aria-label="Session metrics">
          <div>
            <span>Duration</span>
            <strong>{duration(session)}</strong>
          </div>
          <div>
            <span>Commands</span>
            <strong>{commands.length}</strong>
          </div>
          <div>
            <span>Changed files</span>
            <strong>{files.length}</strong>
          </div>
          <div>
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
                <article className="command-row" key={command.id}>
                  <div>
                    <strong>{command.command}</strong>
                    <span>{command.durationMs ?? 0}ms</span>
                  </div>
                  <code className={command.exitCode === 0 ? 'ok' : 'fail'}>exit {command.exitCode}</code>
                </article>
              ))
            )}
          </div>

          <div className="panel files-panel">
            <div className="panel-title">
              <FileCode2 size={18} />
              <h2>Change Surface</h2>
            </div>
            <p className="statline">{session.finalGit?.diffStat || 'No diff stat captured.'}</p>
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
          <pre>{session.summary?.prDescription}</pre>
        </section>
      </section>

      <aside className="inspector" aria-label="Risk inspector">
        <section>
          <div className="panel-title">
            <AlertTriangle size={18} />
            <h2>Risk Check</h2>
          </div>
          {risks.length === 0 ? (
            <p className="success">No unresolved risks detected by local rules.</p>
          ) : (
            <ul className="risk-list">{risks.map((risk) => <li key={risk}>{risk}</li>)}</ul>
          )}
        </section>
        <section>
          <h2>Verification</h2>
          <dl>
            <div><dt>Failed commands</dt><dd>{failedCommands.length}</dd></div>
            <div><dt>Notes</dt><dd>{session.summary?.noteCount ?? 0}</dd></div>
            <div><dt>Working dir</dt><dd>{session.cwd}</dd></div>
          </dl>
        </section>
      </aside>
    </main>
  )
}

export default App
