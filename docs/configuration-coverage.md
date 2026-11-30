# Configuration coverage

D99 requires every owner-facing setting and configuration object to be reachable from the desktop, the `nesvo` CLI and the MCP tools through the D85 change service. This page is the reference. A new setting is complete only when it is listed here with its area and covered by both clients.

`nesvo config features --json` and the `features_list` MCP tool list the [feature areas](feature-maturity.md) and their maturity. Results of an experimental area carry an `experimental` field.

`nesvo config coverage --json` prints the areas the change service registers and the commands that serve them. The host test `apps/host/tests/configuration-grants.test.mjs` fails when a registered area has no entry in that list, when an MCP tool named there is missing from `tools/list`, or when a CLI command named there is missing from `nesvo --help`.

How to read the table:

- **Owner** is where the value lives. Local profile values belong to the Local desktop. Host values belong to the selected computer.
- **CLI** means `nesvo config list|get` for reading and `nesvo config propose|apply|undo` for changing. **MCP** means `config_list`, `config_get`, `config_propose`, `config_apply` and `config_undo`.
- **Area** is the grant area and the target. Targets are written as `area/key`, `area/<id>` or `area/<subject>/<id>`.
- Every change records a receipt and a history entry with its source device. Changes in the `operations` area name the inverse action instead of offering Undo.

## Settings that exist today

