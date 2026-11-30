# Changelog

## Unreleased

### Terminal environment

- Sessions, workflow steps, automations, watchers, worktree providers and recipes now get the whole environment of a new tab in your own terminal, also when Nesvo was opened from the Finder, the Dock, the Start menu, a shortcut or a disk image. Nesvo reads your shell (the one you choose, `SHELL`, your account's shell or the system default; on Windows the registry plus the Windows Terminal or VS Code default shell) and passes every variable except terminal ones and `NESVO_*`.
- Changes to `.zshrc`, `.bashrc`, your PowerShell profile and similar files, or to the Windows environment, reach the next session without restarting Nesvo. Refresh environment in Settings, `nesvo config runtime environment-refresh` and the MCP tool do the same on request.
- Settings › About › Terminal environment chooses the source shell, Load shell profile, additional variables (stored only on that computer and shown masked), variables to remove, tools to check and, on Windows, the step shell, and shows diagnostics: where the shell was detected, read time, PATH, variable names without values, tools, Git Bash, the SSH agent, limits, project environments, macOS folder access, gh and Git sign-in, and a warning when Nesvo runs from a disk image.
- Project folders with `.envrc`, `.tool-versions`, `.nvmrc` or `mise.toml` get their own environment, and children start with your shell's open file limit and umask.
- Workflows from your global folder and from trusted repositories keep secret-named variables. Only workflows from repositories you have not trusted run without them, and the step result, the Inbox and the validator say which ones and how to allow them.
- Agents in Nesvo sessions can read the environment diagnostics, look for a missing tool or variable in the other shells on the computer, refresh the environment and propose a fix that your autonomy level decides on. A failed step that could not find a program points to these tools.
- Claude Code on Windows gets Git Bash through `CLAUDE_CODE_GIT_BASH_PATH`; without Git Bash Settings says so and the turn does not start.

### Verified

- Every feature area has a maturity status: core, experimental, verified, retired or development. See [feature maturity](docs/feature-maturity.md).

### Experimental

- Experimental areas, such as Workflows, Automations and Pull requests, are hidden in the desktop until you show them in Settings › Features, all at once or one by one. They keep running while hidden, and their Inbox items still arrive with a notice that names the area.
- `nesvo config features` and the `features_list` MCP tool list the areas. CLI and MCP results from an experimental area carry an `experimental` field.

## 0.0.1-alpha.6

This release fixes problems found when setting up Nesvo on a Mac from the signed app.

### Tools on a packaged Mac

- Sessions, automations and checks started from Nesvo opened in the Finder or the Dock now find the tools you installed with Homebrew, version managers and similar, such as `gh`, `git`, `node` and `jq`. Before, they received only the short system `PATH` and reported `command not found`.
- On macOS and Linux Nesvo reads the `PATH` of your login shell once when it starts and adds known tool folders that exist. If the shell does not answer in time, Nesvo uses the known folders and shows why.
- New setting **Additional PATH directories** in Settings › About › Command line tools, per computer. Add folders that sessions should search first, one per line. **Show PATH** lists every folder sessions receive, where it came from and whether it exists. Adding a folder asks for confirmation. The `nesvo` CLI, the MCP tools and the setup profile (`toolPath.directories`, reviewed on each computer) change the same setting.

### Automation deny rules

- A shell deny rule such as `git push --force*` no longer blocks almost every command. Nesvo now refuses only a call that could hide a matching command, for example through `eval`, `sh -c`, a variable used as a command or `xargs`. Commands such as `R=x; gh pr list -R $R; echo ---`, `which gh` or `ls` run normally.
- A refusal names the rule that caused it and suggests splitting the command or removing the rule.
- You do not need a deny rule to stop force pushes: with **Can force push** off, every force push is already refused. The automation editor and the setup profile review point this out next to such a rule.
- In Auto mode a shell deny rule no longer sends every command to the Inbox. Simple commands from a fixed list of reading and inspecting tools, such as `ls`, `grep`, `jq` and `gh pr list`, run without asking when they cannot match the rule; the run history counts them.

### Sessions in your home folder

- A session whose folder is your home folder no longer scans the whole home folder as a repository or keeps showing "Repository configuration is paused". It loads your own instructions and skills like any other session.
- **Not now** on a repository notice is remembered after a reload or restart until the repository's definitions change.

## 0.0.1-alpha.5

### Workflows

- Workflow agent steps now run as a turn in the session that runs the workflow, read-only unless the step names a mode. A workflow that relied on a separate verifier keeps it by adding `runs_in: new` to the step, and a `provider` when it should differ from the author's. Nesvo no longer picks the other provider for checks.
- Give an agent step its own session with a mode, folder or repository, worktree, browser, Session control, optional acceptance criteria with attempts, and typed outputs that a later fan-out can read.
- Child mappings can take provider and mode from the stage table, stay within optional `child_limits`, use the browser and run a prompt without a child workflow.
- Agent steps in the workflow session can use any permission mode for their turn, check acceptance criteria with attempts and return typed outputs, just like steps with their own session.
- Agent steps see every skill, MCP server and hook available on the computer unless the step narrows them with `skills`, `mcp` or `hooks`.
- `mode: full-access` works for agent steps and child sessions once Allow Full access mode is on and you confirm the session.
- Workflows can hold up to 200 steps and 800 connections, and `max_parallel_steps` sets how many steps run at once.
- A computer can allow workflows saved in a repository to use the browser, with a switch in Settings › Workflows that asks for confirmation.
- An agent step with acceptance criteria now receives them in its first turn.
- The step inspector puts the instruction first and folds the rest into groups with one-line summaries. The run view lists acceptance attempts and child sessions as rows.
- Read-only agent turns can run command prefixes you list in the step, such as `gh pr view`.
- `gh` reads such as `gh pr view` no longer count as external actions. On conditional graphs an external step needs a human step on each route before it, and `waive_human_gate` or `waive_human_gates` lifts that requirement.
- `command` steps publish JSON outputs like `action` steps.
- Validation, the step inspector and the Run menu list review flags for every lowered guard.
- Human workflow steps are always your decision. The session that runs the workflow prepares a summary, the evidence it checked and a recommendation, and you decide in the Inbox.
- External task steps hand work to tools you approve through adapters. Their questions wait for your answer in the Inbox.
- A child turn lost to a crash or disconnect resumes in the same conversation, including turns that changed files.
- Coordinator sessions can start workflows. Launches listed in Settings › Session control start directly, and other launches ask you first.

### Autonomy and control

- Choose how much Nesvo decides on each computer: Ask, Auto or Full, with overrides per category, project, session, automation or workflow. Every automatic decision stays in the Inbox history.
- Individual Restrictions settings in Settings › General replace the earlier combined mode: phone access, remote computers, notification content, Auto and Full access availability, push verification and template limits. A local lock file can pin them.
- Branch leases stop two sessions from pushing to the same branch. Verifying every push destination is off by default and can be turned on in Restrictions.
- A new onboarding step, How much Nesvo decides, sets the autonomy level, the restrictions and the minimum free disk space. You can change all of it later.
- Configure Nesvo from the `nesvo` command line or through MCP. Each device has its own grants, and every change gets a receipt, a history entry and Undo.

### Automations, Inbox and sessions

- Automations run with the mode, workspace and rules you choose, and a prompt can start with a skill slash command.
- Watchers that you start route events from outside commands into a session and resume after the last delivered event.
- Inbox rows are compact, group pending requests and keep the decisions beside the summary.
- Session groups can keep versioned topic notes that their sessions read from the next turn, edited by the session you choose.
- Settings › Data removes archived history after a chosen number of days and can delete the archived history of one topic.

### Reliability and releases

- New work waits while the computer has less than the minimum free disk space, 5 GB by default and adjustable in Settings › About.
- macOS releases are signed and notarized, and the release gate refuses to publish unsigned builds.

### Upgrade notes

- A workflow that relied on a separate verifier session adds `runs_in: new` to that step.
- `gh` commands that change something, such as `gh pr merge`, now count as external steps and need a human step before them.
- The autonomy level no longer passes human workflow steps. Decide them in the Inbox, or set up a verified owner policy for a specific gate.

## 0.0.1-alpha.4

- Choose models and reasoning effort from the provider catalog in composers, workflows and session group defaults. Default badges show the provider's current choices, and Nesvo validates selections before a workflow starts.
- Get automatic desktop updates from GitHub Releases. Follow downloads and restart to install from the Update item in the rail or Settings › About. Reinstall once when upgrading from alpha.3 or earlier.
- On macOS, the sidebar toggle stays clear of the window controls, and full screen uses the same layout as Windows.
- Installed builds use the Nesvo name and icon in notifications, process lists and the installer. Windows lists Nesvo in Apps & features and moves the default installation to `%LOCALAPPDATA%\Programs\Nesvo`.
- Interface size: Ctrl/Cmd +, - and 0 to zoom in, zoom out and reset. Nesvo remembers your choice and also offers it in Settings › Appearance.

## 0.0.1-alpha.3

- Cycle permission modes with Shift+Tab while writing the first message in a new session.
- Inbox, Automations and Flows use a centered column. Codex has a clearer icon, and the usage popover stays open when you switch providers.
- Workflow authors can launch approved child workflows and collect their reports and pull request links. New launches go to the Inbox for approval, and each child keeps its own checks and decisions.
- Escape closes an open menu first or stops the active turn from the composer. Open the command palette with Ctrl/Cmd+K and search conversation history with Ctrl/Cmd+Shift+F.
- Attach files and insert `@` file references in a new session or an existing conversation. Drafts keep both when you switch away.
- Use Enter to steer an active turn when the provider supports it and Tab to queue a follow-up. In other active turns, Enter queues the message.
- Use `/clear` to start a fresh conversation in the same folder, `/model` to pick the next model, and `/compact` to compact the conversation when supported.
- **Send now** delivers the selected queued message immediately and keeps the remaining messages in order.
- The graph editor displays newly added connections reliably, including connections created from the step menu.

## 0.0.1 (alpha)

- Desktop sessions with streaming chat, per-turn permissions, reusable skills, and native MCP servers and hooks in writable sessions.
- Plan-first workers, a review inbox with revision-bound decisions, saved diffs, and history restored on restart.
- Local and SSH-connected hosts, session groups, history search, usage and cost reports, and budgets.
- A workflow editor, scheduled automations, change-triggered automations, and pull request review from the desktop.
- Tracked repositories per computer, listed together on the Pull requests page with a repository filter, and offered as checkouts for review automations.
- Agent-assisted pull request reviews with reviewer profiles, layered conventions, editable draft findings and one-step publishing, started per pull request, in bulk or by an automation.
- Claude Code operation approvals answered once from the inbox or the conversation.
- Inbox rules: Markdown rule files that hold commands, pull request actions, MCP tool calls and workflow steps, or notify and ask on plans, reports, questions, finished sessions, checks, changed files and run cost, with suggestions in onboarding and an editor in Settings.
- Decision routing: decisions of child sessions can appear as cards in the parent conversation, in the Inbox or both.
- Session worktrees with `.worktreeinclude`, approved setup scripts, cleanup of orphaned checkouts, and forks into a new worktree.
- Fork, restart, compact, delete with undo, export as Markdown, and open in the system terminal.
- Resume failed, interrupted or stopped sessions in their provider conversation after confirming the continuation message, one at a time or in bulk.
- Finish worktree sessions after their pull request is merged: clean checkouts are removed, the local branch is deleted and the session is archived, from the session or in bulk from Clean up.
- Attachments of any file type in the composer (images and PDF files as native input where the provider supports it, other files as read-only references), and a context window indicator from provider-reported usage.
- Provider accounts per session, import of existing CLI conversations, and search across CLI transcripts.
- A command palette with session actions, keyboard navigation, status filters, and tray attention badges.
- About, Defaults, Notifications and Data settings, rotating logs, automatic host restart and reconnect, and database backups before migrations.
- Owner lessons: incidents recorded from stuck sessions, rejected plans, failed workflow steps, sensitive probe findings, costly turns and stage report remarks, lessons proposed by a chosen model on demand or once a day, approved in the Inbox into lesson files in the workflows folders and added to scoped prompts until their review date.
- Paired mobile access to existing sessions, plus unsigned Windows and macOS installers with SHA-256 checksums.
