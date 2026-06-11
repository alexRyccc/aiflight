import type { FlightEvent, FlightSession, SessionSummary } from '../shared/session.js'

const uniq = <T>(items: T[]) => Array.from(new Set(items))

const isVerificationCommand = (command = '') =>
  /\b(test|spec|vitest|jest|mvn|gradle|pytest|go test|cargo test|typecheck|tsc|lint|eslint|build)\b/i.test(command)

const eventLine = (event: FlightEvent) => {
  if (event.kind === 'command') {
    return `- ${event.title}: \`${event.command}\` (exit ${event.exitCode}, ${event.durationMs ?? 0}ms)`
  }
  if (event.kind === 'snapshot') {
    return `- Git snapshot: ${event.git?.changedFiles.length ?? 0} changed file(s)`
  }
  return `- ${event.title}${event.body ? `: ${event.body}` : ''}`
}

export const buildSummary = (session: FlightSession): SessionSummary => {
  const commands = session.events.filter((event) => event.kind === 'command')
  const failedCommands = commands.filter((event) => event.exitCode && event.exitCode !== 0)
  const verificationCommands = commands.map((event) => event.command ?? '').filter(isVerificationCommand)
  const changedFiles = uniq([
    ...(session.initialGit?.changedFiles ?? []),
    ...(session.finalGit?.changedFiles ?? []),
    ...session.events.flatMap((event) => event.git?.changedFiles ?? []),
  ])
  const durationMs = new Date(session.finishedAt ?? session.updatedAt).getTime() - new Date(session.createdAt).getTime()

  const risks: string[] = []
  const nextSteps: string[] = []

  if (commands.length === 0) {
    risks.push('No commands were recorded. Verification evidence is thin.')
    nextSteps.push('Run at least one build, test, lint, or typecheck command through `aiflight run`.')
  }
  if (failedCommands.length > 0) {
    risks.push(`${failedCommands.length} command(s) failed and need review.`)
    nextSteps.push('Resolve failed commands or explain why they are expected before merging.')
  }
  if (changedFiles.length > 8) {
    risks.push('Large change surface detected. Review touched modules carefully.')
    nextSteps.push('Split the PR or add a module-by-module review note.')
  }
  if (verificationCommands.length === 0) {
    risks.push('No obvious verification command was recorded.')
    nextSteps.push('Record project verification such as tests, typecheck, lint, or build.')
  }
  if ((session.finalGit?.diff ?? '').length > 20000) {
    risks.push('Final diff is large enough to deserve focused review.')
    nextSteps.push('Add reviewer notes for the largest changed files.')
  }

  const prDescription = [
    '## AI Dev Flight Recorder',
    '',
    `Task: ${session.task}`,
    '',
    '### Evidence',
    `- Commands recorded: ${commands.length}`,
    `- Verification commands: ${verificationCommands.length}`,
    `- Failed commands: ${failedCommands.length}`,
    `- Changed files observed: ${changedFiles.length}`,
    `- Notes captured: ${session.events.filter((event) => event.kind === 'note').length}`,
    '',
    '### Risks',
    ...(risks.length ? risks.map((risk) => `- ${risk}`) : ['- No unresolved risks detected by local rules.']),
    '',
    '### Timeline',
    ...session.events.slice(-8).map(eventLine),
  ].join('\n')

  return {
    commandCount: commands.length,
    failedCommandCount: failedCommands.length,
    noteCount: session.events.filter((event) => event.kind === 'note').length,
    changedFileCount: changedFiles.length,
    snapshotCount: session.events.filter((event) => event.kind === 'snapshot').length,
    durationMs: Math.max(0, durationMs),
    verificationCommands,
    riskCount: risks.length,
    prDescription,
    risks,
    nextSteps,
  }
}

export const exportMarkdown = (session: FlightSession) => {
  const summary = session.summary ?? buildSummary(session)
  const finalGit = session.finalGit

  return [
    `# ${session.task}`,
    '',
    `Session: \`${session.id}\``,
    `Started: ${session.createdAt}`,
    `Finished: ${session.finishedAt ?? 'not finished'}`,
    '',
    '## Summary',
    `- Commands: ${summary.commandCount}`,
    `- Failed commands: ${summary.failedCommandCount}`,
    `- Changed files: ${summary.changedFileCount}`,
    `- Risks: ${summary.riskCount}`,
    '',
    '## Risks',
    ...(summary.risks.length ? summary.risks.map((risk) => `- ${risk}`) : ['- No unresolved risks detected by local rules.']),
    '',
    '## Next Steps',
    ...(summary.nextSteps.length ? summary.nextSteps.map((step) => `- ${step}`) : ['- No follow-up required by local rules.']),
    '',
    '## Timeline',
    ...session.events.map(eventLine),
    '',
    '## Changed Files',
    ...(finalGit?.changedFiles.length ? finalGit.changedFiles.map((file) => `- \`${file}\``) : ['- No changed files captured.']),
    '',
    '## Diff Stat',
    '```text',
    finalGit?.diffStat || 'No diff stat captured.',
    '```',
  ].join('\n')
}
