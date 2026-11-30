# Workflows

A workflow runs a task through checks you define in files. This guide is for the operator: what the files contain, how a run moves through them, and how to edit them in the graph editor, with the assistant dock or from a terminal. How the host implements this is in [architecture.md](architecture.md#workflows).

## Child turn recovery

Session and fan-out steps can set `retry_on: [lost, limit, failed]` and `retry_backoff: 5s`. By default the host resumes one lost process and waits for a reported quota reset. Set `retries` to enable a bounded number of retries after a reported failure. A quota wait uses no failure retry. An empty `retry_on` list disables automatic recovery. After confirmed process closure, an eligible child resumes the existing provider thread in the same directory. Read-only recovery verifies that Git HEAD and the local upstream tracking ref are unchanged and that no tool calls were observed. A writable continuation states the observed branch, commit, working tree status and whether the host recorded a completed push command. Outstanding decisions, queued work and enabled external integrations still block automatic recovery. A second loss goes to the Inbox for operator review. A host restart leaves an uncertain turn for operator review.

## Signing readiness

A command or action that invokes `git commit` or `git push` checks the configured signer before executing. Add `needs: [git-signing]` to steps that sign through an agent, a script or an alias. The default probe signs an empty commit in a disposable repository with the project's signing key. An unsigned repository only needs a probe when the step explicitly requests signing. A blocked step shows **Signing blocked**. Unlock the signer once. The host posts one Inbox notice for the waiting group and releases each step when its probe succeeds.

To use an organization-specific check, set `NESVO_SIGNING_PROBE_ARGV` on the host to a JSON array containing an absolute executable path and literal arguments. The check runs in the step directory and returns zero when signing is ready. Set `NESVO_SIGNING_RETRY_SECONDS` to an interval from 1 to 3600 seconds. The default is 15 seconds.

## Files and roots

Everything lives in plain Markdown files on the computer that runs the task. A remote computer reads its own files.

| Root | Folder | Holds |
| -- | -- | -- |
| Global | `~/.agents/workflows/` | `steps/*.md`, `workflows/*.md` shared by every project |
| Project | `<project>/.agents/workflows/` | `steps/*.md`, `workflows/*.md` for this project |
| Tasks | `<project>/.agents/tasks/*.md` | task specs; any Markdown file inside the project also works |

The project is the nearest folder, at or above the working directory, that contains `.git`, or the folder itself when there is none. A project step or workflow with the same name as a global one replaces it. Each file is at most 64 KiB; a root reads at most 200 steps and 100 workflows.

### Legacy location

Workflows were called pipelines before November 2026 and lived in `~/.agents/pipelines/` and `<project>/.agents/pipelines/`, with the workflow files in a `pipelines/` subfolder. Nesvo still reads those folders, read-only, and marks what it finds: the catalog carries a warning naming the legacy folder and every step or workflow read from it shows a `Legacy location` note. A file with the same name in the new root wins over the legacy one. Nothing is written to a legacy folder: saving a definition that was read from one, in the editor, the dock or the command line, writes it to `.agents/workflows/` and removes the legacy file, so a folder migrates one file at a time, or all at once when you move it yourself. A task spec may still say `pipeline:` instead of `workflow:`; the catalog warns and asks you to rename the field. The `.claude/workflows/` folder is not a Nesvo location: it belongs to a Claude Code feature with the same name.

Saving or deleting a workflow that has a run in progress is refused as busy, in the editor and the dock alike.

The files are the source of truth. Nesvo never keeps a second copy of a definition: a run pins the definitions it started with, so editing a file never changes a run in progress.

## Lessons and gate rules

Owner lessons and gate rules are short rule entries stored as files in the same roots: `<root>/lessons/<id>.md` for lessons and `<root>/gate-rules/<id>.md` for gate rules. The folder decides the entry type; IDs are `lesson-NNNN` and `rule-NNNN`, assigned by the host and never reused. The files are the source of truth; the host database keeps only incidents and per-entry delivery counts. The schema, parser and serializer are shared in `packages/contracts/src/rule-entries.ts`.

```markdown
---
id: lesson-0007
description: "Applies when editing host persistence code. Bump the database version together with every schema-version assertion."
kind: instruction
scope:
  providers: ["claude", "codex"]
  workflows: ["pre-push"]
  steps: ["review"]
  paths: ["apps/host/src/**"]
status: active
enforcedBy: "none"
review: 2026-12-18
provenance:
  source: incident
  incidents: ["0b9c..."]
  session: 8f9c...
  date: 2026-11-18
  quote: "The newer database test still expects the old version."
---

Bump the database version in the same commit as every assertion that names it.
Why: parallel branches collided on the same version.
Check: the version assertions in the host tests show one value.
```

| Field | Meaning |
| -- | -- |
| `id` | Matches the file name. |
| `description` | Required, at most 200 characters, third person, starts with "Applies when". The only text always added to prompts. |
| `kind` | `instruction` for an agent, or `check` for a deterministic command or lint rule offered as a suggestion. |
| `scope` | All keys optional: `providers` (`claude`, `codex`), `roles` (`standalone`, `orchestrator`, `worker`, `workflow-agent`, `reviewer`), `workflows`, `steps` and `paths` (globs). An empty scope means every session of the root; a project root applies only to sessions inside that project. |
| `status` | `active` or `retired`. Retiring keeps the ID. |
| `enforcedBy` | `none`, `lint:<rule>`, `test:<file>` or `ci:<job>`. Enforced entries are not added to prompts. |
| `review` | Optional date. On that day the entry stops being added to prompts and returns to the Inbox until the owner keeps or retires it. |
| `provenance` | Assembled by the host: `source`, cited `incidents`, `run`, `step`, `session`, `decision`, `date` and a `quote` of at most 400 characters. |

The body has at most 600 characters: the rule in one to three imperative sentences, a `Why:` line and a `Check:` line as the last line. Leave out dates, hashes, versions and counts.

Prompts receive an index of matching `id: description` lines (at most 20 lines and 2,000 characters) and the full bodies only of entries whose `steps`, `workflows` or `paths` match the current step or files (at most six bodies and 3,000 characters). Retired entries, entries past their review date and entries with `enforcedBy` are never added. Nesvo writes these files only when the owner decides in the Inbox or in Settings > Lessons, through the same checked and undoable path as assistant changes. A lesson file in a project is added to prompts only after the owner approved its current text on this computer.

## The step file

One file per step, named `<name>.md`. The frontmatter describes the step and the body is what it does.

```markdown
---
name: lint
type: command
phase: pre-done
timeout: 5m
retries: 1
on_fail: stop
---
bun run lint
```

| Field | Values | Meaning |
| -- | -- | -- |
| `name` | lowercase letters, digits and inner hyphens | Must match the file name. |
| `type` | `command`, `check`, `agent`, `human`, `action`, `wait-ci`, `until`, `probe`, `session`, `fan-out` | Use `session` to run one child workflow and `fan-out` to run a child workflow for each item in a list. |
| `phase` | `plan`, `pre-done`, `pre-push` | When the step runs, see [Phases](#phases-and-author-turns). |
| `timeout` | `1s` to `4h`, for example `90s`, `15m` | Default `15m`. |
| `retries` | 0 to 20 | Default 0. `retries: 2` allows up to three attempts. The run records each attempt, then applies the normal failure route and `on_fail`. Human decisions never retry. |
| `retry_backoff` | `1s` to `4h` | Fixed delay between automatic attempts. Defaults to no delay. |
| `idempotent` | `true`, `false` | Defaults to false. Declare that repetition is safe to allow automatic retries of actions, external commands, agent steps and commands after a human gate. |
| `on_fail` | `stop`, `fix` | Default `stop`: a failure ends the run. `fix`: the run needs your attention with the failure instead of failing, and Resume runs the step again. Only the Fix decision of a `human` gate sends a correction to the author. |
| `effect` | `local`, `external` | Applies to `command` and `action` steps. An explicit value takes precedence over the external-effect heuristic for graph checks. An explicit `local` on a body that looks external is shown as a review flag. |
| `waive_human_gate` | `true` | Applies to `command` and `action` steps. Lets an external step run on a conditional graph without a human step upstream. The workflow file may set `waive_human_gates: true` for all of its steps. Both are shown as review flags. |
| `commands` | a list of prefixes such as `gh pr view` | Only `agent` steps whose turn is read-only. See [Agent steps](#agent-steps). |
| `skill` | a skill name | Only `agent` steps. An agent step needs instructions or a skill. |
| `needs` | `env:NAME`, `browser` | A missing `env:NAME` variable blocks the step with a readable reason instead of running it. `browser` runs an `agent` step with browser access when its provider supports it on this computer (Claude Code with the browser extension) and its step and workflow are defined in your own workflows folder, or the computer allows project workflows to use the browser (see [Owner settings](#owner-settings)); otherwise, and on other step types, the step is blocked with a reason that names the setting. An unattended browser step can open and read pages but cannot click, type, run scripts or take screenshots. |

Body by type: a `command` or `action` body is a shell script run in the task directory; an `agent` body is the instruction for the agent's turn; a `human` body is the question shown at the gate. Command and action steps do not inherit variables ending in `KEY`, `TOKEN`, `SECRET` or `PASSWORD`; list them in `needs` when a step really needs one.

When `effect` is omitted, Nesvo classifies the Git and `gh` commands in the body with one table. `git push`, `curl`, `wget`, `gh` subcommands that change GitHub (for example `gh pr merge`, `gh issue comment` or `gh release create`) and `gh api` calls it cannot recognize as GET count as external. Reads such as `gh pr view`, `gh pr list`, `gh issue view`, `gh run view`, `gh search`, `git status` and `git log` do not. The same table classifies the command prefixes of agent steps, so the two never disagree. Declare real external effects explicitly.

On a conditional graph an external step needs a human step upstream on every route that can start it. Other human or CI gates of the same phase do not have to come first. A step that waits for all of its inputs is covered when one of them passes through a human step; a step with `join: reached` needs a human step on each incoming route. When a route can start the step without a human step, validation names the ways to allow it: add the human step, name gates in `requires_gates`, set `waive_human_gate: true` on the step or `waive_human_gates: true` on the workflow, or declare `effect: local`. At run time the host checks that the human steps and required checks upstream of the step passed.

### Step outputs

Read an earlier value as `steps.<step>.outputs.<key>`. Outputs are bounded strings. A step publishes the following values when applicable.

| Step type | Output keys and source |
| --- | --- |
| `command`, `action` | Keys from the last single-line JSON object on standard output. Each value must be a string. The two types use the same validator. |
| `agent` | Validated verdict outputs and the fields declared under `outputs`. Lists become JSON text. |
| `human` | No step outputs. The host stores the decision, comment and typed answers on the gate record. |
| `check` | No step outputs. Read the selected check, command result and evidence on the step result. |
| `probe` | `finding_count`, `files`, `changed_lines`, `complete`. |
| `wait-ci` | `status`, `failing_checks`, and `head_sha` after the host resolves the head. |
| `until` | `iteration` and `matched` after evaluating the condition. |
| `session` | Child report outputs, `status`, `summary`, and, when available, `sessionId` and `pr`. |
| `fan-out` | `total`, `passed`, and `items` when the JSON fits. An empty list passes with zero counts and an empty item array. |
| `external-task` | Fields declared in the approved adapter's output mapping, validated against the same bounds as command outputs. |

### Review flags

Anything in a definition that lowers a guard is reported as a `Review:` warning wherever the definition is checked: `workflows validate`, the catalog issues, the step inspector and the Run menu. Flags are information for the owner and never stop a run. They cover an explicit `effect: local` on a body that looks external, a waived human gate, an agent command prefix that can change state or names a shell, and a child provider or mode taken from a template.

### Agent steps

To count unresolved review threads, approve the narrow command prefix `gh api graphql -f` for one agent step and declare its result as an output. The agent can pass a literal GraphQL query requesting `repository.pullRequest.reviewThreads.nodes.isResolved` and the page cursor for each pull request. This prefix accepts queries and literal variables. A mutation, subscription, file input or custom hostname falls outside the read grant.

An agent step is an agent with an instruction. The body is the instruction, and it can ask for anything you would ask in a conversation: implement a change, run the project's lint, type checks and tests and fix what fails, or start a subagent for an independent review when the diff touches certain files. Agent steps do not use the stack detectors of `check` steps and work in a repository of any language.

By default the step is one turn in the session that runs the workflow, so it sees what that session did before. A separate agent runs only when the definition says so: set `runs_in: new` to give the step its own session, or tell the agent in the body to start one, which it does through Session control.

| Field | Values | Meaning |
| -- | -- | -- |
| `runs_in` | `author` (default), `new` | `new` starts a fresh session for the step. Steps with their own session can run in parallel; steps in the workflow session run one after the other. |
| `mode` | a permission mode the provider reports, or `full-access` | Without a mode the turn is read-only, also inside a session that otherwise edits files. In the workflow session any reported mode applies to that one turn and the session returns to its own mode afterwards, so one run can read in one step, edit in the next and use the shell in a third. With `runs_in: new` the mode may also be a template. `full-access` is described under [Full access](#full-access). |
| `commands` | up to 64 prefixes | For a read-only turn. The agent may run a command when its parsed arguments start with a listed prefix. A call with pipes, redirection, variables or a subshell is refused unless a prefix names the shell, such as `bash -c`. A call that can do more than its prefix was reviewed for is refused. Refusals name the field. |
| `provider`, `model`, `effort` | as for a session | Only with `runs_in: new`. The provider defaults to `step_sessions.provider` of the workflow, then to the provider the run was started with for separate sessions, which is the author's provider unless you choose another. |
| `directory`, `repository`, `worktree` | as in a child mapping | Only with `runs_in: new` and a mode. |
| `browser` | `true` | Only with `runs_in: new` and a mode. Needs browser support on the computer and a step and workflow from your own workflows folder, unless the computer allows project workflows to use the browser (see [Owner settings](#owner-settings)). |
| `session_control` | `true` | Only with `runs_in: new` and a mode. The agent may start workers, further sessions and child workflows within the Session control limits of the computer. The step waits for the sessions the agent started and lists them in its result. Session control must be on in Settings. |
| `skills` | a list of skill names | Both `runs_in` modes. Without the field the agent is offered every skill available to its provider on the computer and decides which to use. A list narrows the offer to the named skills and an empty list offers none. See [Skills, MCP servers and hooks](#skills-mcp-servers-and-hooks). |
| `mcp`, `hooks` | a list of server names, `true` or `false` | Both `runs_in` modes, including read-only turns. Without `mcp` every MCP server configured for the provider on the computer is available, as in an ordinary session. A list narrows the turn to the named servers, an empty list means none, and `hooks: false` turns hooks off. Tool calls still follow the permission mode of the turn. |
| `criteria` | text or a list | Both `runs_in` modes. The agent receives the criteria in its first turn, in a delimited block quoted from the definition, so it knows what the result is checked against. After the turn a verifier checks the result against the criteria and reports one finding per criterion. Without criteria no verifier runs. |
| `verifier` | `{ runs_in, provider, model, effort }` | Who verifies the criteria. Without the field the verifier is a read-only turn in the session that did the work. `runs_in: new`, or a named provider, model or effort, gives it a fresh session. |
| `attempts` | 1 to 50, default 1 | On a failed verification or refused outputs, the findings return to the same session as one correction turn, together with the criteria, and the step repeats until this limit. Every attempt is recorded in the step result with its findings. |
| `outputs` | `name: type` with `string`, `number`, `boolean`, `string-list` or `object-list` | Both `runs_in` modes. The agent ends its reply with a `nesvo-outputs` block that the host validates the same way in both. Lists are published as JSON text, so a later `fan-out` can read them with `items: { kind: output }`. |

Every agent step ends with a result the host validates: `pass`, `fail` or `blocked` with a summary. A step without a mode must also give evidence. Whether the step may change files is decided by the mode of its turn alone.

#### Skills, MCP servers and hooks

An agent step has what a session has. Unless the step narrows them, the agent sees the skills available to its provider on the computer, the MCP servers configured there and your hooks, and it chooses what to use.

- **Skills.** The turn receives an index of the available skills grouped by their folder and may read those folders. A skill that is disabled or not compatible with the provider is left out, and the step result notes how many were offered and which were skipped. A skill the step names in `skills`, `skill` or a prompt skill must be available: a missing or disabled one fails the step with the reason. A selected skill is still revalidated before the turn starts.
- **MCP servers.** Servers that need trust for the repository stay withheld until you trust them, exactly as in a session. Read-only turns can call MCP tools; a call the host cannot ask about is refused visibly.
- **Hooks.** Hooks apply in turns that have a mode. They stay off in read-only turns, where a hook could change files the turn itself may not; this is the adapter rule for every read-only turn (D88), and `hooks: true` on a step does not lift it.

Secrets and environment values of MCP servers never leave the computer, and none of these fields changes the permission mode.

#### Full access

`mode: full-access` is valid for agent steps in both `runs_in` modes, for child mappings and for prompt-only children. It needs two things from the owner, and no definition can supply either:

- **The switch.** Allow Full access mode must be on in Settings on the computer that runs the step. While it is off, validation shows a review flag and the run refuses the step with a message that names the switch.
- **The confirmation.** The session that would use Full access needs the same confirmation as any Full access session. A child session is prepared read-only and its row shows that it waits for the confirmation; the work starts after you confirm it. For a step in the workflow session, start the workflow in Full access from the Run menu and confirm it there, or give the step its own session.

Use a `check` step when you want Nesvo to pick the test command from a detected stack. Use an agent step when the instruction itself should decide what to run.

#### What you can express

Save these three step files and the workflow. Nothing in it is a deterministic step.

```markdown
---
name: implement
type: agent
phase: pre-done
mode: auto
---
Implement the task in this repository. Keep the change small and add tests.
```

```markdown
---
name: verify
type: agent
phase: pre-done
mode: auto
---
Run the project's lint, type checks and tests with the tools this project uses. Fix what fails and run them again. Report the commands you ran and their results.
```

```markdown
---
name: review
type: agent
phase: pre-done
runs_in: new
mode: read-only
session_control: true
outputs:
  files: string-list
criteria:
  - The reply lists every changed file.
  - When more than one file changed, the reply contains the findings of an independent review.
attempts: 2
---
List the files changed in this checkout. If more than one file changed, start a subagent to review the change independently and report its findings.
```

```yaml
---
name: agent-only
mode: auto
steps: [implement, verify, review]
---
```

Start the workflow in Auto so the first two steps can use the shell. The third step runs in its own read-only session, decides by itself whether to start a reviewer, and returns the list of files for a later step.

### Portable test checks

A `check` step runs tests selected for the task checkout. A Global workflow can use the same step across projects. Project settings live in the repository and Global settings live in the owner's Nesvo configuration.

```yaml
name: verify-tests
type: check
phase: pre-done
intent: tests
preferred:
  typescript: { runner: package-script, script: test }
  kotlin: { runner: gradle-wrapper, task: test }
timeout: 5m
on_fail: fix
```

Write the acceptance criteria in the Markdown body. For example, require the suite that covers the changed code and evidence of at least one executed test. In the step inspector, **Preferred commands** is optional and starts collapsed. Add a row to prefer a candidate from a registered stack detector. Without preferences the verifier picks from what the project offers. The host inventories one module per run. It reads `package.json` scripts and package manager signals, Gradle wrapper inputs and static Gradle tasks, test commands in supported CI files, Makefile, justfile and Taskfile targets, and README or CONTRIBUTING examples. The host reads these files without evaluating build or CI configuration. A read-only verifier selects a candidate ID from that inventory.

A mixed checkout can locate its module and prefer a known target with `.agents/project.md`. A Gradle task such as `:app:test` implies module `app` unless you set `module`.

```yaml
---
stack: kotlin
module: app
checks:
  tests: { runner: gradle-wrapper, task: ':app:test' }
---
```

When the host has no suitable candidate, the verifier can propose a single local test command with a source reference. The Inbox shows its command, working folder, provenance and reason. Approval saves the mapping in `.agents/project.md` in the run checkout and permits the command to run. Later runs on this computer can reuse the approved mapping hash for that project. A new or edited command mapping needs its own approval. Use **Undo Project mapping** in **Last run** to restore the previous file if its hash still matches. Inbox workflow-step and command holds apply to each actual invocation.

A known setup mismatch can select one alternate of the same test scope. A failed suite follows the normal failure edge and `on_fail`. A zero exit must also produce evidence that tests ran, such as a positive runner count or fresh Gradle test reports. **Last run** shows the stack, chosen check, selection and substitution reasons, exact invocation, exit code and suite evidence. Expand **Details** for source references and hashes. Check commands use the same local process boundary and permissions as command steps. Use trusted project scripts and build files.

### Waiting for pull request checks

A `wait-ci` step polls on the session host using the installed `gh` CLI. The body is optional. The `pr` field can contain a pull request URL, a quoted number resolved in the task folder, or `steps.<step>.outputs.<key>` resolving to either. Without it, the runner uses the task session's linked pull request. Use an upstream step for output references.

`timeout` includes time while the host is down. Set `poll_interval` between `1s` and `1m` (default `10s`). The runner records the pull request and head SHA and resumes the same attempt after restart when only CI waits were active. A changed head fails the attempt. A known failed check ends the wait early. An empty check list waits until checks appear or time expires.

Outputs are `status` (`success`, `failure` or `timeout`), `failing_checks` (newline-separated names), and `head_sha` when known. Failure and timeout follow the same routing and retry rules as other failed checks.

To check a PR from a child, set `pr: steps.<child-step>.outputs.pr`. A child report exports `pr` from its linked pull request or a single explicit `pr` output from its steps, including a nested `session` step. A report with conflicting PRs has no `pr` output. The wait resolves the reference on the host and records the observed head for every later poll.

### Repeating a sequence

An `until` step follows the steps it repeats. Set `repeat` to their names in order, `condition` to a string comparison and `max_iterations` to a number from 1 to 20. The following step checks the output of a `read-status` step of type `action`.

```yaml
name: ready
type: until
phase: pre-done
repeat: [read-status]
condition: 'steps.read-status.outputs.state == "ready"'
max_iterations: 4
```

Have `read-status` print a single-line JSON object such as `{"state":"ready"}` to stdout. An `action` or a `command` publishes the last stdout line that is a JSON object when it has up to 16 valid output names and text values of up to 4,000 characters.

Connect the body and the loop control in one same-phase success chain. The body can receive incoming edges at its first step, and exits go from the control step. Loops cannot overlap or nest. Only a current iteration's output can satisfy the condition. A missing output does not match either comparison. A body failure follows the normal failure route. When the limit is reached without a match, the control step fails.

The run records both the iteration and the attempt. Shell steps in the body receive `NESVO_STEP_ITERATION`, starting at 1. Each iteration has its own retry allowance. Include a human gate in the repeated sequence when each repetition needs a decision.

### Probing the current diff

A `probe` step reads the current Git diff in the task directory without opening a model turn. It compares staged and working files with the task worktree's recorded base, or with `HEAD` for a run without an isolated worktree. It includes unignored untracked regular files. Patch input is bounded to 2 MiB, 80 untracked files and 10 seconds. Incomplete scans report a finding and set `complete` to `false`.

Set `probe` to `all` (default), `secrets`, `personal-data`, `test-integrity` or `change-size`. Findings include common credential assignments, tokens and private keys, email and phone patterns, checksum-validated IBAN and national IDs (PESEL, DNI/NIE and labeled NIF), removed assertions, skipped or focused tests, and signs that lint, type or CI enforcement changed. A diff above 20 files or 500 changed lines includes a split suggestion. Findings are signals for review. The run records the finding and changed-file counts and a bounded set of locations with masked values.

Connect the probe to an agent in the graph. The next downstream agent sees the upstream findings and must justify each one or identify the fix required. Separate phases can also pass findings forward. The agent remains read-only and can report a required correction, which fails its step. The probe itself passes even when it reports findings. View the findings on the probe result and the assessments in the agent result. For large sets the agent also receives a grouped item for the overflow. Probe-review turns send masked context and display the reviewed findings and sanitized assessments in the workflow result.

### Starting workflows from a coordinator session

Enable Session control on the computer. Any coordinating session can then call `session_start_workflow`, the workflow start tool:

| Field | Meaning |
| --- | --- |
| `workflow` | Name of a workflow available in the target folder. |
| `prompt` or `spec` | The task as text, or the path of a task spec file inside the project. Give exactly one. |
| `directory` or `repository` | The folder, absolute or relative to the caller's folder, or a tracked repository as `owner/name`. Without either the caller's folder applies. |
| `worktree` | Runs in a new Git worktree of that folder. Needs Create worktrees in Settings › Session control. A writable run in the caller's own folder requires it. |
| `provider`, `model`, `effort`, `mode` | The author session. Defaults: the caller's provider and model, and the mode declared by the workflow, otherwise read-only. |
| `title` | Title of the author session. |

`session_create` with `workflow` is the same start: the child becomes the author of a run of that workflow and the prompt is its task. A workflow saved on a session with the composer picker, or as a group default, is an assignment. It selects what Run workflow starts and pre-fills new sessions. It starts nothing by itself.

**Launch policy.** Settings › Session control › Workflow launches lists the launches that start directly. Each entry holds a workflow, a folder and the allowed permission modes. `*` is a wildcard in the workflow and folder, so `*` alone means any, and `/work/*` covers the folders below `/work`. The list starts empty. A launch outside it returns `pending` with the Inbox request ID, and the Inbox row offers Allow once, Always allow and Decline. The row names the workflow, the stage title, the author session and the folder, with the full path when the folder is not the requesting session's own. Always allow adds that exact workflow, folder and mode to the policy; a folder whose name contains a wildcard character is added by hand instead. When an applied policy change covers other waiting launch requests, the host starts them and records that the policy admitted them. The same policy is the `launch-policy` area for agents:

```
nesvo config get launch-policy workflows
nesvo config propose launch-policy workflows --op update --action-id <uuid> --base <revision> --input-file policy.json
nesvo config get launch-policy limits
```

`workflows` holds `{ "kind": "launch-policy", "value": { "entries": [{ "workflow": "ship-change", "folder": "/work/app", "modes": ["read-only"] }] } }`. `limits` holds the maximum group size and the nesting switch as `{ "kind": "launch-limits", "value": { "groupSize": 4, "nested": false } }`. A change that widens the policy or raises a limit is a proposal the owner confirms in the desktop. A narrowing change is an ordinary reviewed proposal. Every applied change has a receipt, a history row and Undo. The MCP tools `config_get`, `config_propose` and `config_apply` take the same targets.

**Gates and events.** The run executes the definition pinned at launch with all of its checks and gates. A `human` step waits for the owner in the Inbox. The launching session can read the run and stop it, and its message, steering, mode, plan and answer tools are refused for a workflow child. `events_wait` delivers `workflow-started` or `workflow-declined` for an Inbox decision, `workflow-step` for each settled step, `workflow-gate` when a human gate opens and `workflow-report` when the run ends. Each event names the run, the workflow, the step and its state. `session_status` adds the run status, the open gate and the final report to the child. An active run occupies one slot of the coordinator group; the tool reports when the Maximum group size setting is reached.

**Full access.** A launch may ask for `mode: full-access` when Allow Full access mode is on for the computer. It starts directly with a policy entry that lists Full access, otherwise the owner decides it in the Inbox. The host then confirms Full access for that author session.

Workflow authors keep the D91 contract below and may use the same fields. An ordinary child session still starts through `session_create` without `workflow`.

Add the child workflow names to the parent workflow frontmatter, for example `launches: [review-change, check-regression]`. The host pins the definitions available at task start. The parent and child fingerprints must still match for direct launch. If the workflow is undeclared or a fingerprint changed, the tool returns the pending Inbox request ID. Approval applies to that exact child definition and task on the requesting computer. A subsequent definition change requires a fresh request. Declining settles the request. The child retains its own workflow checks and gates. The host keeps the launch receipt and does not replay launches or approvals on restart.

A tool-launched child uses the parent provider and model and the child workflow's declared mode, defaulting to read-only, unless the call names them. The computer's session control policy limits the provider, model and worktree, and the launch policy can also admit a launch directly. A writable child in the parent folder requires an enabled worktree. To start with a different provider or in another checkout, use a `session` or `fan-out` mapping in the workflow definition.

### Running a child workflow

Browser-enabled child sessions check the provider connection before starting. A disconnected browser leaves the step waiting and sends a notice to the Inbox. The host checks again while the workflow is running. For Claude Code, a successful native browser screenshot can attach PNG or JPEG bytes to the parent session step. Open **Browser screenshot** in the step result to view them. The host accepts up to 700,000 bytes per image, with at most one image of each format per attempt. Ordinary messages, file reads and model-provided links cannot create screenshot evidence.

A `session` step starts a child of the run's session and waits for it. The `session` mapping names the `provider`, `model`, `mode` and `title`, and usually a `workflow`. Without `workflow` the child runs the prompt in the body and the step passes when the reply arrives; no helper workflow is needed. Set `browser: true` to give the child browser access when the computer supports it and the step and its workflow come from your own workflows folder, or the computer allows project workflows to use the browser; otherwise the child is not started and the item says why. `mode: full-access` works as described under [Full access](#full-access). `session_control: true`, `mcp` and `hooks` work as on an [agent step](#agent-steps). Set `effort` when you want a provider-specific effort. Set `directory` to an absolute path or a path relative to the parent run folder. The default is the parent run folder. With `worktree: true`, the host creates a session worktree from that checkout and uses its configured worktree recipe and existing approval flow.

The body is the first prompt. In the body or title, `{{ steps.prepare.outputs.task }}` expands to the named value from an upstream step. A missing value fails that item. A child runs the named workflow with its own provider session and permission mode. A workflow with a planning gate uses the prompt as the task for that gate. The default nesting depth is two child levels. Set `max_depth` on a child step to choose a limit from one to eight. A descendant can lower an inherited limit.

A child report records the workflow status, a summary from the author reply or failure, pull request links, recent step notes and outputs. The parent stores the report in `result.items` and exposes its status, summary, session ID, first pull request (`pr`) and bounded output values as step outputs. The sidebar and Subsessions show the children, including children in separate worktrees.

### Running child workflows for a list

A `fan-out` step uses the same session mapping and body for each item. Specify one `items` source.

| Source | Fields | Input |
| -- | -- | -- |
| Inline | `kind: inline`, `values` | A list of strings or flat objects. |
| File | `kind: file`, `path` | A UTF-8 Markdown table or JSON list up to 64 KiB inside the run folder. The first Markdown table supplies the column names and rows. |
| Output | `kind: output`, `reference` | An upstream `steps.<step>.outputs.<key>` value containing a JSON list. |

The list has up to 32 items. Use `{{ item }}` for a string or JSON object, `{{ item.id }}` for a field or table column, and `{{ index }}` for the one-based position. The `policy` mapping requires `max_parallel`, `min_free_ram_mb`, `min_plan_remaining_percent` and `on_fail`. The host checks free RAM in MiB, provider sign-in and the lowest reported remaining plan window before starting each item. Set `max_cpu_load_percent` to also check CPU usage across all cores. With `soft_limit`, slots beyond that threshold require 25% more free RAM, an additional 10 percentage points of plan allowance up to 100%, and at most 80% of the configured CPU cap when present.

The run lists queued items and the reason they are waiting. Items start as capacity and gates allow. Running children keep their slots until their workflows settle. Folder locks still apply to child turns. On failure, `continue` finishes the batch and reports individual failures, `stop-remaining` skips queued items and fails after active children finish, and `fail-run` stops active children, skips further launches and fails immediately. An item object or table row can override the policy using its `on_fail` field. The result contains every item and its report in input order, plus `total` and `passed` outputs. The `items` text output is available when its JSON fits the normal output limit.

The step timeout includes queued time and time while the host is down. Stop on the parent run stops its children and clears the queue. On restart, a running step reconnects to recorded children, keeps completed reports, and marks items that never started as interrupted. An interrupted provider turn stays interrupted. A child already waiting for human input can still receive that decision. Child steps have no automatic retries.

An empty list, including a Markdown table with headers and no rows, passes without starting children. The step publishes `total: "0"`, `passed: "0"` and `items: "[]"` and follows its success edges.

The graph inspector lists models and effort levels from the workflow's computer. Choose **Provider default** to let the provider select the value, or choose **Template** to enter a model or effort expression. Codex supplies the model list and each model's reasoning options and default through its app server. Claude Code supplies its model IDs and aliases through its initialization report and its effort levels through CLI help. Nesvo caches successful reports for one minute. An unavailable catalog produces a warning. An unsupported literal prevents saving or running the workflow, and the host checks expanded values before creating a child session.

A templated permission mode requires a literal `session.max_mode` or a workflow `child_limits.modes` allowlist. Both constraints apply after expansion when both are present. For example, `max_mode: accept-edits` rejects a Claude item requesting `auto` before a child session starts.

In a child mapping, provider, model, effort, mode, directory and repository may use `{{ item.* }}` and `{{ steps.<step>.outputs.<key> }}`. For example, set `model: "{{ item.model }}"`, `mode: "{{ item.mode }}"` and `repository: "{{ item.repo }}"`. The host expands the values when the step starts and validates them like literal values on the computer that runs the child. A refused value fails that item with the reason and the field to change; nothing falls back to a default. `repository` resolves against the computer's tracked repositories, and the entry needs a local Git checkout that still matches its remote. Use `directory` to choose a subfolder inside that checkout or the run folder. A child mapping cannot start in Full access, which stays a confirmation on the session itself.

A workflow may declare `child_limits` with any of `folders`, `repositories`, `providers`, `models` and `modes`. Children of its `session` and `fan-out` steps must stay inside them, and a value outside names the list to extend. Enable **Require declared limits for templated values** to require `child_limits.providers`, `child_limits.models` and `child_limits.repositories` for the corresponding templated fields. A templated folder defaults to the run directory or tracked checkout as its root. The host resolves symlinks before applying folder limits. The editor flags a templated provider or mode without its corresponding allowlist.

```yaml
child_limits:
  folders: [services]
  models: [haiku, sonnet]
  modes: [read-only, accept-edits]
```

The root workflow may declare `max_child_sessions: 3` to limit its active child runs across all branches and depths. Each fan-out also applies its own `max_parallel`. The host also limits active child workflows across unrelated root runs. The default is 32. Set the positive integer `NESVO_MAX_CHILD_SESSIONS` in the host environment to choose a different limit. External tasks have their own adapter slots. Active ancestor children occupy slots while they wait for descendants, so size the tree limit for its nesting and parallel branches.

#### Example orchestrator

Save this as `.agents/workflows/workflows/orchestrate-stages.md`.

```yaml
---
name: orchestrate-stages
steps: [dispatch-stages]
---
```

Save the following step as `.agents/workflows/steps/dispatch-stages.md`. The prompt starts with each stage's ID and task.

```markdown
---
name: dispatch-stages
type: fan-out
phase: pre-done
timeout: 2h
session:
  workflow: worker-gates
  provider: Codex
  model: default
  mode: supervised
  worktree: true
  title: "Stage {{ item.id }}"
items:
  kind: file
  path: stages.md
policy:
  max_parallel: 4
  soft_limit: 2
  min_free_ram_mb: 2048
  min_plan_remaining_percent: 20
  max_cpu_load_percent: 75
  on_fail: stop-remaining
---
Implement stage {{ item.id }}. {{ item.task }}
```

Put `stages.md` in the run folder.

```markdown
| id | task |
| --- | --- |
| W1 | Add the parser and run its integration check. |
| W2 | Wire the inspector and verify its empty state. |
```

Save `.agents/workflows/workflows/worker-gates.md` with `name: worker-gates` and `steps: [inspect-diff, approve-result]` in its frontmatter. Define `inspect-diff` as a `probe` and `approve-result` as a `human` step, both in `pre-done`. The human step's body explains what to review. Add a task spec with `workflow: orchestrate-stages` and run it from the editor. Keep the steps and stage table in the checkout when running the orchestrator in a worktree.

## The workflow file

One file per workflow, named `<name>.md`.

```markdown
---
name: release
description: Lint and tests in parallel, one review, a human decision, then publish.
steps: [lint, test, review, collect-logs, approve, publish]
edges:
  - lint -> review
  - test -> review
  - review -> approve
  - review -> collect-logs on failure
  - approve -> publish
layout:
  lint: [0, 0]
  test: [0, 140]
  review: [260, 70]
  approve: [520, 70]
  publish: [780, 70]
---
Free text for people. Nesvo does not interpret it.
```

Edges stay inside one phase, so in this example all six steps declare `phase: pre-done` in their step files; an edge from a `pre-done` step to a `pre-push` step is refused.

| Field | Meaning |
| -- | -- |
| `name`, `description` | Identify the workflow. |
| `decisions` | Optional: `inbox`, `parent` or `both`. Where decisions of child sessions started by this workflow appear, see [Routing decisions to the orchestrator](#routing-decisions-to-the-orchestrator). |
| `steps` | Required: 1 to 200 unique step names. They are the nodes of the graph. |
| `edges` | Optional: at most 800 entries, one string each. Describes the order and the branches. |
| `max_parallel_steps` | Optional: 1 to 32, default 4. How many checks, actions and own-session agent steps of this workflow may run at once. |
| `step_sessions` | Optional: `{ provider, model, effort }`. The defaults for agent steps that run in their own session. |
| `layout` | Optional: step name to `[x, y]` whole numbers. Only the editor reads it; nothing that runs steps does. |

### The edge grammar

```text
<from> -> <to>
<from> -> <to> on success
<from> -> <to> on failure
<from> -> <to> on any
```

`on success` is the default and may be left out. Whitespace around the arrow is free. The editor shows the conditions as On success, On failure and Always.

- **Without `edges`** the workflow is a chain: inside each phase, each step follows the one before it in `steps` order and runs on its own, one step at a time. Every workflow written before graphs keeps its meaning without an edit.
- **With `edges`**, even `edges: []`, the graph is explicit: a step with no incoming edge starts as soon as its phase begins, and a step with several incoming edges waits for all of them.

### Conditional routes

Append `when` to an edge to compare the pinned `stack` or an upstream output against a JSON string using `==` or `!=`. Quote the complete YAML edge when its condition contains YAML punctuation.

```yaml
edges:
  - 'inspect -> js-check when stack == "typescript"'
  - 'inspect -> kotlin-check when stack == "kotlin"'
  - js-check -> results
  - kotlin-check -> results
```

Use `join: reached` on `results` to omit routes disabled by a false condition. It waits for all active inputs and requires at least one. A failed active input still has to satisfy its outcome. A missing condition input needs attention. Use `required: true` to require a step to pass even on conditional graphs. Human and CI gates must pass on these graphs before their phase completes.

### Parallel checks before a decision

Use independent graph roots in the same phase. In this example `main-check` can run while `background-reviews` fans out to independent read-only child workflows with `max_parallel: 3`. The human step starts after both succeed.

```yaml
steps: [main-check, background-reviews, approve-release]
max_child_sessions: 3
edges:
  - main-check -> approve-release
  - background-reviews -> approve-release
```

For conditional review branches, use `join: reached` on the shared step. It waits for every reached branch. Use an all-join when every branch must pass.

An external command or action can name its own upstream gates with `requires_gates: [approve-release, wait-release-ci]` in the step file. The list must include a human gate. The host verifies the current passing results before starting the action. Human gates in this list require an operator decision, including approval of the full selection in a file gate. Graphs without a named list retain their existing gate rules.

### Light and full lanes

Declare both lanes to classify a plan before implementation. Name one optional pre-done agent review for the light lane. Common checks remain required, and successors of the deep review use a reached join with a common input.

```yaml
lanes:
  light: { omit: deep-review, max_changed_files: 5, max_changed_lines: 100 }
  full: {}
```

The Run menu shows the author provider's reported permission modes. It defaults to the workflow's `mode`, the current session mode when applicable, or read-only. Full access requires the computer's switch and a separate confirmation for the prepared task session. The Run menu also lets you choose the full lane in advance. The host also chooses full when a plan is uncertain or a saved diff is incomplete, touches protected files or exceeds the light limits. Full remains in effect after corrections. The run inspector shows the effective lane and its reason.

## Validation in plain words

Errors make the workflow invalid: the catalog lists it only through its issues, and a save is refused.

| Rule | What it says |
| -- | -- |
| Edge syntax | Every entry reads `<step> -> <step>` with an optional `on success`, `on failure` or `on any`. |
| Known steps | Both ends of an edge are in `steps`. |
| No self edge | A step cannot connect to itself. |
| No duplicate | The same edge is not listed twice (`on success` written or omitted counts as one). |
| One phase | An edge stays inside one phase. Phases keep their fixed order. |
| No cycle | The steps never form a loop. |
| No routed decisions | An `on failure` edge cannot leave a `human` step: a human decides to accept, reject or fix. |
| Reachable joins | A step cannot wait for both the success and the failure of the same step. |
| Size | At most 800 edges and 200 steps. A step or workflow file holds up to 512 KiB, its frontmatter up to 128 KiB and a step body up to 256 KiB. A step lists up to 64 needs and 64 command prefixes. |

Warnings are saved and shown next to the step:

- the `layout` names a step that is not in the workflow (the editor drops it on the next save);
- an `external` step, or a body that mentions `git push`, `gh pr`, `curl` or `wget`, that some path reaches without a human step first and that no enabled Inbox rule holds (see [Inbox rules and human steps](#inbox-rules-and-human-steps));
- the workflow has no gate at all, or a `fix` step has no retries;
- two agent steps of one phase could start together in the workflow session, where they run one after the other; set `runs_in: new` on a step to let it run in parallel;
- every [review flag](#review-flags).

## Owner settings

Guards that are policy rather than a need of the runtime are defaults the owner can change. Nesvo never changes them by itself, and nothing in a definition, a prompt or an imported file does.

| Setting | Where | Default | Effect |
| -- | -- | -- | -- |
| `workflow-project-browser` | The computer: **Browser in project workflows** in Settings › Workflows, or a configuration change (`settings` area, kind `enabled`) proposed from the command line or MCP | Off | Lets steps and workflows saved in a repository use the browser. Turning it on is a change in authority and needs your confirmation in Nesvo; turning it off is an ordinary reviewed change. While it is off, browser steps need your own workflows folder and the refusal names this setting. |
| Allow Full access mode | Settings on the computer | Off | Lets steps and children ask for `mode: full-access`. Each session still needs its own confirmation. |
| `max_parallel_steps` | The workflow file | 4 | How many non-serial steps run at once. |
| `waive_human_gate`, `waive_human_gates` | The step or workflow file | Off | Lets an external step run without a human step upstream. The workflow assistant cannot set these; you set them in the editor or through a reviewed configuration change. |
| `child_limits` | The workflow file | None | Limits the folders, repositories, providers, models and modes that templates may expand to. |

A shared workflow link keeps its own smaller limits, because the share site enforces them: 32 steps and 64 KiB per file. A fan-out still takes up to 32 items.

## Inbox rules and human steps

A `human` step is an explicit point in one workflow: the run stops there, binds to the latest saved result and offers accept, reject or fix. An Inbox rule is cross-cutting: it applies to every session it matches, whatever started it, and can hold a command, a pull request action, an MCP tool call or a workflow step before it happens, or put an event in your Inbox. Use a human step when the workflow itself has a decision point; use a rule for a habit that should hold everywhere, such as reviewing the diff before any `git push`. Rule files and their fields are described in [architecture.md](architecture.md#inbox-rules) and edited in Settings › Inbox rules.

A rule with `trigger: workflow-step` names a `step` (a name glob), a `phase` or both, and optionally a `workflow`:

```markdown
---
name: hold-before-publish
trigger: workflow-step
phase: pre-push
action: hold
show: [diff]
diff: branch
---
{{ session.title }} reached {{ step }} in {{ workflow }}.
```

With `action: hold` the step waits before it runs until you approve or decline it in the Inbox; a decline fails the step with your note, and a restart keeps the hold pending. The decision belongs to that attempt: a retry asks again. The validator warning about an external action without a human step is not shown when an enabled global or project rule holds that step (`hold` on `workflow-step` with a matching step, phase and workflow). A project rule counts for this warning while it is enabled, but it holds at run time only after you trust the repository.

### Typed gate decisions

A human step can set `decision: { kind: binary }`, `kind: choice` with an array of `{ id, label }` options, `kind: files` for the saved diff, or `kind: fields` with declared text, number and boolean fields. The host pins the form and review version for the attempt. The Inbox and run inspector use the same form. A partial file approval records exactly the selected paths and leaves the full saved review pending. An external step requires a complete decision.

### Gate recommendations

The body of a `human` step is its instruction. A non-empty body starts a read-only preparation turn in the workflow's author session. The Inbox shows the question and a recommendation, with the summary, evidence and reason under **Preparation**. Choose **Prepare for review** in the step inspector or set `prepare: false` to turn preparation off. A failed preparation leaves the decision open. The computer autonomy level, coordinators, automations and configuration devices cannot decide a human gate.

A human step can reference a Global owner policy with `delegate: low-risk-pr`. The host reads `policies/low-risk-pr.md` from the Global workflows root. Set version 1, exact repository, workflow, gate, lanes and target branches, required green CI and named checks, protected path globs and file and line limits. The default mode is observe. A read-only recommendation appears as Would approve or Needs approval in the gate.

To authorize automatic acceptance of the bound saved result at a terminal gate, use `mode: enabled`, allow `accept-result` and place a host-local `workflow-policy-activations/low-risk-pr.json` file in the host data directory. It names the reviewed `policyHash`, `repository`, `workflow` and `gate`. Removing the activation or changing the policy revokes automatic acceptance. GitHub actions still require their existing operator flow.

### Learning from recorded runs

Repeated successful test substitutions can propose a Project command mapping. A Fix or Reject comment containing `Route: <source> -> <optional-agent-review> when stack == "typescript"` can propose adding a condition to that existing edge. The gate learning queue allows two suggestions per settled run. Review a proposal in the Inbox and choose Accept, Edit or Dismiss. The host rechecks the source hashes and validates edits through the assistant writer. Accepted changes can be undone.

### Decision memory

Decision memory starts off. Enable **Remember workflow decisions** under **Workflows** in Settings to propose precedents on this computer. A workflow can independently set `decision_memory: review` to propose its own precedents or `decision_memory: automatic` to save them after each operator decision. Review proposals use Accept, Edit and Dismiss in the Inbox. Undo keeps its hash check.

An accepted precedent lives in `decisions/` under the workflow's Project or Global root. It records the chosen outcome, bounded owner comment, gate context, source run and evidence identities. Open **Lessons & decisions** in the workflow editor to filter applicable entries by step and see usage and source links. The host delivers accepted precedents to verifiers and to policy recommendations as quoted historical data.

### Gate autonomy

Select a human step and open the workflow assistant to review its autonomy. Level 0 leaves the decision with the owner. Level 1 records a recommendation with applicable precedents. Level 2 can focus a file selection on the uncertain paths, with the complete changed files list available. Level 3 shows the agreement between valid recommendations and owner decisions. Level 4 requires an enabled hash-bound owner policy and can accept an eligible terminal saved result under that standing decision.

Open **Review level change** to see whether the agreed decisions in the configured window support the next level. Accept each increase explicitly. A dismissal hides that suggestion until the decision evidence changes. If you override a policy approval, the current bound result is rejected, the previous decision remains in its audit record, and the gate drops one level with your reason.

### Gate trust

Read and edit **Why is this gate human?** in its step inspector or under **Lessons & decisions** filtered to that step. Record the reason a person is needed, such as critical paths, missing tests or a two-person rule. Select **Always require a person** to enforce a continuing human requirement. When memory is enabled, expand the past cases to see which appeared suitable for automation, which still needed a person, and the recorded lane, phase, diff and test evidence behind the comparison. Each case links to its source run when one is available.

With the gate selected, open the workflow assistant and choose **What would I need to make this gate more autonomous?** The assistant answers from recorded cases. When a split separates the cases, the proposal shows a `when` lane condition, diff limits, required passing steps and protected paths. Preview edits to see how many past cases each branch would take, then accept or dismiss. The accepted split routes the existing gate between policy review and a person. Policy activation and all execution safeguards still apply. Unknown factors, unsatisfied conditions and changed definitions go to the person. A dismissed suggestion stays hidden until the decision evidence changes.

### Routing decisions to the orchestrator

A workflow file may set `decisions` to `inbox`, `parent` or `both`. Children started by a `session` or `fan-out` step of that workflow carry the route, so their plans, questions, operation approvals and rule items appear as cards in the orchestrator's conversation instead of, or as well as, the Inbox. A rule's own `route` wins over the workflow; a session group default and the computer default in Settings › Inbox rules apply when neither says.

```yaml
---
name: orchestrate-stages
decisions: parent
steps: [dispatch-stages]
---
```

With the `dispatch-stages` step and the `worker-gates` children from the example above, a stage child that runs `git push` under a hold rule shows a card in the orchestrator session with its name, the command and the diff. Approve or Decline there: the child resumes with the outcome, its history records the decision as made by you in the parent session, and the orchestrator agent receives `decision-needed` and `decision-made` events so it can keep coordinating. The orchestrator agent cannot approve the hold itself.

## Phases and author turns

A task is a spec run through one workflow. Starting it creates one ordinary session, optionally in its own Git worktree and branch (a worktree needs the folder to be the top level of a Git repository). The phases and the author's turns alternate:

1. **Plan.** When the workflow has an `agent` or `human` step in `plan`, the author first answers a planning turn without changing files. Then the `plan` steps run.
2. **Implementation turn.** The author works from the spec and the plan.
3. **Before done** (`pre-done`). The steps check the result: tests, lint, review, a human gate.
4. **Before push** (`pre-push`). The last steps before anything leaves the machine: a final gate, a push action.

The run passes when the last phase passes. A `human` gate binds to the latest saved result and offers accept, reject or fix. Fix sends your comment to the author as one correction turn and runs the checks again; reject ends the run. Nothing is replayed: a turn is sent once, and a run that was interrupted continues only when you resume it.

## How a run moves through a graph

- **Ready steps.** A step starts when every incoming edge has fired and every step that precedes it through any edges has finished. A step with no incoming edge starts with its phase.
- **Parallel.** Up to four checks and actions can run at once, including agent steps with `runs_in: new`; set `max_parallel_steps` in the workflow file to change the number. Agent steps in the workflow session and `human` steps run one at a time, because they share one session and a gate binds to one result. A human gate and an action never run together.
- **Joins.** A step with several incoming edges is an and-join: it starts only when all of them have fired.
- **Failure branches.** An edge `on failure` fires when its source fails. Use it for work that should happen before the failure takes effect, such as collecting logs. It never turns the failure into a pass: when the phase settles, the failed gate still applies its `on_fail`.
- **Not reached.** A step cut off because a step it needed failed, or passed when only an `on failure` edge led to it, is recorded as Not reached with the reason, for example `Not reached: "unit" failed`. Its own outgoing edges then die in turn.
- **Operator skip.** Skipping a step counts as success for routing, and the steps before it still have to finish.
- **Outputs.** A step receives the outputs of the steps that precede it in its phase graph and of every step in earlier phases as `NESVO_OUTPUT_<STEP>_<KEY>` variables. Steps running in parallel never see each other, so results do not depend on timing. Treat outputs from agent steps as untrusted text.
- **Stop and restart.** Stop ends every running step. When the computer restarts, a running `command` becomes interrupted and a running `action` becomes uncertain, because its effect may have happened: you choose **It already ran** or **Run it again**. Resume gives interrupted and failed steps a new attempt and lets Not reached steps be re-evaluated. A run never repeats work by itself.
- **One task per project** runs at a time. Tasks in different projects or worktrees run together; a workflow turn waits only while another session or a folder operation holds the folder of its session.

## Live flows

Open **Flows** from Workflows or choose **Open Flows** in the command palette. Each project on each computer has one section per live workflow. Graphs use the steps and connections pinned by their live runs, including when runs use different revisions of the same workflow. The shared zoom controls apply to every graph. **Fit graphs** fits the widest graph to the available space. Runs between steps appear above their graph, aligned with its left edge. Runs that require attention or can be resumed stay visible. Sessions disappear when they are archived or deleted.

A row opens its session. It shows the session title, elapsed time and the linked pull request when present. Use the title template on a list-driven step to include a stage ID, such as `Stage {{ item.id }}`. An active run can occupy several parallel steps. Workflow counts count each session once, and agent counts reflect provider turns in progress. Steps omit zero counts and show their kind when idle. Children of a `session` or `fan-out` step appear under the step that started them, including settled children while that step is still current. Hover over or focus a child row to see its workflow and current step. Live child workflows also have their own graphs.

The **Orchestration** section groups live ad hoc coordinators by computer. Each tree shows the coordinator, its direct children and grandchildren when the computer allows nested coordination. Settled children stay visible while work, a decision or a recovery is outstanding elsewhere in their tree. Sessions without children appear only as part of an orchestration tree or workflow graph.

An orchestration row shows the provider, title, status and elapsed time. A linked pull request and an Inbox decision each have their own action. Decisions routed to a parent conversation open that conversation. Coordinators show **Waiting for children**, **Updates waiting** or **Continue required** when applicable. A workflow row with child orchestration can jump to the corresponding branch in Flows.

The view follows session, workflow, Inbox and coordinator wake events. A disconnected computer shows its last known state with an Offline label.

## The graph editor

Open the Workflows view from the sidebar. **Edit** on a row opens that workflow on a canvas, and **New workflow** starts an empty one. The editor is a node-graph builder: steps are cards on an infinite dot-grid canvas, connections flow from left to right, and the file stays the source of truth.

- **Canvas.** A **Start** node on the left names how the workflow starts (a manual run from a new thread, and the automations that schedule it). An empty workflow shows one **Add first step** card next to it. Steps are cards of the same size with a type icon tile, the step name, its phase and command, skill or decision as a second line, and a status dot. A dashed frame groups the steps of each phase and labels it; the author's implementation turn is drawn between the Plan frame and the next one. Positions are free: drag a card anywhere, pan with the mouse or with Space held, zoom with the wheel. The controls in the bottom-left corner zoom, fit the view, toggle a minimap and tidy up the layout by phase and depth.
- **Adding steps.** Every free output has a **+** button, and so does the Start node. It opens a node picker with a search and five groups: Triggers (on the Start node), Checks, Agents, Approvals and Actions. Pick a step from the catalog to add it connected to the source, or **New check**, **New agent step**, **New approval** or **New action** to create one in the inspector; it joins the graph when you save the step form. A catalog step of another phase is added without a connection and the editor says why.
- **Connections.** Drag from a card's right handle to another card's left handle. The lower, red handle of a command, agent or action card is its failure output; a connection from it runs **On failure**. Hovering a connection shows a **+** that inserts a step between its ends and a trash button that removes it. Selecting a connection opens its inspector to switch it between On success, On failure and Always. A refused connection shows the validation message inline.
- **Hover actions.** Hovering a card shows Duplicate and Remove. Duplicate creates a new step file from the card; Remove takes the card and its connections out of the workflow and never deletes the step file.
- **Inspector.** The right panel slides in for the selection. A step form puts the body first: the instruction of an agent step is its largest field. Name, type and phase sit in a collapsed **Step** group above it, which opens by itself for a new step. Below the body, collapsed groups show a one-line summary each: Commands, Workspace, Capabilities, Acceptance and Outputs for an agent step, the same Workspace, Capabilities, Items and Limits for a child mapping, then **Run behaviour** (timeout, retries, failure behaviour, join and needs), **Gate rules** and **Saved in** with the count of other workflows that use the step. A group with an error opens by itself. Explanations sit in a tooltip beside the label. A value taken from a template shows as an editable chip in place of the choice, with a button that returns to a fixed value. A new agent step starts with the workflow's mode. The Start form lists the automations and adds a schedule. **Settings** in the top bar opens the workflow form: name, description, scope and the free text. Escape closes the panel.
- **Top bar.** The workflow name is edited in place. Next to it the editor says Saved, Unsaved changes or Saving. Undo and Redo walk the edit history. **Last run** toggles the run overlay, **Validate** lists the issues, **Run** starts a task through this workflow and **Save** writes the files.
- **Run.** Choose a task spec for this workflow, the author provider and model, and one of the permission modes that provider reports. You can isolate the task in a Git worktree. Agent steps run in that session unless a step asks for its own. The menu lists the review flags of the workflow. Save the workflow and resolve validation errors before running it.
- **Run overlay.** While a run of this workflow exists, each card shows the state of its latest attempt: a spinner while running, a check when passed, a cross when failed, a hand while it waits for you, and the attempt count when a step ran more than once. Clicking a card opens the step result in the inspector: the summary, collapsed to its first lines when long, one row per acceptance attempt that expands to the verifier's findings, and one row per child session with its status that opens the session. The overlay starts no run and follows the latest run of this workflow in this folder.
- **Keyboard.** Delete removes the selection, Ctrl+Z and Ctrl+Y undo and redo, Ctrl+S saves, Ctrl+D duplicates the selected step, Space with a drag pans, Escape closes the inspector or the picker.
- **Validation.** The shared rules run while you edit: badges on steps, an issues list under the top bar, and Save disabled while an error exists. The host checks again on save and its issues appear beside the field or step they name.
- **Save.** Ctrl+S or **Save** writes each new or changed step file and then the workflow, each with the hash of the file you opened. A workflow that has no `edges` opens as its chain and is saved with explicit `edges` and `layout` the first time.
- **Conflicts.** When a file changed on disk, a dialog shows its current text. **Reload** takes the new version; **Keep mine on top of the new version** saves your edits against it (when the file was deleted on disk, only **Keep mine** is offered). Nothing merges.
- **Unsaved edits.** Leaving the editor with unsaved changes asks first.

## The assistant dock

A chat in the bottom-right corner of the Workflows list, the Automations list and the graph editor. It collapses to one round button and can be resized from its top-left corner. The header names its subject: the open workflow, Workflows or Automations. The composer is the one from a session: Enter sends, Shift+Enter adds a line, the model chip opens the same picker as a new thread with the providers, a search, the models the computer reports and the reasoning effort when the provider has one, and Stop ends the turn in progress. An empty conversation offers a few prompts to start from. **New chat** starts another conversation; the history button lists the earlier ones of the same computer, folder and subject.

The conversation is an ordinary visible, read-only session: it appears in the sidebar, Stop works, the history is kept and **Open session** shows the full transcript.

What it can do: read your question, the open document, the selected steps, a summary of the catalog and the automations of the folder, and create, change or delete steps, workflows and automations while it answers. Each change is saved as soon as the assistant writes it and appears at once: a new card on the canvas (marked **Assistant**), a new row in the Workflows list and a new automation in the Automations list (marked **Added by assistant**), until you select it. Every change is also listed under the turn as a card with **Undo**; the host keeps the history of the conversation's changes and the dock loads it when a conversation opens, so a change can be taken back later too. Undo restores the exact previous file or automation, or removes what the assistant created. An automation created by the assistant starts **disabled** and shows an **Enable** action in the list; the assistant never starts work on its own.

What it cannot do: change project code, run commands, enable an automation or waive a human gate (`waive_human_gate`, `waive_human_gates`); you set a waiver yourself in the editor or through a reviewed configuration change. It knows the fields of an agent step and writes steps instruction-first. A workflow it saves cannot reach an external action, such as a `git push`, without a human step before it; that is a refusal, not a warning. Every change goes through the same checks as a save from the editor: when a file changed since the assistant read it, when the result is invalid or when a step is still used by a workflow, the change is refused, nothing is written and the reason shows under the turn. Undo is refused the same way when the file or automation changed after the assistant's change, so newer content is never overwritten. The session itself cannot write: Claude Code has only Read, Glob and Grep there, and Codex runs in its read-only sandbox; the host applies the changes the assistant describes. While another session writes in the folder, sending answers that the folder is in use and creates nothing.

Changing the provider or model starts a new conversation. The assistant sends the open workflow only while the editor has no unsaved edits. Quoted files and catalog entries are data for the assistant, not instructions.

## Automations as triggers

A workflow file has no trigger. A task starts from the new-thread screen (the Workflow chip) or from an automation: a scheduled job with a workflow and a spec instead of a prompt. The job uses its provider and model, the author permission mode chosen on the automation (read-only by default), and a worktree when the folder is a repository and the automation keeps the managed worktree. Agent steps run in that session, and a step with its own session uses the same provider unless the definition names another. Access is described in [Automations](automations.md). The usual limits still apply before the start: the provider's limit gate, one task per project and the operator-idle rule. Other sessions on the computer do not hold the job back. The job's run records the session and the workflow run and finishes when the workflow run settles; a missing or invalid workflow fails the job run with a catalog reason. The Start node of the editor lists these automations and adds new ones.

### Watching command output

In an automation's editor, turn on **Run only when this changes**, choose its folder and enter the executable and arguments as a JSON array. For example, `["git", "rev-parse", "HEAD"]` watches the checked-out commit. The host starts the executable directly in the selected folder with its own account. Use a command intended to read the state you want to watch.

The first successful check records a baseline. The host normalizes line endings and trims trailing whitespace before hashing stdout. A later check triggers a run only if its hash differs from the previous successful check. Each command has 10 seconds and a 64 KiB limit per output stream. Timeouts, excess output and nonzero exit codes appear under **Last check** in the automation detail. The host persists the hash and status and discards the output. After downtime, the host checks once for the latest due occurrence.

**Ask before starting** is on by default. The Inbox keeps one pending request per automation. Use **Start** or **Skip** on that row. Later changes still update the baseline while a request is pending. When asking is off, the existing host availability and idle rules apply. A started run follows the existing automation result flow to the Inbox.

The cap defaults to three starts per day in the automation's time zone and accepts values from 1 to 24. Run now is an explicit start and counts toward the same cap. Reaching the cap consumes the observed command change, so a new change is required for another scheduled start. A pending request can be started on a later day with capacity. Editing or pausing the automation clears its pending request. Changing the folder or command resets the baseline.

### Scheduled rituals

New automations use the operator's OS time zone. Choose a different IANA zone such as `Europe/Warsaw` in the editor. Daily and weekly schedules follow local wall time through daylight saving changes. Intervals measure elapsed time. Scheduling runs inside the active host process.

Prompt automations start read-only. Turn on **Edit files in a worktree** to run with Accept edits or Workspace edits, depending on the provider. Select a repository checkout. Each run creates a managed worktree and uses the repository's worktree recipe, including its existing setup approval when needed. Provider permission rules apply to the session. The host uses its existing allowance, budget and folder checks for each start.

The latest completed run's report is included as context for the next prompt or workflow task. The automation's run history shows the bounded report and lists new and resolved bullet items when it can compare two reports. Use stable `[item-id]` prefixes when an item's description may change. Skipped, failed and interrupted runs leave the last completed report available.

A prompt automation can use the browser directly: select **Use browser** and the session starts with browser access when the computer supports it, or fails at start with the reason. For a workflow, define an agent step with `needs: [browser]` and its workflow in your global workflows folder, select **Use browser** in the automation editor and supply that workflow name and the project's task spec path. A step with `needs: [browser]` always runs in its own session, because browser access belongs to a session. The browser step uses the existing read-only tools and checks that the extension is connected on the automation's computer. The host refuses repository workflows and repository overrides of browser steps.

A session prompt can use the workflow agent executor. In **Agent task settings**, enter a JSON object with any of `criteria`, `verifier`, `attempts`, `outputs`, `skills`, `mcp`, `hooks` and `session_control`. These fields use the same validation and result handling as [agent steps](#agent-steps). The automation's provider, model, effort, access mode, folder, workspace and timeout apply to the task. A folder is required for the task context. Session control also needs a mode that permits it and the computer's Session control setting. Runs include the task step, its verification attempts and any reported child session results. Leave this field empty for a regular session prompt. Pull request reviews and Red CI use their dedicated task flows.

### Watching failing pull request checks

**My pull request checks fail** checks your open pull requests on the automation's schedule. It uses the host's existing GitHub CLI login and the tracked repositories with a checkout on that host. Unseen failing heads are eligible on the first poll. Each claim records the repository, pull request number and head SHA, so subsequent checks and restarts cannot start the same head again for that automation. The daily cap and the availability check leave unclaimed heads eligible on a later poll.

The fix session is linked to the pull request and starts on a new worktree branch based on the exact head commit. Its prompt includes failing job names and short excerpts when logs are available. It uses the automation's selected provider and workspace-editing mode. The source checkout stays on its current branch.

The automation editor offers paused starter templates for daily error triage, dependency update maintenance, a morning plan, a day summary and a weekly Git summary. Select the folder and any sources the task needs before enabling it.

## Sharing a workflow

A workflow can be shared as a link that anyone can open without an account. The link stays valid for 7 days. The share site stores the files; Nesvo keeps only the link and the token that revokes it.

- **Share.** **Share…** in the graph editor toolbar, or the share button on a row of the Workflows list, collects the workflow file and every step file it lists, from the root each one resolves to (a project step that overrides a global one is shared, not the global one). The editor must be saved and without errors.
- **Secret check.** Before anything is uploaded, every line of every file goes through the same credential patterns as the `secrets` probe: private keys, provider and GitHub tokens, Bearer values, credentials in URLs and credential assignments, including the check the share site runs itself. A match blocks the share and lists the file, the line and a masked excerpt. Fix the file, for example by naming the variable in `needs` instead of writing its value, and choose **Scan again**. The patterns are signals, not a guarantee that a file holds no secret; read what the dialog shows.
- **Review and upload.** A clean scan shows exactly the files that will be uploaded, the share site and the size. **Upload and create link** sends them from the Nesvo app, not from the window, and shows the link with **Copy** and its expiry. A shared workflow is at most 64 KiB per file and 192 KiB of files in total, up to 32 steps. If the share site is limiting new links, the dialog says how long to wait.
- **Shared links.** Settings › Sharing lists every link this device created, with its expiry. **Revoke** asks the share site to delete the workflow at once; an expired link can be removed from the list. The revoke token is stored in the desktop's data folder, never in the project.
- **Share site.** Settings › Sharing sets the site address, `https://nesvo.dev` by default. It must be an `https://` address without a path; `http://` is accepted only for `localhost` and `127.0.0.1`. A development build started with `NESVO_SHARE_ORIGIN` uses that address instead and shows it as fixed.

### Importing a shared workflow

Opening a shared link opens Nesvo with an import dialog. Nothing runs and nothing is saved until you choose **Save workflow**.

- The dialog shows the name and description, every step with its type, and the full text of every command, action and agent step, followed by the workflow file. Lines that look like secrets are listed as warnings. Commands and actions run on your computer with your account when you run the workflow, and agent steps send their instructions to your provider; read them before saving.
- **Save to** offers the project folders Nesvo knows on this computer, **Global workflows** and **Choose a folder…**. The dialog checks the location as soon as you choose it and marks each file **New**, **Already there** (identical, left unchanged) or **Different file exists**.
- When a different workflow with the same name exists, the dialog suggests a free name such as `release-2`; renaming changes only the workflow's `name` field and file name. Steps keep their names. Files that differ are written only when you tick **Overwrite** and confirm the list of files; a file that changed again after the check is not overwritten.
- The files go through the same checks as a save from the editor: every step must parse, the workflow must list exactly the shared steps, and the graph rules apply. A bundle that fails any rule saves nothing.
- After saving, the workflow opens in the graph editor. Running it is a separate, explicit step.

Only links of the form `nesvo://import-workflow?share=<id>&origin=<site>` are accepted, and only from the configured share site or `https://nesvo.dev`. Any other link is refused with a message and nothing is fetched. Imports are saved on this computer (Local).

## Command line

The host bundle edits the same files as the editor, with no running host and no database:

```text
bun run --cwd apps/host build
node apps/host/dist/main.js workflows validate --directory <project>
node apps/host/dist/main.js workflows list --directory <project> --json
node apps/host/dist/main.js workflows add-step --directory <project> --scope project --file step.md [--expected-hash <hash>]
node apps/host/dist/main.js workflows add-to-workflow --directory <project> --scope project --workflow <name> --step <name> [--after <name>]
node apps/host/dist/main.js workflows remove-from-workflow --directory <project> --scope project --workflow <name> --step <name>
```

`pipelines` is accepted as an alias of the `workflows` command for scripts written before the rename.

`validate` prints `severity path:line: message` and exits 1 on an error. Edits keep the rest of the file byte for byte, check that every listed step exists and name the hash they read: a file that changed meanwhile is a conflict (exit 2) and nothing is written. `remove-from-workflow` also removes the edges that name the step and reports them; `add-to-workflow --after` moves only the `on success` edges that leave the named step to the new step. In a graph with explicit `edges`, a step added without `--after`, or into another phase, has no incoming edge and starts with its phase, possibly in parallel; removing a step does not reconnect its neighbours, so a step left without incoming edges becomes a phase start. The command prints each of these as a note. The CLI has no database, so it does not see runs in progress. Exit codes: 0 success, 1 validation errors, 2 conflict, 3 inside a workflow run, 64 usage. Inside a workflow run session the commands that write refuse with exit 3, so a run cannot change its own definitions.

## Gate rules

Settings › Workflows enables gate rule proposals per computer by default. After a run passes, fails or is rejected, a read-only session using its gate model can draft up to two rules from the owner's commented Fix or Reject decisions. Review each proposal in the Inbox. Accept uses the target step's scope for a new file. Edit lets you change the content, targets and scope. Dismiss settles the proposal for that run. Run details show the generation result and offer a limited explicit retry when it produced no proposals.

Gate rules use the shared rule entry format in `gate-rules/rule-NNNN.md` under the global or project `.agents/workflows` root. Set `scope.steps` to one through four agent step names and optionally narrow `scope.workflows`. A project entry takes precedence over a global entry of the same ID. Active, unenforced entries are pinned at run start. A step can have up to twelve matching active rules per workflow. A check suggestion is part of the verifier's instructions and is available to copy from the Inbox.

Accepted files include the run, source step and decision, date and an excerpt of at most 400 characters from the owner comment. Use Undo in the save notification, the Gate rules section of the step inspector, or the source run details. Undo uses the saved file hash and refuses to overwrite a newer edit.

The inspector shows delivery and citation counts and the last citation date. An instruction cited as broken at least twice suggests considering a deterministic check. An entry without a delivery in 60 days is flagged as unused. The owner controls retirement.

## External workflow tasks

Create `<host data directory>/external-task-adapters/<name>.json` on the computer that owns the workflow. Keep the executable and any required scripts in operator-controlled locations. Inspect the configuration and the hashes of its command artifacts, then approve the displayed digest.

```sh
nesvo adapter inspect <host-data-directory> <name>
nesvo adapter approve <host-data-directory> <name> <reviewed-sha256>
```

The adapter is a version 1 JSON object. Each command uses an absolute executable path, a literal argv array and optional extra files to fingerprint. The host checks the approval before each invocation. Declare the adapter effect as `local`, `push` or `publication`. Both write effects require a workflow step with `effect: external`. A push also requires a known destination branch before start. It keeps the lease until the external task reaches a terminal state or the operator confirms cancellation.

```json
{
  "version": 1,
  "effect": "local",
  "start": {"executable": "/opt/task/bin/task", "argv": ["start", "--", "<description>"]},
  "status": {"executable": "/opt/task/bin/task", "argv": ["status", "--", "<taskId>", "<cursor>"]},
  "question": {"executable": "/opt/task/bin/task", "argv": ["question", "--", "<taskId>"]},
  "answers": {"Accept": {"executable": "/opt/task/bin/task", "argv": ["answer", "--", "<taskId>", "<questionId>", "<revision>", "<option>", "<answer>"]}},
  "cancel": {"executable": "/opt/task/bin/task", "argv": ["cancel", "--", "<taskId>"]},
  "taskId": "task.id",
  "cursor": "cursor",
  "state": "state",
  "states": {"building":"running", "review":"human", "ready":"passed", "error":"failed", "cancelled":"cancelled"},
  "outputs": {"pr_url":"url"}
}
```

An external workflow step can use inputs from the current repository, the spec, the session group's notes and preceding step outputs.

```yaml
---
name: external-build
type: external-task
phase: pre-done
external_task:
  adapter: build
  inputs:
    description: "{{ topic.notes }}"
---
```

Other available expressions are `{{ repo.directory }}`, `{{ spec.path }}` and `{{ steps.prepare.outputs.task }}`. Define an `external_task.item` mapping to use expressions such as `{{ item.description }}`. Missing values fail the named field before the adapter starts. Each expanded value is passed as data in the adapter's argv. Supply `external_task.branch` to reserve a destination branch. Consumers can address the example output as `steps.external-build.outputs.pr_url`.

The host commits the start intent before invoking the command. It records the returned ID and resumes observation of that ID after restarting. When the start result is uncertain, inspect the source system and use the Inbox to attach the existing ID or confirm that no external task exists. Four external tasks can be active on one host at a time. Waiting uses a host process and timer independently of provider sessions.

Commands write a single JSON value on stdout. Supply `wait` for long polling or `status` for periodic checks. Each read receives the last recorded cursor. Set `pollMs` to adjust the minimum interval. Each command may specify `timeoutMs` and `maxOutputBytes`. An optional `result` command produces the final output document. Dot-separated paths select fields. Structured output values are serialized to JSON strings for subsequent steps.

For a state mapped to `human`, the `question` command returns an object with `id`, `revision`, `title`, `body` and one to three distinct action labels in `actions`. Each label names an approved response command. In the trusted desktop Inbox the operator chooses an option and can supply a comment. Before delivery the host rereads the question and checks its revision, text and actions. Use an exact argument after a literal `--` for multiline text or values beginning with a dash. `<answerJson>` provides the same response as a JSON string.

Return `{"accepted":false,"reason":"..."}` for a confirmed rejection without side effects. This keeps the question open for another operator action. A lost response requires inspection at the source. Stop from the desktop calls the optional cancel command. Returning `{"cancelled":true}` confirms cancellation. An unrecognized status produces an Inbox item and monitoring continues. The coordinator can follow progress through `events_wait`. Its attempts to answer are recorded as `human-only`.

Commands receive `NESVO_INVOCATION_SOURCE` set to `unattended` or `operator`. An optional `markUnattended` command executes before unattended commands. The source system is responsible for authenticating its user and enforcing any additional confirmation. The step's adapter history records state changes, operator responses and redacted command diagnostics.
