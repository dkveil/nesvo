# Autonomy decisions

This page lists every point where the host waits for the owner, the D100 category it belongs to, and the answer the host gives at the Auto and Full levels. Ask keeps every row as it was. See [Autonomy](autonomy.md) for the levels and overrides.

**Connected** means the decision point goes through the autonomy seam on this version. A row that is not connected still asks at every level; Settings › Autonomy lists its category under **What each level answers** as still asking.

Paths are relative to `apps/host/src`. Lines point at the manual path that the automatic answer reuses.

## Connected

| Decision point                                              | Manual path                                    | Category               | Auto                                                                             | Full                        |
| ----------------------------------------------------------- | ---------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------- | --------------------------- |
| Provider operation approval (command, file change, tool)    | `sessions/service.ts:5060` `respondApproval`   | `operation-approval`   | Allow once. A call classified as able to delete data or rewrite Git history asks | Allow once, destructive too |
| Worker proposed by a coordinator (D55, D81)                 | `sessions/service.ts:4584` `decideDelegation`  | `worker-proposal`      | Accept                                                                           | Accept                      |
| Coordinator asks to adopt a session (D87)                   | `session-control/router.ts:518` `decideParent` | `worker-proposal`      | Accept                                                                           | Accept                      |
| Plan of a plan-first worker (D67)                           | `sessions/service.ts:4766` `decideWorkerPlan`  | `plan-approval`        | Approve the plan                                                                 | Approve the plan            |
| Plan of a plan-first session (D67)                          | `sessions/service.ts:3853` `decideSessionPlan` | `plan-approval`        | Approve the plan in its target mode                                              | Same                        |
| Feedback a coordinator sends to a running child (D87)       | `session-control/steering.ts:160` `decide`     | `session-control`      | Accept                                                                           | Accept                      |
| Saved result waiting for review (D84)                       | `sessions/service.ts:1032` `decideReview`      | `result-acceptance`    | Accept the exact version                                                         | Same                        |
| Workflow `human` gate without a typed form (D77, D83, D90)  | `host.ts` `decide-workflow-gate`               | `workflow-gate`        | Approve. A recommendation to escalate asks                                       | Approve                     |
| Workflow `human` gate with a choice, files or fields form   | `host.ts` `decide-workflow-gate`               | `workflow-gate`        | Stays open: it needs an answer only the owner can give                           | Stays open                  |
| Gate rule proposal after a run (D77, D90)                   | `workflows/gate-rule-service.ts:866` `decide`  | `gate-proposal`        | Accept. Undo stays in Change history                                             | Same                        |
| Ask-first automation start (D74)                            | `scheduled-jobs/service.ts:330` `decideStart`  | `automation-start`     | Start                                                                            | Start                       |
| Configuration proposal classified for review (D85)          | `workflows/configuration-changes.ts:507`       | `configuration-change` | Apply the previewed change. Undo stays in Change history                         | Same                        |
| Configuration proposal that changes authority (D85)         | `workflows/configuration-changes.ts:705`       | `configuration-change` | Stays open: it needs the trusted desktop confirmation                            | Stays open                  |
| Worktree setup recipe approved by content (D88, D89)        | `worktree-recipes/service.ts:415` `decide`     | `definition-approval`  | Approve the exact recipe. An unreviewed repository script asks                   | Approve                     |
| Full access host switch (D82)                               | `sessions/claude-autonomy.ts` `epoch`          | `full-access`          | Unchanged                                                                        | Counts as on                |
| Full access confirmation for a session (D82)                | `sessions/claude-autonomy.ts:114` `confirm`    | `full-access`          | Unchanged                                                                        | Confirmed for the session   |
| Inbox rule hold or ask without options (Inbox rules)        | `inbox-rules/service.ts:1647` `decide`         | `external-item`        | Keeps holding unless this category has an override, then approve                 | Same                        |
| Inbox rule ask with options, workflow launch decision (D91) | `inbox-rules/service.ts:1647` `decide`         | `external-item`        | Stays open                                                                       | Stays open                  |
| Item posted from outside Nesvo (D79)                        | `external-inbox.ts`                            | `external-item`        | Always waits                                                                     | Always waits                |

