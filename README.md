# aiflight

AI Dev Flight Recorder is a local CLI and report UI for AI-assisted development sessions. It records notes, commands, Git snapshots, final diffs, and lightweight risk signals so a developer can explain what happened during a change.

## Install

```bash
npm install
npm run build
npm link
```

## Workflow

```bash
aiflight start "Fix payment callback idempotency"
aiflight note "Repeated callbacks may overwrite a completed payment."
aiflight run "npm test"
aiflight snapshot
aiflight finish
aiflight open
```

Session files are written to `.aiflight/sessions`. The finished report data is written to `.aiflight/report-session.json`.

## Commands

- `aiflight start "<task>"` starts a new session.
- `aiflight note "<text>"` records an observation or decision.
- `aiflight run "<command>"` executes a command and records output, exit code, and duration.
- `aiflight snapshot` records current Git status and diff stats.
- `aiflight status` prints the active session state.
- `aiflight finish` finalizes the session and builds report data.
- `aiflight list` shows recorded sessions.
- `aiflight show [id]` prints a concise report for a session.
- `aiflight export [id] --format markdown|json` writes a portable report file.
- `aiflight open [id] --no-browser --port 5173` serves the report UI for any stored session.
- `aiflight doctor` checks Git, session, and report readiness.

## Report UI

The workbench shows the session timeline, command evidence with expandable output, change surface, risk checks, next steps, and a PR description block that can be copied directly into GitHub.

Git snapshots include staged, unstaged, and untracked file lists. Command output is capped to keep session files portable, and truncated output is marked in the report.

## Design

The first versions are intentionally local-first and model-free. `aiflight` does not replace coding agents. It sits beside them and creates evidence: what changed, what was run, what failed, and what still needs review.

## License

MIT
