import { describe, expect, it } from 'vitest'
import type { FlightSession } from '../shared/session.js'
import { buildSummary } from './summary.js'

const baseSession = (): FlightSession => ({
  id: 'test',
  task: 'Verify summary',
  createdAt: '2026-06-10T00:00:00.000Z',
  updatedAt: '2026-06-10T00:00:00.000Z',
  cwd: '/tmp/project',
  events: [],
})

describe('buildSummary', () => {
  it('flags missing command evidence', () => {
    const summary = buildSummary(baseSession())
    expect(summary.commandCount).toBe(0)
    expect(summary.risks).toContain('No commands were recorded. Verification evidence is thin.')
    expect(summary.nextSteps).toContain('Run at least one build, test, lint, or typecheck command through `aiflight run`.')
  })

  it('records failed commands without dropping PR evidence', () => {
    const session = baseSession()
    session.finalGit = {
      status: ' M src/index.ts',
      changedFiles: ['src/index.ts'],
      diffStat: '1 file changed',
      diff: 'diff --git a/src/index.ts b/src/index.ts',
    }
    session.events.push({
      id: 'cmd',
      kind: 'command',
      timestamp: '2026-06-10T00:01:00.000Z',
      title: 'Command failed',
      command: 'npm test',
      exitCode: 1,
      durationMs: 20,
      stderr: 'failed',
    })

    const summary = buildSummary(session)
    expect(summary.failedCommandCount).toBe(1)
    expect(summary.changedFileCount).toBe(1)
    expect(summary.verificationCommands).toEqual(['npm test'])
    expect(summary.prDescription).toContain('Failed commands: 1')
  })
})
