# Nesvo Next: specification

Save as `docs/next/SPEC.md`.

## 1. Purpose

`apps/host` and `apps/desktop` (0.0.1-alpha.7) work, but grew faster than they were verified: 27 feature areas and none `verified`, one 6,000-line request function, one 7,600-line session service.

Nesvo Next is a clean host and desktop built beside them in this monorepo. The old apps stay as a running reference. Feature areas move over one at a time and each is finished before the next begins.

## 2. Ground rules

2.1 New workspaces only: `apps/host-next` (`@nesvo/host-next`), `apps/desktop-next` (`@nesvo/desktop-next`), `packages/contracts-next` (`@nesvo/contracts-next`).

2.2 The old workspaces are frozen. Do not change any file under `apps/host`, `apps/desktop`, `apps/web`, `apps/mobile-client`, `apps/design-system` or `packages/contracts`.

2.3 Outside the new workspaces, only root wiring may change: `package.json`, `bun.lock`, `eslint.config.mjs`, `.prettierignore`, `.gitignore`, `scripts/next-*.mjs` and `docs/next/**`.

2.4 The new workspaces never import from the old ones. ESLint enforces this. Old code and its tests are the specification for in-scope behavior. Copying code is allowed when the copy meets these rules; note the source module in `docs/next/DECISIONS.md`.

2.5 No source file in the new workspaces exceeds 600 lines (ESLint `max-lines`). Host requests go through one router module per domain. No single function handles every method.

2.6 Same stack as the old apps: Electron, React, Tailwind, base shadcn components, `node:sqlite`, Zod, Bun workspaces. A dependency that is not already in `bun.lock` needs an entry in `DECISIONS.md`.

2.7 TypeScript strict with `noUncheckedIndexedAccess`. No `any`, no `@ts-ignore`. Zod validates every process and provider boundary.

2.8 Renderer security: `sandbox`, `contextIsolation`, no `nodeIntegration`, a CSP at least as strict as the old one, navigation and `window.open` denied. The preload exposes named, Zod-validated methods and no generic channel.

2.9 Data: the host owns its own data directory (`NESVO_NEXT_DATA_DIR`, with a default separate from the old app) and a schema that starts at version 1. It never reads or writes the old app's data directory. Importing old data is a later phase.

2.10 Tests: one file per feature area in `apps/host-next/tests/` and `apps/desktop-next/tests/`, plus `scripts/next-smoke.mjs` for the built desktop. `bun run test:next` and `bun run smoke:next` run them, and `bun run check` includes `test:next`. No test file exists outside a script. Tests use provider fixtures, temporary data directories and a temporary HOME.

2.11 No code for anything out of scope, including code hidden behind a flag.

2.12 Agent rules for the new workspaces live in `apps/host-next/AGENTS.md` and `apps/desktop-next/AGENTS.md`: rules only, 150 lines in total at most. Decisions go to `docs/next/DECISIONS.md`.

2.13 `docs/next/STATUS.md` lists every acceptance criterion of the phases built so far, each with the test names that prove it or `BLOCKED: <reason>`.

## 3. Out of scope for phases 0 to 4

Inbox, saved results and diff, session files, onboarding, every experimental area of the old app, mobile, web, SSH and remote computers, auto-update, packaging, signing and releases. Workflows is the next goal after phase 4; build nothing for it in advance.

## 4. Phases

### Phase 0: scaffold

- P0-1 The three workspaces exist and are covered by the root `typecheck`, `lint`, `format:check` and `test` scripts.
- P0-2 A lint test proves that ESLint rejects a 601-line file and an import from an old workspace.
- P0-3 The host takes exclusive ownership of its data directory. A second host on the same directory refuses to start.
- P0-4 A versioned migration runner creates schema version 1, writes a backup before migrating an existing database and refuses a database from a newer version.
- P0-5 The desktop window opens with the settings of 2.8, and a test asserts them.
- P0-6 The desktop starts the host, reads its health and shows a connection error when the host is unavailable.
- P0-7 An unknown or malformed request returns a typed error and never crashes the host.

### Phase 1: sessions (list, new session, chat)

In scope:

- Claude Code and Codex through the installed CLIs and existing sign-ins: provider status and the reported model catalog with defaults and reasoning effort.
- New session: provider, model, effort and folder. The first message creates the session.
- Session list with one status per row, ordered by last activity.
- Chat: send a message, streamed agent text, tool activity as compact read-only rows, Stop, sanitized Markdown with code blocks.
- Permission modes and operation approvals (N31). Plan / Read-only is the default mode. The picker offers only the modes the installed CLI reports. Claude Code: Plan (`plan`, tools `Read,Glob,Grep`, always offered), Supervised (`manual`, or `default` on older CLIs, only when the CLI offers host permission prompts), Accept edits (`acceptEdits`), Auto (`auto`) and Full access (`bypassPermissions`). Codex: Read-only (`read-only` sandbox), Workspace edits (`workspaceWrite` limited to the session folder without network) and Full access (`dangerFullAccess` with approvals `never`, only when the CLI reports it). Every Claude Code mode other than Plan starts with the CLI default tool set and withholds only `EnterPlanMode`, `ExitPlanMode` and `AskUserQuestion`.
- One mode picker in the new session form and in the composer. Shift+Tab cycles the offered modes. A change applies from the next turn, is stored on the operator message and shows as a divider in the history.
- Operation approvals inline in the conversation with Allow once and Decline, the exact command or file and a short reason. The session row shows "Needs you" while an approval is pending. An approval in an operator-driven session never expires.
- Full access as in D82: a host-wide switch that is off by default, plus an explicit confirmation for each session. Defaults never select it. The composer and the session row warn while it is selected.

