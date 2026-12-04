# Automations: access, approval and agent configuration

An automation is a scheduled job owned by the computer that stores it. This page covers what an automation may do while it runs, how the owner approves that, and how an agent configures it through the command line tool and the MCP tools. Scheduling, change triggers and reports are described in [the roadmap](roadmap.md#r5-automations-and-workflows); workflow automations in [Workflows](workflows.md).

## What an automation declares

| Setting | Values | Default |
| --- | --- | --- |
| Permission mode (`mode`) | Every mode the installed provider reports: `read-only`, `accept-edits`, `auto` and `full-access` for Claude Code; `read-only`, `supervised` and `full-access` for Codex | `read-only` |
| Workspace (`workspace`) | `worktree` (a managed worktree from the checked-out commit), `repository` (the folder itself), `self-managed` (starts in the folder; the task creates its own worktree and Nesvo does not manage or remove it) | `worktree` |
| Allow rules (`rules`) | `Bash(prefix *)`, `Edit(./glob)`, `Write(./glob)`, `WebFetch(domain:host)` and, from an Always allow answer, `server:tool` for an MCP server | none |
| Git choices (`permissions`) | `pushBranches`, `forcePush`, `pushDefaultBranch`, `anyGitCommand` | all off |
| Overlapping runs of the same automation (`concurrency`) | `skip` (record a skipped run and leave a note in the Inbox) or `queue` (wait for the previous run) | `skip` |

The same `mode` field is the author mode of a workflow automation. The offered modes come from the host capability report; the desktop never lists a mode the provider did not report.

In `supervised` and `accept-edits` an automation has the shell like any other session, and every call the CLI asks about is decided by the host against the rules; `supervised` also asks before edits. In `auto` Claude Code's own review decides routine calls and `git push` is always sent to the host. In `full-access` nothing is asked and rules are not used.

## How a call is decided

1. A `git push` needs **Can push branches**. A force push also needs **Can force push**, and a push that can reach the default branch also needs **Can push to the default branch**. The destination is read from the refspec and the local configuration, without contacting the remote. The default branch is the one the remote's `HEAD` named when the run started, plus `main` and `master`. A push to a remote without a recorded default branch, with remapping configuration, with unknown options, or to a remote whose address changed during the run counts as a push to the default branch.
2. Every part of a chained command must match a rule. A Git command whose subcommand is not a known built-in, an alias, a `git config` write and a `git remote` change need **Any Git command**. They can reach a remote or run another program without being a `git push`, so with that choice on Nesvo no longer checks where they push; force push and default-branch push keep their own choices for `git push` itself. Git run through a package manager (`npm exec git …`) or inside a package script is checked the same way as a direct call.
3. The exclusions for saved rules stay in force: privilege changes, destructive commands, uploads, shell expansion and paths outside the automation folder are not matched.
4. A call that is not allowed waits as an Inbox item that names the setting or rule that would allow it, with **Allow once**, **Always allow** and **Deny**. Always allow turns on the named choice and saves the rule through the same validation as the editor. An unanswered call is denied after five minutes with the same explanation.

## Shell deny rules

A deny rule for the shell (`Bash(…)`) refuses a call only when Nesvo cannot rule out that the call runs a command the rule matches. The rule's first word is its program and the remaining words, with `*` removed, are its stems (`git push --force*` has the program `git` and the stems `push` and `--force`; a rule that starts with `*` has no program and matches any command that contains all stems). Nesvo reads the call with a conservative shell scanner and refuses it when any of these holds:

1. The call cannot be scanned: unbalanced quotes or substitutions, control characters, more than 8192 characters or more than four levels of nesting.
2. A command name is not literal: a variable, a substitution or a glob in command position.
3. A command runs the rule's program (by file name, so `/usr/bin/git` counts) with any variable, substitution or glob among its arguments, or with arguments that contain every stem. Options before the subcommand do not hide it: `git -c alias.p="push --force" p` is refused. For a `git` rule, a Git call that defines or uses an alias, writes Git configuration or names a subcommand that is not a known built-in also counts.
4. A command passes text to something Nesvo does not read: `source`, `.`, `xargs`, `parallel`, `alias`, `unalias`, `trap`, a shell without `-c` (a script file or standard input), an interpreter, including the Open Scripting Architecture tools on macOS, with inline code (`node -e`, `python -c`, `perl -e` and similar) or one that reads its program from standard input: a pipe, an input redirection, a here-document, a here-string, `-`, `/dev/stdin`, `/dev/fd/…`, a pipe anywhere earlier in the call, or no program argument other than `--version` or `--help`, `awk` with `system`, a pipe or a non-literal argument, and package managers (`npm`, `pnpm`, `yarn`, `bun`, `npx`, `deno` and similar), whose scripts are not read here.
5. A command runner (`env`, `command`, `exec`, `nohup`, `nice`, `time`, `timeout`, `sudo`, `watch` and similar, or `find -exec`) gets a non-literal argument.
6. Any command's literal arguments name the rule's program and contain every stem, for example `timeout 5 git push --force` or an `awk` program that calls `system("git push --force")`.

The body of a function, loop or condition, the script of `sh -c`, `bash -c` and similar, the arguments of `eval`, command substitutions (`$(…)` and backticks) and process substitutions are scanned with the same rules. No other call is refused by the rule: `R=x; gh pr list -R $R; echo ---` and `which gh` pass a `git push --force*` rule, because none of their parts can produce `git push --force`. A call the analyzer can verify completely is also matched part by part against the rule's own pattern, as before. Programs that run commands from their own files or configuration (a script, a Makefile, a tool's own aliases, an alias already defined in your shell) are outside the text and are not inspected; the Git choices above still decide every `git push` that Nesvo sees.

