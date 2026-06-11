import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import type { FlightSession } from '../shared/session.js'
import { latestSession, listSessions, saveCurrentSession } from './storage.js'

let tempDirs: string[] = []

const makeTemp = () => {
  const dir = mkdtempSync(join(tmpdir(), 'aiflight-storage-'))
  tempDirs.push(dir)
  return dir
}

const session = (id: string, createdAt: string): FlightSession => ({
  id,
  task: `Task ${id}`,
  createdAt,
  updatedAt: createdAt,
  cwd: '/tmp/project',
  events: [],
})

afterEach(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true })
  tempDirs = []
})

describe('storage session history', () => {
  it('lists sessions newest first and resolves latest', () => {
    const cwd = makeTemp()
    saveCurrentSession(cwd, session('old', '2026-06-10T00:00:00.000Z'))
    saveCurrentSession(cwd, session('new', '2026-06-11T00:00:00.000Z'))

    expect(listSessions(cwd).map((item) => item.id)).toEqual(['new', 'old'])
    expect(latestSession(cwd)?.id).toBe('new')
  })
})
