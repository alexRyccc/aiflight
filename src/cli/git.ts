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

const parseStatusPath = (line: string) => {
  const path = line.slice(3).trim()
  const renameTarget = path.split(' -> ').at(-1)
  return (renameTarget ?? path).replace(/^"|"$/g, '')
}

const isInternalPath = (path: string) => path === '.aiflight' || path.startsWith('.aiflight/')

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

  const status = runGit(['status', '--porcelain=v1'], cwd)
  const statusLines = status.split(/\r?\n/).filter((line) => line && !isInternalPath(parseStatusPath(line)))
  const stagedFiles = statusLines.filter((line) => line[0] !== ' ' && line[0] !== '?').map(parseStatusPath)
  const unstagedFiles = statusLines.filter((line) => line[1] !== ' ' && line[1] !== '?').map(parseStatusPath)
  const untrackedFiles = statusLines.filter((line) => line.startsWith('??')).map(parseStatusPath)
  const changedFiles = [...stagedFiles, ...unstagedFiles, ...untrackedFiles]
  const snapshot: GitSnapshot = {
    status,
    changedFiles: Array.from(new Set(changedFiles)),
    stagedFiles: Array.from(new Set(stagedFiles)),
    unstagedFiles: Array.from(new Set(unstagedFiles)),
    untrackedFiles: Array.from(new Set(untrackedFiles)),
    diffStat: runGit(['diff', '--stat', 'HEAD'], cwd),
  }

  if (includeDiff) {
    snapshot.diff = runGit(['diff', 'HEAD'], cwd)
  }

  return snapshot
}