Out of scope: saved allow rules, autonomy levels, restrictions, repository trust, queued and steered messages, attachments, `@` file references, slash commands, skills, MCP, hooks, worktrees, groups, rename, pin, archive, delete, fork, compact, export, import, usage and cost indicators, workers.

Acceptance:

- P1-1 Provider status reports installed, version and signed-in state for each provider, and distinguishes unavailable from signed out.
- P1-2 The model picker offers only reported models and efforts, and marks the provider defaults.
- P1-3 The host validates the folder as an absolute, readable directory. An invalid folder keeps the draft on screen.
- P1-4 The title is the trimmed first line of the first message, capped at 100 characters.
- P1-5 A sent message streams the agent's reply in order for both providers.
- P1-6 Stop ends the active turn and the session accepts the next message.
- P1-7 A message sent during an active turn is refused with a clear reason.
- P1-8 History, selection and status survive a desktop reload and a host restart.
- P1-9 A turn cut off by a host shutdown is marked interrupted and is never replayed. The next operator message continues the same provider thread.
- P1-10 A provider failure shows its cause in the conversation, and the session stays usable.
- P1-11 Markdown from the agent cannot run scripts or load remote content.
- P1-R One successful low-cost turn on each real provider. In an unattended run this is `BLOCKED: owner`.
- P1-12 The picker offers exactly the modes each installed CLI reports: Supervised is hidden without host permission prompts, and Full access is hidden without CLI support.
- P1-13 A mode change applies from the next turn, is recorded on the message and shows a divider, and Shift+Tab cycles the modes. The CLI arguments and parameters of every mode on both providers are asserted.
- P1-14 A reviewable operation waits for the operator, and the session row shows that it needs attention.
- P1-15 Allow once lets that one call through. Decline refuses it, the agent receives the refusal and the turn continues.
- P1-16 A pending approval survives a desktop reload. After a host restart nothing is answered automatically, the turn is marked interrupted with a notice and nothing is replayed.
- P1-17 A stale, repeated or mismatched decision is rejected. A decision is bound to its session, turn and request.
- P1-18 Full access is unavailable until the host switch is on and the session is confirmed. Defaults never select it, and the interface warns while it is selected.
- P1-19 `docs/next/security-phase-1-modes.md` reviews the approval path, command execution and the Full access gate.
- P1-R2 One real approval and one real refusal on each provider. In an unattended run this is `BLOCKED: owner`.

### Phase 2: saved rules and autonomy

Permission modes and operation approvals moved to phase 1 (N31).

In scope: saved allow rules, autonomy levels, restrictions and repository trust.

Acceptance: written with the owner before phase 2 starts.

### Phase 3: basic settings and appearance

In scope: a Settings dialog with General (provider status with refresh and sign-in hints, default session folder), Appearance (System, Light, Dark) and About (app version, provider CLI versions, data directory).

Acceptance:

- P3-1 The colour scheme applies before the window paints and persists across restarts, including the native window chrome.
- P3-2 System follows the operating system when it changes.
- P3-3 The default session folder is validated by the host and pre-fills a new session.
- P3-4 Provider refresh reads the status again without a model turn.
- P3-5 Every screen of phases 1 to 3 is checked in both schemes in the smoke script.

### Phase 4: command palette and history search

In scope: Ctrl/Cmd+K with commands (New session, Settings, switch theme) and fuzzy session search; Ctrl/Cmd+Shift+F for full-text search over stored messages.

Out of scope: per-session actions other than opening a session; transcripts of CLI sessions outside Nesvo.

Acceptance:

- P4-1 The palette is fully usable from the keyboard, and Escape closes an open surface before it stops a turn.
- P4-2 Session search ranks by a fuzzy match on title and folder.
- P4-3 History search uses a bounded host-side index and opens the matching session at the matching message.
- P4-4 Messages are searchable after a host restart without a full reindex.
- P4-5 Search with 5,000 stored messages answers within 200 ms in a test.

## 5. Unclear cases

Anything not listed as in scope is out of scope. Where an in-scope behavior is unclear, follow the old app's behavior. Where that is also unclear, choose the smaller behavior and record it in `DECISIONS.md`.

## 6. Review gate

A phase is In Review once its criteria are proven or marked `BLOCKED`. Only Damian sets `verified`. By default work stops after each phase and waits for him. A run that he explicitly declares unattended may continue through the phases it names.
