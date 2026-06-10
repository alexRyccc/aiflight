import { execFileSync } from 'child_process'
import type { GitSnapshot } from '../shared/session.js'

const runGit = (args: string[], cwd: string): string => {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } catch {
    return ''
  }
}

export const isGitRepository = (cwd: string): boolean => {
  return runGit(['rev-parse', '--is-inside-work-tree'], cwd) === 'true'
}

export const getGitSnapshot = (cwd: string, includeDiff = false): GitSnapshot => {
  if (!isGitRepository(cwd)) {
    return {
      status: 'Not a git repository.',
      changedFiles: [],
      diffStat: '',
      diff: includeDiff ? '' : undefined,
    }
  }

  const status = runGit(['status', '--short'], cwd)
  const changedFiles = status
    .split(/\r?\n/)
    .map((line) => line.trim().slice(2).trim())
    .filter(Boolean)
  const snapshot: GitSnapshot = {
    status,
    changedFiles: Array.from(new Set(changedFiles)),
    diffStat: runGit(['diff', '--stat'], cwd),
  }

  if (includeDiff) {
    snapshot.diff = runGit(['diff'], cwd)
  }

  return snapshot
}
