# Feature maturity

Every feature area of Nesvo has a maturity status. The registry in `packages/contracts/src/feature-maturity.ts` is the only list. The desktop, the host, the `nesvo` CLI, the MCP tools and the changelog conventions read it. D103 describes the decision.

## Statuses

| Status         | Meaning                                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| `core`         | Visible from the start. Polished first and promoted to `verified` after acceptance.                       |
| `experimental` | Hidden in the desktop until the owner shows all experimental areas or a selected set.                     |
| `verified`     | Accepted by the owner. The registry records the acceptance date and commit.                               |
| `retired`      | Never shown. The registry keeps the identifier so older settings and links stay readable.                 |
| `dev`          | Shown only in development builds.                                                                          |

## Areas

| #   | Area ID                | Area                                               | Status       |
| --- | ---------------------- | -------------------------------------------------- | ------------ |
| 1   | `session-chat`         | Session chat                                       | core         |
| 2   | `session-list`         | Session list                                       | core         |
| 3   | `new-session`          | New session                                        | core         |
| 4   | `inbox-decisions`      | Inbox and decisions                                | core         |
| 5   | `saved-results`        | Saved results and diff                             | core         |
| 6   | `basic-settings`       | Basic settings                                     | core         |
| 7   | `autonomy-permissions` | Autonomy and permissions                           | core         |
| 8   | `onboarding-providers` | Onboarding and provider setup                      | core         |
| 9   | `command-palette`      | Command palette and history search                 | core         |
| 10  | `session-files`        | Session files                                      | core         |
| 11  | `automations`          | Automations                                        | experimental |
| 12  | `subsessions`          | Subsessions and delegation                         | experimental |
| 13  | `workflows`            | Workflows: definitions, graph editor, runs, gates  | experimental |
| 14  | `lessons-gate-rules`   | Lessons and gate rules                             | experimental |
| 15  | `pull-requests`        | Pull requests and code review                      | experimental |
| 16  | `worktree-providers`   | Worktree providers and recipes                     | experimental |
| 17  | `costs-usage`          | Costs, budgets and provider usage                  | experimental |
| 18  | `agent-configuration`  | Setup profile and agent configuration              | experimental |
| 19  | `mcp-integrations`     | MCP, hooks, integrations and repository trust      | experimental |
| 20  | `external-messages`    | External messages, watchers and Inbox rules        | experimental |
| 21  | `conversation-import`  | Import of conversations                            | experimental |
| 22  | `computers`            | Computers and SSH                                  | experimental |
| 23  | `phone-access`         | Phone access                                       | experimental |
| 24  | `session-terminal`     | Session terminal                                   | experimental |
| 25  | `running-apps`         | Running apps                                       | experimental |
| 26  | `data-privacy`         | Data, privacy and sharing settings                 | experimental |
| 27  | `component-catalog`    | Component catalog and scenario gallery             | dev          |

Renderer folders map to areas in `apps/desktop/src/renderer/src/features/feature-visibility/surface-areas.ts`. Settings pages name their area in `widgets/settings/settings-pages.ts`. The mapping stays in the renderer so the contracts package contains no renderer paths. `apps/desktop/tests/feature-areas.test.mjs` fails when a folder under `widgets/` or `features/`, or a Settings page, belongs to no area, when a mapped folder no longer exists, and when an active area has no surface.

## Visibility

The owner setting is **Show experimental features** in Settings › Features. It is a Local profile presentation preference stored as `settings/experimental-features`: `{ "mode": "all" }` or `{ "mode": "selected", "areas": [...] }`. The default is `{ "mode": "selected", "areas": [] }`. The setting is a direct change like Appearance, because it never widens a permission. Read and change it with `nesvo config get|apply settings experimental-features` or `config_get` and `config_apply`. `nesvo config features` and the `features_list` MCP tool list the areas with their status.

The desktop hides whole surfaces of a hidden area: navigation entries, command palette commands, Settings pages and sections, onboarding steps and entry points inside core areas, such as the workflow picker in the composer. One gate, `useFeatureVisibility`, with the `FeatureGate` wrapper and the palette and Settings page filters, applies it.

Hidden does not mean stopped. The host runs automations, workflows, watchers and every other area as before. Sessions that a hidden area created stay in the session list. Inbox decisions are never hidden: when pending Inbox items come from a hidden area, the Inbox shows one notice naming the area with an action that shows it. A Settings page or main view of a hidden area reached through a link shows the same notice.

CLI and MCP operations of experimental areas keep working. JSON results carry `"experimental": { "area", "label", "status": "experimental" }`, and text output adds one `Experimental feature area: <label>` line on standard error.

## Promotion gate

An area becomes `verified` one at a time, after all of the following:

1. The owner accepts every gallery variant of the area.
2. Unit and end-to-end tests cover the accepted variants.
3. One run on a real provider with a cheap model succeeds.
4. Reliability variants, such as offline, failure and restart states, are accepted and tested.
5. Performance is measured within an agreed budget, with a test that guards it.
6. A security review is done when the area touches permissions, secrets or command execution.

Promote an area by setting its status to `verified` with `accepted: { date, commit }` in the registry, in a commit of its own. The registry check refuses a verified area without an acceptance record.

## Demotion

To demote an area, set its status back to `experimental`, or to `retired` when it is withdrawn, and remove the acceptance record. Name the reason in the commit message and in the changelog. Owners who selected the area keep their selection, so it remains visible to them. A retired area disappears from every surface, and its identifier stays in the registry.

## Changelog

Release notes group entries under **Verified** and **Experimental** according to the registry status of the area at release time. Entries for core areas go under **Verified** once those areas are promoted; until then they stay in the existing topic sections.