A refusal names the rule and says what to do: split the command so each part can be checked, or remove the rule when another setting already covers it. A rule that refuses force pushes while **Can force push** is off adds nothing, because that choice already refuses them; the editor, the setup profile review and `nesvo profile validate` say so next to the rule.

### Deny rules in Auto mode

In `auto` a shell deny rule makes Claude Code send every shell call to Nesvo instead of deciding it with its own review. Nesvo then allows a call by itself when the call cannot match a deny rule or reach `git push`, runs only programs from a fixed list of tools that read or inspect text and files and cannot run other programs or write files (`ls`, `cat`, `head`, `grep`, `find` without actions such as `-exec` or `-delete`, `jq`, `cut`, `diff`, `which`, `echo` and similar, never by path) and the GitHub CLI only for `list`, `view`, `status`, `diff` and `checks`, `search`, `status` and `gh api` with output options only (`--jq`, `--paginate`, `--template` and similar); Git is not on the list because repository configuration can make even its read commands run programs. The call must also set no variable that is already in the environment or changes how programs run (`PATH`, `GIT_*`, `LD_*` and similar), use no substitution, here-document or background job, and pass the same exclusions as a saved rule. A variable is replaced with the value of an unconditional `NAME=value` assignment that stands alone earlier in the same call, ended by `;` or a new line, and a variable that is appended to, indexed, assigned in a pipeline, list or subshell or set by `printf -v` is not resolved, so `R=x; gh pr list -R $R` is checked as `gh pr list -R x`; any other variable or glob is accepted only as an argument of a tool that reads no files, such as `echo`, `which` or `date`. Calls with subshells or `case` branches are never routine. Function definitions are never routine. Run history counts these calls under **Routine shell call in Auto mode**. Every other call follows the rules above.

Choosing `queue` also allows scheduled starts while the operator is active. Folder locks and run limits still apply.

Settings › About sets the minimum free space on the volumes used for host data, temporary files and the workspace. Each computer starts at 5 GB, and 0 disables the check. Waiting work rechecks the current threshold without a restart. A scheduled start waits up to its configured timeout and reports the shortfall in run history. Interactive session creation reports the shortfall in the Inbox and waits up to 120 seconds. Set `NESVO_SESSION_DISK_WAIT_SECONDS` to a value from 0 to 300 to change that wait. A workflow step waits until its deadline, then reports a blocked result if space is still insufficient.

Run history shows the approved definition, the mode and workspace, each rule with its number of uses, the Git choices the run relied on, and every refused or allowed call.

## Approval

Saving an automation in the desktop editor approves that exact definition. The approval is a hash over the task (prompt or skill, provider, model, effort and mode), workspace, folder, rules, push choices, overlap setting, workflow and triggers. Name, schedule, time zone, time limit and the Active switch are not part of it.

A definition that carries access beyond read-only and changes any other way is withheld: it does not run, the run records the reason, and the Inbox offers **Approve**. A change the owner confirms through the change service, and a profile entry the owner accepts in the setup review, are approved by that confirmation. Read-only definitions without rules need no approval.

