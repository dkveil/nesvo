# Autonomy

D100 gives each computer one setting that decides how much Nesvo asks you. You choose it once. Nesvo then answers its own questions for you at that level and keeps a record of every answer it gave.

The setting belongs to the computer that owns the work. The desktop, the phone and every other client only show it and ask the host to change it. An offline computer shows its last known level and says so.

## Levels

| Level | What happens                                                                                                                                                         |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ask   | The default. Nesvo asks before every decision, exactly as it did before this setting existed.                                                                        |
| Auto  | Nesvo answers its own questions. A call that the host classifies as able to delete data or rewrite Git history still asks, and so does anything marked as escalated. |
| Full  | Eligible destructive and escalated decisions are answered, and the Full access switch counts as on where the mode is available.                                      |

Human workflow gates, session questions and external Inbox items stay with the owner at every level. A D90 standing policy is an explicit owner choice for an exact gate.

Limits you set are not questions. Budgets, provider usage holds and Inbox rule holds keep holding at every level unless you add an override for that category.

## What is answered and how

Each decision belongs to a category. The automatic answer is fixed per category:

- Approvals and confirmations are allowed.
- A choice between alternatives follows the recorded recommendation when there is one. Without a recommendation the answer is the affirmative one for work your own agents produced: accept the result, approve the plan, start the worker.
- A recommendation to escalate counts as a raised risk. Auto asks; Full approves.

The answer goes through the same path as your own click. It carries the same session, run and request identity, the host applies the same checks, and a refusal is recorded as not delivered and left for you. The complete list of decision points, their category and their answer is in [Autonomy decisions](autonomy-decisions.md).

## Overrides

You can set a different level for one category, for one scope, or for both. The scopes are this computer, a project (the repository folder), a workflow, an automation and a session.

The most specific override wins. Scope is compared first, in the order session, automation, workflow, project, computer. Within one scope an override for a single category wins over an override for every decision. An override can be more permissive or less permissive than the level of the computer.

Examples:

- The computer is at Full and one project is at Ask: nothing in that project is answered for you.
- The computer is at Ask and one session is at Auto: only that session runs without questions.
- The computer is at Full and a workflow reaches a human gate. The author session prepares a recommendation and the gate waits for the owner.

## Turning it on

The four ways are equal. Each one is a single action by you.

**Desktop.** Settings › Autonomy. Choose the level. Full asks for one confirmation. **Overrides** opens the list of overrides, and **What each level answers** lists the decision categories. The menu beside the heading holds **Resolve waiting items now**, **Apply to existing sessions** and the link to the automatic history.

**Command line.** On the computer that owns the work:

```
nesvo autonomy get
nesvo autonomy set ask|auto|full
nesvo autonomy override ask|auto|full [--category <id>] [--project <root> | --session <id> | --automation <id> | --workflow <name>]
nesvo autonomy override remove <id>
nesvo autonomy history [--limit <count>] [--category <id>]
nesvo autonomy resolve-waiting
nesvo autonomy apply-to-sessions
nesvo autonomy categories
```

The commands use `NESVO_DATA_DIR` or `--data-dir` to find the local host. They work while Nesvo is running and while it is stopped; `resolve-waiting` and `apply-to-sessions` need a running host.

**MCP.** The `nesvo mcp` server offers `autonomy_get`, `autonomy_set`, `autonomy_override`, `autonomy_override_remove`, `autonomy_history`, `autonomy_resolve_waiting`, `autonomy_apply_to_sessions` and `autonomy_categories`. They are the same operations as the command line.

**Setup profile.** The machine-local layer of the profile can carry the level, so a new installation comes up at that level without a click:

```yaml
version: 1
autonomy:
  level: auto
  overrides:
    - scope: { kind: workflow, name: release }
      category: workflow-gate
      level: ask
```

The host reads this block when it starts. A changed block applies at the next start. The shared layer and the entry file cannot set the level: an `autonomy` block there is ignored and Settings › Autonomy shows a note that names the file.

## Who may raise the level