| Setting                                                                   | Owner         | Desktop          | CLI read | CLI write             | MCP read | MCP write      | Area                                                                       |
| ------------------------------------------------------------------------- | ------------- | ---------------- | -------- | --------------------- | -------- | -------------- | -------------------------------------------------------------------------- |
| Color scheme                                                              | Local profile | Appearance       | Yes      | Yes                   | Yes      | Yes            | `appearance/color-scheme` (direct)                                         |
| Interface size                                                            | Local profile | Appearance       | Yes      | Yes                   | Yes      | Yes            | `appearance/interface-size` (direct)                                       |
| Notifications                                                             | Local profile | Notifications    | Yes      | Yes                   | Yes      | Yes            | `settings/notifications` (direct)                                          |
| Show running apps | Local profile | General | Yes | Yes | Yes | Yes | `settings/running-apps` (direct) |
| Show experimental features | Local profile | Features | Yes | Yes | Yes | Yes | `settings/experimental-features` (direct) |
| Phone access allowed | Local | General › Restrictions | Yes | Yes | Yes | Yes | `phone-access-allowed/value` |
| Remote computers allowed | Local | General › Restrictions | Yes | Yes | Yes | Yes | `remote-computers-allowed/value` |
| Notification content | Local | General › Restrictions | Yes | Yes | Yes | Yes | `notification-content/value` |
| Auto mode available | Host | General › Restrictions | Yes | Yes | Yes | Yes | `auto-mode-available/value` |
| Full access mode available | Host | General › Restrictions | Yes | Yes | Yes | Yes | `full-permission-mode-available/value` |
| Verify branch leases | Host | General › Restrictions | Yes | Yes | Yes | Yes | `verify-branch-leases/value` |
| Require declared limits for templated values | Host | General › Restrictions | Yes | Yes | Yes | Yes | `require-template-limits/value` |
| Keep running in the background                                            | Local profile | General          | Yes      | Yes                   | Yes      | Yes            | `settings/keep-running`                                                    |
| Automatic update downloads                                                | Local profile | About            | Yes      | Yes                   | Yes      | Yes            | `settings/automatic-updates`                                               |
| New-session defaults                                                      | Local profile | Defaults         | Yes      | Yes                   | Yes      | Yes            | `defaults/new-session`                                                     |
| Default session folder                                                    | Host          | Defaults         | Yes      | Yes                   | Yes      | Yes            | `defaults/folder`                                                          |
| Inbox routing                                                             | Host          | Inbox rules      | Yes      | Yes                   | Yes      | Yes            | `settings/inbox-routing`                                                   |
| Inbox rules                                                               | Host files    | Inbox rules      | Yes      | Yes                   | Yes      | Yes            | `inbox-rules/<name>`                                                       |
| Workflow learning                                                         | Host          | Workflows        | Yes      | Yes                   | Yes      | Yes            | `settings/workflow-learning`                                               |
| Browser in project workflows                                             | Host          | Workflows        | Yes      | Yes                   | Yes      | Yes            | `settings/workflow-project-browser` (authority when enabled)               |
| Minimum free disk space                                                  | Host          | About            | Yes      | Yes                   | Yes      | Yes            | `settings/minimum-free-space`                                              |
| Additional PATH directories | Host | About › Terminal environment | Yes | Yes | Yes | Yes | `settings/tool-path` |
| Terminal environment (source shell, Load shell profile, additional variables, variables to remove, tools to check, step shell) | Host | About › Terminal environment | Yes | Yes | Yes | Yes | `settings/terminal-environment` (authority when the source shell or a code-loading variable changes); runtime `environment-read`, `environment-refresh`, `environment-probe` |
| Workflow definitions                                                      | Host files    | Workflows        | Yes      | Yes                   | Yes      | Yes            | `workflows/<name>`                                                         |
| Workflow steps and per-step permission mode                               | Host files    | Step inspector   | Yes      | Yes                   | Yes      | Yes            | `steps/<name>`                                                             |
| Gate rules                                                                | Host files    | Workflows        | Yes      | Yes                   | Yes      | Yes            | `gate-rules/<id>`                                                          |
| Gate autonomy levels, trust records, decision memory                      | Host          | Workflows drawer | Yes      | Yes                   | Yes      | Yes            | `operations/gate-autonomy`                                                 |
| Lessons                                                                   | Host files    | Lessons          | Yes      | Yes                   | Yes      | Yes            | `lessons/<id>`                                                             |
| Lesson proposal settings                                                  | Host          | Lessons          | Yes      | Yes                   | Yes      | Yes            | `computer/lesson-settings`                                                 |
| Transcript retention                                                      | Host          | Data             | Yes      | Yes                   | Yes      | Yes            | `computer/transcript-retention`                                            |
| Coordinator wake on the computer                                          | Host          | Session control  | Yes      | Yes                   | Yes      | Yes            | `computer/coordinator-wake`                                                |
| Allow Full access mode switch                                             | Host          | Permissions      | Yes      | Yes                   | Yes      | Yes            | `authority/full-access-switch/<computer>`                                  |
| Session permission mode, including Full access                            | Host          | Composer         | Yes      | Yes                   | Yes      | Yes            | `authority/session-mode/<session>`                                         |
| Claude allow rule from a pending operation                                | Host          | Approval row     | Yes      | Yes                   | Yes      | Yes            | `authority/claude-allow-rule/<request>`                                    |
| Saved Claude allow rules                                                  | Host          | Permissions      | Yes      | Remove                | Yes      | Remove         | `operations/claude-allow-rules`                                            |
| Workflow launch policy                                                    | Host          | Session control  | Yes      | Yes                   | Yes      | Yes            | `launch-policy/workflows`                                                  |
| Coordinator group size and nesting                                        | Host          | Session control  | Yes      | Yes                   | Yes      | Yes            | `launch-policy/limits`                                                     |
| Session title, pin and archive                                            | Host          | Sidebar          | Yes      | Yes                   | Yes      | Yes            | `session-settings/<session>/title\|pinned\|archived`                       |
| Session model and effort                                                  | Host          | Composer         | Yes      | Yes                   | Yes      | Yes            | `session-settings/<session>/selection`                                     |
| Session workflow assignment                                               | Host          | Composer         | Yes      | Yes                   | Yes      | Yes            | `session-settings/<session>/workflow`                                      |
| Session coordinator wake                                                  | Host          | Session header   | Yes      | Yes                   | Yes      | Yes            | `session-settings/<session>/wake`                                          |
| Session groups and their new-session defaults                             | Host          | Sidebar          | Yes      | Yes                   | Yes      | Yes            | `session-groups/<id>`                                                      |
| Cost budgets                                                              | Host          | Costs            | Yes      | Yes                   | Yes      | Yes            | `budgets/<id>`                                                             |
| Automations                                                               | Host          | Automations      | Yes      | Yes                   | Yes      | Yes            | `automations/<id>`                                                         |
| Automation overlapping runs                                               | Host          | Automations      | Yes      | Yes                   | Yes      | Yes            | `automations/<id>`                                                         |
| Automation permission and author mode                                     | Host          | Automations      | Yes      | Yes                   | Yes      | Yes            | `automation-authority/<id>`                                                |
| Automation workspace, allow rules and Git choices                         | Host          | Automations      | Yes      | Yes                   | Yes      | Yes            | `automation-authority/<id>`                                                |
| Approval of a withheld automation definition                              | Host          | Inbox            | Yes      | Yes                   | Yes      | Yes            | `automation-authority/<id>` with `approved: true`                          |
| Always allow for a call of an automation run                              | Host          | Inbox            | Yes      | Yes                   | Yes      | Yes            | `authority/claude-allow-rule/<request>`, scope `automation`                |
| Session message watchers                                                  | Host          | Session control  | Yes      | Yes                   | Yes      | Yes            | `watchers/<id>`                                                            |
| Autonomous wake by external messages                                      | Host          | Session control  | Yes      | Yes                   | Yes      | Yes            | `external-wake/<session>`                                                  |
| Repository trust                                                          | Host          | Repositories     | Yes      | Yes                   | Yes      | Yes            | `operations/repository-trust`                                              |
| Tracked repositories                                                      | Host          | Repositories     | Yes      | Yes                   | Yes      | Yes            | `operations/tracked-repositories`                                          |
| Worktree recipes                                                          | Host          | Worktrees        | Yes      | Yes                   | Yes      | Yes            | `operations/worktree-recipes`                                              |
| Custom worktree providers                                                 | Host          | Worktrees        | Yes      | Yes                   | Yes      | Yes            | `operations/worktree-providers`                                            |
| Read-only integration grants and hooks                                    | Host          | Integrations     | Yes      | Yes                   | Yes      | Yes            | `operations/integration-grants`                                            |
| Provider usage holds                                                      | Host          | Integrations     | Yes      | Yes                   | Yes      | Yes            | `operations/usage-holds`                                                   |
| External session message routes                                           | Host          | Integrations     | Yes      | Yes                   | Yes      | Yes            | `operations/external-session-routes`                                       |
| Code review profiles and conventions                                      | Host          | Code review      | Yes      | Yes                   | Yes      | Yes            | `operations/code-review`                                                   |
| Provider accounts                                                         | Host          | Account          | Yes      | Yes                   | Yes      | Yes            | `operations/provider-profiles`                                             |
| Setup profile selection and held denials                                  | Host          | Your setup       | Yes      | Yes                   | Yes      | Yes            | `setup-profile/<key>`                                                      |
| Setup profile routing, recipes and fragments                              | Host files    | Your setup       | Yes      | Yes                   | Yes      | Yes            | `setup-profile-file/<key>`                                                 |
| Setup profile repository entries | Host files | Your setup | Yes | `nesvo profile apply` | Yes | `runtime_profile_apply` | Withheld entries appear in `setup-review/<id>` |
| Setup profile reviews                                                     | Host          | Your setup       | Yes      | Yes                   | Yes      | Yes            | `setup-review/<id>`                                                        |
| Computer autonomy level Ask, Auto or Full                                 | Host          | Autonomy         | Yes      | Yes                   | Yes      | Yes            | `nesvo autonomy get\|set`, `autonomy_get`, `autonomy_set`                  |
| Autonomy overrides per category, project, session, automation or workflow | Host          | Autonomy         | Yes      | Yes                   | Yes      | Yes            | `nesvo autonomy override`, `autonomy_override`, `autonomy_override_remove` |
| Autonomy history, waiting decisions and session modes                     | Host          | Autonomy         | Yes      | Resolve, apply        | Yes      | Resolve, apply | `nesvo autonomy history\|resolve-waiting\|apply-to-sessions`               |
| Configuration devices and their grants                                    | Host          | Devices          | Operator | Operator              | No       | No             | `nesvo config device` on that computer                                     |
| Adding an SSH computer                                                    | Desktop       | Computers        | Yes      | Propose               | Yes      | Propose        | `authority/computers/<computer>`                                           |
| Phone access and pairing                                                  | Desktop       | Phone            | Yes      | Propose               | Yes      | Propose        | `authority/phone-access/<computer>`                                        |
| Pending Inbox items and operation approvals                               | Host          | Inbox            | Yes      | Answer                | Yes      | Answer         | `decisions` grant, `nesvo config decisions\|decide`                        |

