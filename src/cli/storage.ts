import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import type { FlightSession } from '../shared/session.js'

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
  return readJson<FlightSession>(sessionPath(cwd, pointer.id))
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
