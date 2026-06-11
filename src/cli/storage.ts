import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import type { FlightSession, SessionListItem } from '../shared/session.js'

export const flightDir = (cwd: string) => join(cwd, '.aiflight')
export const sessionsDir = (cwd: string) => join(flightDir(cwd), 'sessions')
export const currentPath = (cwd: string) => join(flightDir(cwd), 'current-session.json')
export const reportDataPath = (cwd: string) => join(flightDir(cwd), 'report-session.json')

export const sessionPath = (cwd: string, id: string) => join(sessionsDir(cwd), `${id}.json`)

export const ensureStorage = (cwd: string) => {
  mkdirSync(sessionsDir(cwd), { recursive: true })
}

export const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T

export const writeJson = (path: string, value: unknown) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

export const hasCurrentSession = (cwd: string) => existsSync(currentPath(cwd))

export const loadCurrentSession = (cwd: string): FlightSession => {
  const pointer = readJson<{ id: string }>(currentPath(cwd))
  return loadSession(cwd, pointer.id)
}

export const loadSession = (cwd: string, id: string): FlightSession => readJson<FlightSession>(sessionPath(cwd, id))

export const listSessions = (cwd: string): SessionListItem[] => {
  const dir = sessionsDir(cwd)
  if (!existsSync(dir)) return []

  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => loadSession(cwd, name.replace(/\.json$/, '')))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((session) => ({
      id: session.id,
      task: session.task,
      createdAt: session.createdAt,
      finishedAt: session.finishedAt,
      eventCount: session.events.length,
      commandCount: session.summary?.commandCount ?? session.events.filter((event) => event.kind === 'command').length,
      failedCommandCount: session.summary?.failedCommandCount ?? session.events.filter((event) => event.kind === 'command' && event.exitCode !== 0).length,
      changedFileCount: session.summary?.changedFileCount ?? session.finalGit?.changedFiles.length ?? 0,
      riskCount: session.summary?.riskCount ?? session.summary?.risks.length ?? 0,
    }))
}

export const latestSession = (cwd: string): FlightSession | undefined => {
  const latest = listSessions(cwd)[0]
  return latest ? loadSession(cwd, latest.id) : undefined
}

export const saveCurrentSession = (cwd: string, session: FlightSession) => {
  ensureStorage(cwd)
  session.updatedAt = new Date().toISOString()
  writeJson(sessionPath(cwd, session.id), session)
  writeJson(currentPath(cwd), { id: session.id })
}

export const saveReportData = (cwd: string, session: FlightSession) => {
  writeJson(reportDataPath(cwd), session)
}
