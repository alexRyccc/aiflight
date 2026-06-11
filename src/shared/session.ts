export type EventKind = 'note' | 'command' | 'snapshot' | 'system'

export type GitSnapshot = {
  status: string
  changedFiles: string[]
  stagedFiles?: string[]
  unstagedFiles?: string[]
  untrackedFiles?: string[]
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
  outputTruncated?: boolean
  git?: GitSnapshot
}

export type SessionSummary = {
  commandCount: number
  failedCommandCount: number
  noteCount: number
  changedFileCount: number
  snapshotCount: number
  durationMs: number
  verificationCommands: string[]
  riskCount: number
  prDescription: string
  risks: string[]
  nextSteps: string[]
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

export type SessionListItem = {
  id: string
  task: string
  createdAt: string
  finishedAt?: string
  eventCount: number
  commandCount: number
  failedCommandCount: number
  changedFileCount: number
  riskCount: number
}

export const emptyGitSnapshot = (): GitSnapshot => ({
  status: '',
  changedFiles: [],
  stagedFiles: [],
  unstagedFiles: [],
  untrackedFiles: [],
  diffStat: '',
})
