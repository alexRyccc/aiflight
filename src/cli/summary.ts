import type { FlightSession, SessionSummary } from '../shared/session.js'

const uniq = <T>(items: T[]) => Array.from(new Set(items))

export const buildSummary = (session: FlightSession): SessionSummary => {
  const commands = session.events.filter((event) => event.kind === 'command')
  const failedCommands = commands.filter((event) => event.exitCode && event.exitCode !== 0)
  const changedFiles = uniq([
    ...(session.initialGit?.changedFiles ?? []),
    ...(session.finalGit?.changedFiles ?? []),
    ...session.events.flatMap((event) => event.git?.changedFiles ?? []),
  ])

  const risks: string[] = []
  if (commands.length === 0) {
    risks.push('No commands were recorded. Verification evidence is thin.')
  }
  if (failedCommands.length > 0) {
    risks.push(`${failedCommands.length} command(s) failed and need review.`)
  }
  if (changedFiles.length > 8) {
    risks.push('Large change surface detected. Review touched modules carefully.')
  }
  if (!commands.some((event) => /test|spec|vitest|jest|mvn|gradle|pytest|go test/i.test(event.command ?? ''))) {
    risks.push('No obvious test command was recorded.')
  }
  if ((session.finalGit?.diff ?? '').length > 20000) {
    risks.push('Final diff is large enough to deserve focused review.')
  }

  const prDescription = [
    `## AI Dev Flight Recorder`,
    '',
    `Task: ${session.task}`,
    '',
    `### Evidence`,
    `- Commands recorded: ${commands.length}`,
    `- Failed commands: ${failedCommands.length}`,
    `- Changed files observed: ${changedFiles.length}`,
    `- Notes captured: ${session.events.filter((event) => event.kind === 'note').length}`,
    '',
    `### Risks`,
    ...(risks.length ? risks.map((risk) => `- ${risk}`) : ['- No unresolved risks detected by local rules.']),
  ].join('\n')

  return {
    commandCount: commands.length,
    failedCommandCount: failedCommands.length,
    noteCount: session.events.filter((event) => event.kind === 'note').length,
    changedFileCount: changedFiles.length,
    riskCount: risks.length,
    prDescription,
    risks,
  }
}