Configuration devices are managed only by the owner: in Settings › Devices or with the local operator commands. A device never manages devices, so a remote device cannot grant itself or another device anything. Adding an SSH computer and Phone access stay with the desktop because the desktop owns the computer list and the phone gateway, and pairing shows a one-time secret. A device can propose both, and the owner completes them in the desktop flow linked from Change history.

## Editing a workflow step's mode

The step definition carries the provider's permission mode for its turn. Use `mode: auto` for Claude Code or `mode: supervised` for Codex Workspace edits. The host checks that the provider reports the chosen mode. A step without a mode uses read-only, and the following step resolves its own mode from its own definition.

Read the current step and content hash with `nesvo config get steps implement --project <checkout> --json` or `config_get` with a `steps` target. Edit `mode` in the returned Markdown. Submit the complete document as `{ "kind": "markdown", "document": "…" }` with `nesvo config apply steps implement --project <checkout> --op update --base <hash> --input-file <draft.json>` or with `config_apply` and the same target and base hash. Omit `--project` for a global step. The matching direct-apply grant for `steps` lets the device save the revision. Otherwise a device with proposal access can leave a change for review with `config propose` or `config_propose`.

The computer-wide Ask, Auto and Full levels govern how Nesvo answers decisions. Set those through `nesvo autonomy` or the `autonomy_*` tools.