Full access needs **Settings › Permissions › Allow Full access mode** on that computer. While it is off the editor shows the option disabled with that setting, and the command line and MCP tools return the same message. Turning the switch off withholds every Full access automation until it is approved again.

## Skills in the routine text

A routine whose text starts with `/name` runs the library skill with that exact name through the validated path (native skill input for Codex, a hashed instruction snapshot for Claude Code). This works in every mode, including read-only. A name that matches several skills, a disabled or incompatible skill, and a name that is neither a skill nor a native Claude Code command stop the run with the reason and the action that fixes it. Nothing is sent as plain text instead. A skill chosen with `/` in the editor additionally pins its content hash.

## Configuring automations from the command line and MCP

Every setting above is a typed target of the change service. `nesvo config` and the MCP tools `config_list`, `config_get`, `config_propose`, `config_apply` and `config_status` use the same validation, preview, receipt, history and Undo as the desktop. A device needs a grant for the area it reads or proposes in.

| Area | Target | What it changes |
| --- | --- | --- |
| `automations` | automation ID | The whole definition: create, update (including Active), delete |
| `automation-authority` | automation ID | Only `mode`, `workspace`, `rules` and `permissions`, and the approval of a withheld definition (`approved: true`) |
| `authority` | `full-access-switch/<computer ID>` | The Full access switch of the computer |
| `authority` | `claude-allow-rule/<request ID>` | Always allow for a pending call; use the scope `automation` for a call made by an automation run |

A change that adds or widens access is classified as an authority change. By default it is a proposal that the owner confirms in the desktop.

```sh
nesvo config list automations
nesvo config get automations <id>
nesvo config propose automations <id> --op create --action-id <uuid> --base absent --input-file automation.json
nesvo config get automation-authority <id>
nesvo config propose automation-authority <id> --op update --action-id <uuid> --base <revision> --input-file access.json
nesvo config propose authority full-access-switch/<computer id> --op update --action-id <uuid> --base <revision> --input-file switch.json
nesvo config status <action id>
```

`automation.json` holds `{ "kind": "automations", "value": { … } }` with the fields of the table above next to `name`, `prompt`, `directory`, `provider`, `model`, `effort`, `schedule`, `timeZone`, `active`, `timeoutMinutes` and `workflow`. `access.json` holds `{ "kind": "automation-authority", "value": { "mode", "workspace", "rules", "permissions", "approved": true } }`. `switch.json` holds `{ "kind": "authority", "value": { "kind": "full-access-switch", "enabled": true } }`.

| Setting | Desktop | Command line | MCP |
| --- | --- | --- | --- |
| Create, edit, delete | Automation editor | `config propose automations` | `config_propose` |
| Enable, pause | Active switch | `config propose automations` with `active` | `config_propose` |
| Permission mode, author mode | Editor, graph editor schedule form | `automations` or `automation-authority` | `config_propose` |
| Workspace | Editor | `automations` or `automation-authority` | `config_propose` |
| Allow rules | Editor | `automations` or `automation-authority` | `config_propose` |
| Git choices (push, force, default branch, any Git command) | Editor | `automations` or `automation-authority` | `config_propose` |
| Overlapping runs | Editor | `automations` | `config_propose` |
| Approve a withheld definition | Inbox, automation details | `automation-authority` with `approved: true` | `config_propose` |
| Always allow for a pending call | Inbox | `authority claude-allow-rule/<request ID>` | `config_propose` |
| Full access switch | Settings › Permissions | `authority full-access-switch/<computer ID>` | `config_propose` |
| Read the current configuration | Automations view | `config list`, `config get` | `config_list`, `config_get` |

Always allow proposed from the command line or MCP is confirmed in the desktop on the pending Inbox item.

## Setup profile

An automation entry of the setup profile may declare `mode`, `workspace`, `rules` and `permissions`. They are part of the verified digest of the entry and appear on its review card, so they stay withheld until the owner accepts the entry on that computer.

## Decision seam

Every owner decision of this feature passes through `resolveAutomationDecision` in `apps/host/src/scheduled-jobs/decisions.ts`. It receives the category (`definition-approval`, `full-access`, `tool-call`, `concurrent-run`), the automation and folder, and a risk level, and returns `ask`. When it returns `allow`, the host approves the definition hash, applies Always allow or queues the run by itself and records the answer as decided by the owner's setting.

## Where the task fields live

The task fields (prompt, skill, provider, model, effort and mode) are stored together as the `task` object of the automation record and are hashed as one object, so a later task specification can replace or extend that object without a data migration.
