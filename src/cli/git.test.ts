import { execFileSync } from 'child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { getGitSnapshot } from './git.js'

let tempDirs: string[] = []

const makeRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'aiflight-git-'))
  tempDirs.push(dir)
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' })
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir })
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir })
  writeFileSync(join(dir, 'tracked.txt'), 'one\n', 'utf8')
  execFileSync('git', ['add', 'tracked.txt'], { cwd: dir })
  execFileSync('git', ['commit', '-m', 'initial'], { cwd: dir, stdio: 'ignore' })
  return dir
}

afterEach(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true })
  tempDirs = []
})

describe('getGitSnapshot', () => {
  it('captures staged, unstaged, and untracked files', () => {
    const cwd = makeRepo()
    writeFileSync(join(cwd, 'tracked.txt'), 'two\n', 'utf8')
    execFileSync('git', ['add', 'tracked.txt'], { cwd })
    writeFileSync(join(cwd, 'tracked.txt'), 'three\n', 'utf8')
    writeFileSync(join(cwd, 'new.txt'), 'new\n', 'utf8')

    const snapshot = getGitSnapshot(cwd, true)

    expect(snapshot.stagedFiles).toContain('tracked.txt')
    expect(snapshot.unstagedFiles).toContain('tracked.txt')
    expect(snapshot.untrackedFiles).toContain('new.txt')
    expect(snapshot.changedFiles).toEqual(expect.arrayContaining(['tracked.txt', 'new.txt']))
    expect(snapshot.diffStat).toContain('tracked.txt')
    expect(snapshot.diff).toContain('diff --git')
  })

  it('does not report aiflight internal storage as project changes', () => {
    const cwd = makeRepo()
    mkdirSync(join(cwd, '.aiflight'))
    writeFileSync(join(cwd, '.aiflight', 'report-session.json'), '{}\n', 'utf8')

    const snapshot = getGitSnapshot(cwd)

    expect(snapshot.changedFiles).not.toContain('.aiflight/report-session.json')
    expect(snapshot.untrackedFiles).not.toContain('.aiflight/report-session.json')
  })
})
