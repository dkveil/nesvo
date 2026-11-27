# Autonomy decisions

This page lists every point where the host waits for the owner, the D100 category it belongs to, and the level from which the host answers it. Ask keeps every row as it was. See [Autonomy](autonomy.md) for the levels and overrides.

Paths are relative to `apps/host/src` unless they start with `desktop:`, which means `apps/desktop/src/renderer/src`. The automatic answer always takes the manual path named in the row, with the same identity and checks as a click.

## Answered from Auto

| Decision point                                               | Manual path                                               | Category                | Answer                                                                           |
| ------------------------------------------------------------ | --------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------- |
| Provider operation approval                                  | `sessions/service.ts` `respondApproval`                   | `operation-approval`    | Allow once. A call classified as destructive waits for Full                      |
| Worker proposed by a coordinator (D55, D81)                  | `sessions/service.ts` `decideDelegation`                  | `worker-proposal`       | Accept                                                                           |
| Coordinator asks to adopt a session (D87)                    | `session-control/router.ts` `decideParent`                | `worker-proposal`       | Accept                                                                           |
| Plan of a plan-first worker (D67)                            | `sessions/service.ts` `decideWorkerPlan`                  | `plan-approval`         | Approve the plan                                                                 |
| Plan of a plan-first session (D67)                           | `sessions/service.ts` `decideSessionPlan`                 | `plan-approval`         | Approve the plan in its target mode                                              |
| Feedback a coordinator sends to a running child (D87)        | `session-control/steering.ts` `decide`                    | `session-control`       | Accept                                                                           |
| Saved result waiting for review (D84)                        | `sessions/service.ts` `decideReview`                      | `result-acceptance`     | Accept the exact version                                                         |
| Branch of a worker whose result was accepted (D81)           | `sessions/service.ts` `workerWorktree`                    | `worker-merge`          | Merge the commit the host just read. An unaccepted result is never merged        |
| Workflow `human` gate without a typed form (D77, D83, D90)   | `host.ts` `decide-workflow-gate`                          | `workflow-gate`         | Approve. A recommendation to escalate waits for Full                             |
| Gate rule proposal after a run (D77, D90)                    | `workflows/gate-rule-service.ts` `decide`                 | `gate-proposal`         | Accept. A destructive check command waits for Full. Undo stays in Change history |
| Lesson proposal (D77)                                        | `lessons/service.ts` `decide`                             | `gate-proposal`         | Approve. Undo stays in Settings › Lessons                                        |
| Ask-first automation start (D74)                             | `scheduled-jobs/service.ts` `decideStart`                 | `automation-start`      | Start                                                                            |
| Workflow launch requested by a coordinator (D95)             | `workflows/orchestrator.ts` `settle`                      | `workflow-launch`       | Approve that launch once. Full access launches wait for Full                     |
| Configuration proposal classified for review (D85)           | `workflows/configuration-changes.ts` `decide`             | `configuration-change`  | Apply the previewed change, recorded with who proposed it                        |
| Setup profile entry withheld for review, machine layer (D89) | `setup-profile-review-queue.ts`, then `decide`            | `profile-authority`     | Approve the entry                                                                |
| Worktree setup recipe approved by content (D88, D89)         | `worktree-recipes/service.ts` `decide`                    | `definition-approval`   | Approve the exact recipe. An unreviewed repository script waits for Full         |
| Watcher command approval (D88)                               | `desktop:widgets/settings/session-watcher-settings.tsx`   | `definition-approval`   | Approve the inspected revision                                                   |
| Custom worktree provider approval (D88, D89)                 | `desktop:widgets/settings/worktree-provider-settings.tsx` | `definition-approval`   | Approve the inspected fingerprint                                                |
| Claude Plan hook approval (D88)                              | `desktop:widgets/settings/claude-plan-hook-dialog.tsx`    | `definition-approval`   | Approve the inspected revision                                                   |
| Pull request checkout confirmation (D68)                     | `desktop:widgets/pull-request/checkout-control.tsx`       | `import-checkout-merge` | Confirm                                                                          |
| Pull request merge confirmation (D68)                        | `desktop:widgets/pull-request/merge-control.tsx`          | `import-checkout-merge` | Confirm for the head commit shown when the owner clicked                         |

An automation tool request outside its allow rules uses `automation-outside-rules`. Auto can allow it once when the host can suggest a matching rule and the call needs no extra permission setting. Requests without a usable rule or with additional permission settings require Full. The answer uses the pending provider request and does not save a rule.

When a new run encounters a withheld automation definition, `automation-definition` can approve the exact hash through the existing approval action. Force push, default branch push, unrestricted Git commands and shell rules classed as destructive require Full. A Full access definition uses `automation-full-access` and still checks the host switch. Profile-managed definitions use their profile review path.

## Answered from Full only

