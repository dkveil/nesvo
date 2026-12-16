# Security review: phase 1 permission modes and approvals

Scope: the approval path, command execution and the Full access gate added under N31. Decisions N32 to N42 describe the behaviour. The tests named here are in `apps/host-next/tests/` and `scripts/next-smoke-modes.mjs`.

## Assets and trust boundaries

- The operator's files, credentials and network access, reachable through the provider CLI that runs as the operator's user.
- The provider CLI is trusted to enforce its own permission mode and sandbox. The host never runs commands itself. It only answers the CLI's permission requests.
- Text from the provider (tool input, commands, diffs, reasons) is untrusted data. It is shown to the operator but never parsed as an instruction to the host.
- The renderer is untrusted relative to the host. It reaches the host only through named, Zod-validated preload methods (SPEC 2.8).

## Mode selection

- The host offers a mode only when the installed CLI reports it (`providers.modes`), and checks this again when a session is created or a message is sent. Otherwise it returns `mode_unavailable`, and no turn starts. Proof: `modes.test.mjs` "P1-12 a mode the installed CLI does not report is refused before any turn starts".
- A missing or default mode is always Plan / Read-only. Proof: `full-access.test.mjs` "P1-18 defaults never select Full access".
- Every mode keeps the empty strict MCP configuration, `disableAllHooks` and `--setting-sources user` for Claude Code, so a mode change never loads project settings, hooks or MCP servers. Codex Workspace edits limits writable roots to the session folder and turns off network access. Proof: `modes.test.mjs` "P1-13 every claude mode …" and "P1-13 every codex mode …", which assert argv and parameters per mode.
- Codex must report the policy it applied. A different approval policy, sandbox type or network access fails the turn before any work is done (N36).

## Approval path

- **Binding.** A decision carries the session, turn and approval ids. The host accepts it only if the approval belongs to that session and turn, is still pending, and its turn is the active turn. A repeated, stale or cross-session decision is rejected, and nothing reaches the provider. Proof: `approvals.test.mjs` "P1-17 a repeated decision is rejected", "P1-17 a decision is bound to its session, turn and request", "P1-17 a decision after Stop is rejected and the approval is closed".
- **Once only.** Allow once answers a single provider request. For Claude Code the answer is `user_temporary`, so the CLI keeps no rule. For Codex it is `accept` without any policy amendment. The next call asks again. Proof: "P1-15 Allow once covers only that call: the next call asks again".
- **Refusal reaches the agent.** Decline sends an explicit denial that the agent sees, and the turn continues. Proof: "P1-15 Decline refuses the call, the agent receives the refusal and the turn continues".
- **No silent widening.** Codex requests are declined, and the turn fails visibly, when they:
  - target another thread, turn or environment;
  - ask for network, extra roots, additional permissions or policy amendments;
  - run outside the session folder;
  - lack reviewable details.

  Claude Code `AskUserQuestion` and plan tools are denied without asking. Proof: "P1-17 a Codex approval on another environment / that asks for more permissions / in a folder outside the session is declined and the turn fails visibly".

- **What the operator sees.** The approval shows the exact command (with the folder it runs in, for Codex) or the file paths and diff. Text is cleaned of ANSI escapes and control and bidirectional characters, so terminal sequences cannot hide or reorder what is shown. Details over 100,000 characters are refused rather than truncated. Proof: "P1-14 a reviewable operation waits for the operator …", "P1-14 a Codex command approval shows the folder it runs in", "P1-15 a file change shows the file and is written only after Allow once".
- **Restart.** Recovery marks pending approvals interrupted and the turn interrupted with a notice. It never answers or replays them. Proof: "P1-16 after a host restart a pending approval is never answered …".
- **Plan / Read-only never asks.** In Plan the CLI receives no prompt channel, and the Codex read-only sandbox uses `approvalPolicy: 'never'`. Proof: "P1-14 Plan never asks …", "P1-14 Read-only never asks (codex)".

## Command execution

- The host starts only the provider executable: the configured or `PATH`-resolved CLI, spawned without a shell and with an argv array (N14). Approval content never becomes host argv.
- The renderer cannot start processes, and has no generic IPC or shell (SPEC 2.8).
- Stop and shutdown end the whole provider process tree, including on Windows through `taskkill /T` (N41), so an allowed command does not outlive a stopped turn.

## Full access gate

- Full access needs both the host-wide switch, which is off by default, and an explicit confirmation for the session. Either missing gives `full_access_locked`, and no turn starts. Proof: "P1-18 Full access is unavailable until the host switch is on", "P1-18 Full access needs a confirmation for each session".
- A confirmation is bound to the switch epoch. Leaving Full access clears it. Turning the switch off stops running Full access turns and invalidates every confirmation. Proof: "P1-18 leaving Full access revokes the confirmation, and turning the switch off stops its turns".
- Nothing can enable it without the operator. Only the renderer's explicit dialogs call `settings.setFullAccess`, there is no default, and Shift+Tab skips it (N39). The composer shows a warning and the session row an icon. Proof: smoke "P1-18 Full access needs the host switch and a session confirmation, and warns".

## Residual risks

- Within a mode the CLI decides what runs without asking: edits in Accept edits, the CLI's own reviewer in Auto, and everything in Full access. Nesvo does not promise that every action needs approval in those modes.
- The behaviour of real CLIs is verified only against fixtures. See UNVERIFIED in `STATUS.md`. P1-R2 needs the owner.
- The Full access switch is protected by the desktop's confirmation flow, not by a separate credential. Any process that can speak to the host's stdio or parent port could turn it on. These channels are available only to the desktop that started the host.