## Running workflows and automations

Give a configuration device the explicit `runtime=read` grant to inspect runs and pending plans, or `runtime=read,apply` to act. Set this in Settings › Devices or use `nesvo config device grant <device-id> --grant runtime=read,apply --yes` on the owning computer. The command replaces the listed device grants, so include any existing grants the device should retain. An existing `all` grant does not grant runtime access.

| Operations | CLI operation names | MCP tool names |
| --- | --- | --- |
| Inspect workflows | `workflow-list`, `workflow-get` | `runtime_workflow_list`, `runtime_workflow_get` |
| Start and stop workflows | `workflow-start`, `workflow-stop` | `runtime_workflow_start`, `runtime_workflow_stop` |
| Import other session managers | `manager-import-sources`, `manager-import-list`, `manager-import-adopt` | `runtime_manager_import_sources`, `runtime_manager_import_list`, `runtime_manager_import_adopt` |
| Inspect and apply a setup profile | `profile-inspect`, `profile-apply` | `runtime_profile_inspect`, `runtime_profile_apply` |
| Inspect automations and their runs | `automation-list`, `automation-history` | `runtime_automation_list`, `runtime_automation_history` |
| Run an automation or answer a pending start | `automation-run`, `automation-decision` | `runtime_automation_run`, `runtime_automation_decision` |
| Inspect and answer session plans and worker requests | `session-decisions`, `session-plan`, `worker-request`, `worker-plan` | `runtime_session_decisions`, `runtime_session_plan`, `runtime_worker_request`, `runtime_worker_plan` |

Use `nesvo config runtime <operation> --input-file <request.json> --json` or send the same JSON as the corresponding MCP tool arguments. For example, `automation-list` takes `{ "input": {} }`. To run a saved automation, pass its ID in `input.id`, the observed `revision`, and a fresh UUID in `actionId`. Reuse that action ID and the same payload to recover the first receipt. Workflow gates bind to the step and saved review version, and plan decisions bind to the observed plan round. The host retains its normal checks for permissions, approved definitions and forms that need operator input. Human gates are owner decisions in the desktop Inbox or workflow view. The legacy `workflow-gate` runtime operation and `config_decide` return `human-only` for gate decisions even with grants. Run and plan excerpts are bounded. Pass `nextOffset` returned by `workflow-get` as `input.offset` to read more steps.

## Not settings

These pages hold actions or provider state rather than configuration: keyboard shortcuts (fixed), MCP authorization and provider sign-in (owned by the provider CLI), backup, purge and erase in Data, share links in Sharing, update check and install in About, and the components catalog in development builds. Per-session MCP server and hook selection is managed in the provider configuration on master; the host refuses that request, so there is no Nesvo value to cover.

## Imports and setup profiles

For manager import, list the available source types and then list the source's catalog on the owning computer. Pass only the reviewed row keys and revisions in `input.selected`, with a fresh top-level `actionId`. Imported sessions start paused and read-only. The receipt includes the selection summary and what could not be transferred.

Inspect a setup profile to obtain its file path, computer instance ID, revision and effective revision. Pass these values in `input` with a fresh top-level `actionId` to apply it. The device needs both runtime and `setup-profile` grants. Authority entries still go through setup review.