## Not connected on this version

| Decision point                                                   | Manual path                                                   | Category                | Intended answer                              |
| ---------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------- | -------------------------------------------- |
| Worker branch merge or discard (D81)                             | `sessions/service.ts:2262` `workerWorktree`                   | `worker-merge`          | Merge when the worker result was accepted    |
| Repository MCP and hook trust (D70, D88)                         | `mcp/service.ts` `trust`                                      | `definition-approval`   | Approve the reviewed definition              |
| Repository trust rule approval (D88)                             | `repositories/trust-store.ts:309`                             | `definition-approval`   | Approve the reviewed fingerprint             |
| Read-only integration grant and Claude Plan hook (D88)           | `mcp/readonly-grants.ts:322`                                  | `definition-approval`   | Approve the reviewed tool set                |
| Watcher command approval and Start (D88)                         | `session-message-watchers.ts:385`                             | `definition-approval`   | Approve the reviewed command                 |
| Custom worktree provider approval (D88, D89)                     | `workspace/custom-worktree-providers.ts:586`                  | `definition-approval`   | Approve the reviewed descriptor              |
| Setup profile authority entry withheld for review (D89)          | `setup-profile-review-queue.ts:64`                            | `profile-authority`     | Approve the entry                            |
| Lesson proposal (D77)                                            | `lessons/service.ts:290` `decide`                             | `gate-proposal`         | Approve the proposal                         |
| Cost budget that refuses new turns (D72, D80)                    | `cost-store.ts:439` `check`                                   | `limit-hold`            | Keep holding unless overridden               |
| Provider usage hold (D88)                                        | `providers/usage-gates.ts:220`                                | `limit-hold`            | Keep holding unless overridden               |
| Claude allow rule saved from an approval (D82)                   | `sessions/claude-autonomy.ts:227` `prepareRule`               | `full-access`           | Not a question: the owner chooses to save it |
| Coordinator wake delivery and Continue after recovery (D81, D87) | `session-control/wake.ts:344`, `router.ts:453`                | `session-control`       | Keeps its own wake setting; recovery asks    |
| Pull request checkout and merge confirmation (D68)               | desktop confirmation, `pull-requests.ts`                      | `import-checkout-merge` | Confirm                                      |
| Conversation and manager import selection (D73, D86)             | `sessions/manager-import.ts:384`, `conversation-import.ts:99` | `import-checkout-merge` | Confirm the owner's selection                |
| Question a session asks the owner (D84)                          | `sessions/service.ts:3982` `answerStageQuestion`              | none                    | Always waits: it needs the owner's answer    |

## Adding a decision point

1. Add one entry to `autonomyCategories` in `packages/contracts/src/computer-autonomy.ts` when no existing category fits.
2. Where the decision is raised, ask the seam (`autonomy.current.service` in `host.ts`) and take the manual path yourself when it allows:

```ts
const verdict = autonomy.service.decide({
  category: 'automation-start',
  key: `automation-start/${job.id}/${pending.id}`,
  summary: `Start of automation "${job.name}"`,
  subject: { automationId: job.id, project: job.directory },
});
if (verdict === 'allow') return start(job, pending);
```

`decide` records the automatic resolution with its category, level and scope and returns the same verdict for a repeated key, so a retry never resolves twice. Pass `risk: 'destructive'` or `risk: 'escalated'` for a decision that Auto must still ask about.

A decision that already has a host request for the owner's answer can instead return a pending decision from a scan in `apps/host/src/autonomy/host-decisions.ts` and register the scan in `installAutonomy` in `host.ts`. The resolver then sends that request through the host's own request loop with the same identity as a manual answer.
