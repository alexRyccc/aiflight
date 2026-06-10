export type EventKind = 'note' | 'command' | 'snapshot' | 'system'

export type GitSnapshot = {
  status: string
  changedFiles: string[]
  diffStat: string
  diff?: string
}

export type FlightEvent = {
  id: string
  kind: EventKind
  timestamp: string
  title: string
  body?: string
  command?: string
  exitCode?: number
  durationMs?: number
  stdout?: string
  stderr?: string
  git?: GitSnapshot
}

export type SessionSummary = {
  commandCount: number
  failedCommandCount: number
  noteCount: number
  changedFileCount: number
  riskCount: number
  prDescription: string
  risks: string[]
}

export type FlightSession = {
  id: string
  task: string
  createdAt: string
  updatedAt: string
  finishedAt?: string
  cwd: string
  initialGit?: GitSnapshot
  finalGit?: GitSnapshot
  events: FlightEvent[]
  summary?: SessionSummary
}

export const emptyGitSnapshot = (): GitSnapshot => ({
  status: '',
  changedFiles: [],
  diffStat: '',
})