| Decision point                                               | Manual path                                    | Category               | Answer                                                               |
| ------------------------------------------------------------ | ---------------------------------------------- | ---------------------- | -------------------------------------------------------------------- |
| Destructive provider call, escalated gate, destructive check | as above                                       | as above               | As above                                                             |
| Configuration proposal that changes authority (D85)          | `workflows/configuration-changes.ts` `decide`  | `configuration-change` | Apply with the authority confirmation, recorded with who proposed it |
| Setup profile entry from a shared layer or the entry file    | `setup-profile-review-queue.ts`, then `decide` | `profile-authority`    | Approve the entry                                                    |
| Repository MCP servers and hooks nobody trusted (D70, D88)   | `mcp/service.ts`, `trust-repository-mcp`       | `definition-approval`  | Trust the fingerprint the host just read                             |
| Full access host switch and session confirmation (D82)       | `sessions/claude-autonomy.ts`                  | `full-access`          | Counts as on and confirmed                                           |
| Worker interrupted by a host restart (D81)                   | `session-control/router.ts` `continueWorker`   | `recovery-continue`    | One continuation message on the recorded thread                      |
| Coordinator wait interrupted by a host restart (D81)         | `session-control/router.ts` `continue`         | `recovery-continue`    | One continuation message once no worker is still open                |
| Child updates a restart held back (D87)                      | `session-control/wake.ts` `continue`           | `recovery-continue`    | Deliver the held batch once                                          |

A recovery decision found when the host starts at Full is answered then. Its key is the interrupted run, so a second restart cannot send a second message.

Pending changes that widen the workflow launch policy or coordinator limits use `launch-policy-change` and `launch-limit-change`, respectively. Both require Full and use the configuration change service to apply the exact pending revision. Changes that reduce authority use the ordinary configuration-change category.

## Holding unless the category is overridden

| Decision point                                | Manual path                          | Category        | Answer with an override                  |
| --------------------------------------------- | ------------------------------------ | --------------- | ---------------------------------------- |
| Cost budget that refuses new turns (D72, D80) | `cost-store.ts` `check`              | `limit-hold`    | The turn continues and carries a warning |
| Provider usage hold (D88)                     | `providers/usage-gates.ts` `require` | `limit-hold`    | The request continues as a warning       |
| Inbox rule hold or ask without options        | `inbox-rules/service.ts` `decide`    | `external-item` | Approve                                  |

## Always waiting

These need something only the owner can give, at every level:

- a workflow gate with a choice, files or fields form;
- a question a session asks the owner (D84);
- an item posted from outside Nesvo (D79) and an Inbox rule ask with options;
- a configuration proposal that needs details the proposal does not carry: a Claude allow rule pattern, a device scope, a phone pairing or an SSH identity (D85);
- a read-only integration grant, because the owner chooses the tool or the whole server (D88);
- restarting an existing watcher without **Start with the app** after a host restart;
- discarding a worker branch.

Imports (D73, D86) have no separate confirmation on this version: the owner's selection is the action.

## Specialised decisions

| Category                 | From | Answer                                                                                                         |
| ------------------------ | ---- | -------------------------------------------------------------------------------------------------------------- |
| `pending-decision`       | Auto | Record an answer submitted by an already authorised device. The device must supply the exact answer and grant. |
| `device-grant`           | Full | Confirm the concrete grant submitted through the authenticated local operator flow.                            |
| `watcher-command`        | Auto | Approve the previewed watcher update. The writer verifies the command revision.                                |
| `watcher-start`          | Auto | Start a freshly approved watcher for its current revision.                                                     |
| `watcher-start-with-app` | Auto | Apply the previewed opt-in when the watcher command category also allows the change.                           |
| `watcher-write-wake`     | Full | Apply the revision-bound wake proposal.                                                                        |
| `watcher-routing`        | Auto | Apply the previewed read-only wake route.                                                                      |
| `profile-repository`     | Full | Approve the inspected repository entry from the setup profile.                                                 |
| `step-full-access`       | Full | Confirm Full access on the exact workflow step session through the existing provider and folder checks.        |

## Connecting a decision point

Add one entry to `autonomyCategories` in `packages/contracts/src/computer-autonomy.ts` when no category fits. `from: 'full'` makes Auto keep asking without the caller passing a risk.

A seam function connects with one import and one call. `autonomy/seam.ts` has no runtime imports, so any host module can import it without a cycle:

```ts
import { decideForSeam } from './autonomy/seam';

export const resolveLaunchDecision = (launch: Launch) =>
  decideForSeam({
    category: 'workflow-launch',
    key: `launch/${launch.runId}/${launch.requestId}`,
    summary: `Started workflow "${launch.workflow}"`,
    scope: { sessionId: launch.sessionId, project: launch.project },
  });
```

`decideForSeam` returns `'ask'` or `'allow'` and records the resolution with its category, level and scope. It reads the current level on every call and records once per key, so a retry is never recorded twice and a lowered level applies to the next call even when the key repeats. Use a key that names the single decision when the caller has one; a key built only from the scope records the first occurrence. It returns `'ask'` while no host is running. Pass `risk: 'destructive'` or `risk: 'escalated'` for a decision that Auto must still ask about.

A decision that already has a host request for the owner's answer can instead return a pending decision from `apps/host/src/autonomy/host-decisions.ts` and register its scan in `installAutonomy` in `host.ts`. The resolver then sends that request through the host's own request loop. A desktop confirmation asks through `autonomyAllows` in `features/computer-autonomy/autonomy-allows.ts`.