Raising the level needs you. The desktop, the command line and MCP on the owning computer act as you, with the same local trust the profile command already uses on that computer. That trust is the operating system account: the command line refuses to raise the level from inside a session Nesvo started, but a session with shell access runs as you and can reach the same local key, exactly as it can reach the profile file. Nesvo's own session tools offer no autonomy operation, and text in sessions, files, Inbox items or imported data never changes the level.

A configuration device may read the level when it holds a read grant for Settings or Authority, and may lower it when it holds an apply grant for Authority. It can never raise it in this version.

Lowering the level is always allowed for you and takes effect at once.

## Timing

The host checks the level at the moment a decision is raised. Lowering the level therefore stops automatic answers for everything that has not been answered yet.

Raising the level does not answer decisions that were already waiting. Use **Resolve waiting items now** in Settings, `nesvo autonomy resolve-waiting` or `autonomy_resolve_waiting` to answer them under the new level.

After a restart the host answers the decisions that were raised while the current level already allowed them and were still open when it stopped, for example because the project was busy. Each one is recorded once under its own key, so a second restart answers nothing twice. A decision that was raised before the level or an override was last changed keeps waiting for **Resolve waiting items now**; any change counts, so a restart never answers something retroactively. A decision that was being delivered when the host stopped is sent again only when it is still open, and is otherwise recorded as not delivered.

Work the restart itself interrupted is different. At Full the host sends each interrupted worker, and then its coordinator, the one continuation message that **Continue** sends, on the recorded thread and in the same folder. It is a new message, never a replay, and it is bound to the interrupted run so it cannot be sent twice. Ask and Auto keep **Continue** as your action.

## Permission modes

The level also sets the mode a new session starts in when you did not choose one and no group default applies. Auto uses the provider's own automatic mode where the provider reports it: Auto for Claude Code, Workspace edits for Codex. The level never picks Supervised for Claude Code; that mode is the operator's own choice. Full then switches the new session to Full access where the provider reports it.

Existing sessions keep their recorded mode. **Apply to existing sessions** switches idle root sessions to the matching mode and lists the ones it left unchanged with the reason. Group defaults and your own choice for a session still win.

## Seeing what happened

The navigation rail shows one icon whenever the level is Auto or Full, with the warning tone for Full. The Inbox shows a quiet line with the number of decisions resolved today; it opens the History view, where **Resolved automatically** groups them by session with a count. Opening a group shows one line for each decision with its level and time.

Each line says what was done in plain words, such as "Accepted result version 2"; selecting a line shows the full detail. A decision the host refused is recorded as not delivered and stays yours to answer. Its line starts with "Could not" and shows the host's reason, which names what to do, for example "Commit or stash changes in the coordinator checkout before merging." The quiet Inbox line counts the decisions that were not delivered today. `nesvo autonomy history` and `autonomy_history` return the same record. A decision that kept its own Undo keeps it: an applied configuration change or an accepted gate rule is undone from Settings › Change history as before.

## What a provider's own automatic mode decides

Nesvo can only answer a decision a provider raises. At Auto, Claude Code's own Auto mode judges risky calls: in real runs it ran a hard reset, a clean and a forced push to a local remote without raising an approval. Nesvo's destructive exception therefore applies only where the provider raises an approval, as Codex does for commands.

Nesvo installs no hold of its own, because it must not block the work. Settings › Inbox rules offers two optional presets that are off until you turn them on, **Before git push --force: ask me** and **Before git reset --hard: ask me**. Each holds commands that start with exactly those words, also in a provider's automatic mode; other spellings are not matched.

## Categories that wait for Full

Some decisions are answered only at Full, or by an override at Full for their category: Full access, continuing after a restart, changes of authority, profile entries from a shared layer, repository integrations nobody reviewed, and a recommendation to escalate. Settings › Autonomy marks them **Full only** under **What each level answers**.

Budgets, usage limits and Inbox rule holds are your limits and keep holding at every level. To let work continue past a limit, add an override for **Budget and usage limits**; to release rule holds, add one for **Inbox rule holds**.
