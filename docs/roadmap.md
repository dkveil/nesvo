# Approved prototype roadmap

Accepted by Damian on November 7, 2026. Target demonstration: November 16, 2026.
The product enables technical orchestration with visible workers and operator-controlled review.

P0, P1, the delivered Codex scope of P3 and P4 are accepted. D50 authorized Codex while the Claude quota blocks successful-task evidence in P2. D51 accepted the delivered P3 scope; D52 accepted P4 and authorized P5. P5 includes the delivered D55 English interface, compact views and intent-driven delegation refinement, awaiting owner acceptance. The missing Claude evidence stays in P2; acceptance is not a claim that this task succeeded.

Current delivery: D62 P7 is implemented and In Review for Damian. The dated and numbered entries below retain prior delivery history; later explicit decisions supersede earlier stage restrictions. Native evidence and the remaining local fixture-cleanup observation are recorded in docs/platforms.md.

[Authoritative roadmap](https://linear.app/reveil/document/nesvo-zatwierdzona-roadmapa-prototypu-7-16112026-387e254e033d)
and [decision register](https://linear.app/reveil/document/nesvo-rejestr-decyzji-wlasciciela-przed-roadmapa-2026-11-07-729784d12add).

| Stage | Target | Deliverable                                                       | Owner acceptance                           | Issue                                              |
| ----- | ------ | ----------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------- |
| P0    | Nov 8  | Workspace, desktop/host foundation, contracts, tooling and rules  | Start project and approve structure        | [REV-259](https://linear.app/reveil/issue/REV-259) |
| P1    | Nov 8  | Session list, chat, delegation space and inbox layout             | Approve navigation and base UI             | [REV-267](https://linear.app/reveil/issue/REV-267) |
| P2    | Nov 9  | Real Claude session, streaming, Stop and conversation persistence | Complete a real small task                 | [REV-268](https://linear.app/reveil/issue/REV-268) |
| P3    | Nov 10 | Codex, model choice and actual provider permissions               | Use both providers, approve and deny       | [REV-269](https://linear.app/reveil/issue/REV-269) |
| P4    | Nov 11 | Visible delegation to up to two workers                           | Approve, observe and stop a worker         | [REV-272](https://linear.app/reveil/issue/REV-272) |
| P5    | Nov 12 | Review inbox, summary, diff and revision-bound acceptance         | Request correction and accept its revision | [REV-270](https://linear.app/reveil/issue/REV-270) |
| P6    | Nov 13 | Provider-aware skill discovery and use                            | Use a known skill in real work             | [REV-275](https://linear.app/reveil/issue/REV-275) |
| P7    | Nov 14 | Durable history, relations and review recovery                    | Reopen and continue review safely          | [REV-273](https://linear.app/reveil/issue/REV-273) |
| P8    | Nov 14 | Native packages for three operating systems                       | Receive separate runtime evidence          | [REV-264](https://linear.app/reveil/issue/REV-264) |
| P9    | Nov 15 | Full demonstration rehearsal and fixes                            | Complete the flow independently            | [REV-274](https://linear.app/reveil/issue/REV-274) |
| P10   | Nov 16 | Pinned demonstration version and instructions                     | Accept version for demonstration           | [REV-277](https://linear.app/reveil/issue/REV-277) |

Dates are delivery targets, not permission to skip acceptance or silently reduce scope.
Every stage waits for Damian's acceptance of the previous stage unless he explicitly authorizes an exception, as recorded for P3 in D50. Corrections stay within the current stage.
Provider modes are based on real capabilities; never simulate unsupported features.

The D70 follow-up inherits user MCP configuration for interactive sessions, with one-time tool approvals in read-only modes where the CLI supports them. Repository servers and hooks require a host-side trust decision tied to their definitions. Edit modes use enabled user hooks. Unattended turns and internal probes isolate both integrations.

MCP authorization is available in Settings for a computer and provider profile, and from the session composer for eligible servers in that session. Nesvo reads native connection status through Claude Code SDK controls and Codex app-server. The provider CLI owns OAuth and credential storage. An explicit reconnect checks a fresh provider connection for subsequent use. Remote hosts provide a terminal command for authorization on that computer. Repository trust and turn permissions still apply.

P4 originally used explicitly selected read-only Codex orchestrators with a native delegation tool and at most two visible workers per run. D55 removes that role prerequisite for new Codex sessions while retaining permissions and operator approval. Workers can use Codex or Claude capabilities already implemented; real P4 demonstration uses Codex while Claude remains quota-limited. Worker scopes stay within the parent directory, and overlapping writable directories are rejected. Stop on the parent cancels its group; Stop on a worker leaves its sibling running. Existing conversations keep their provider threads and recorded delegation capabilities.

Damian accepted P4 and authorized P5 in D52. Real Windows Codex execution demonstrated two concurrent workers, correct result attribution, independent child Stop and preserved history. See docs/platforms.md for separate automated native evidence.

P5 adds saved results with independent content versions and human decisions. The inbox shows the response, author, scope and a before/after workspace diff for writable runs. Corrections return to the same session and require a new acceptance. Prior dirty files are the baseline, not attributed to the new run. Read-only results are reviewed as responses; parent summaries reference exact child result versions. The host rejects stale decisions and never merges files. P5 ends with a separate owner review.

P5 implementation 32c1861 passed real Codex execution on Windows: a file change, inbox feedback, correction in the same thread, rejection of the old version, acceptance of version 2 and preserved decision after reload. Native application and unpacked-package checks passed independently on all three operating systems using fixtures. See docs/platforms.md and REV-270 for evidence. P6 has not started and waits for Damian's P5 acceptance.

D53 replaces the inbox detail screen with direct actions on compact rows. Each row identifies and links to the requesting session, briefly explains the action and exposes the appropriate decisions. Correction feedback expands inline. Full result versions, diffs and decision history live in the conversation. Existing operation and worker approvals remain distinct from result acceptance. This is a P5 refinement, not acceptance of P5 or authorization for P6.

The D53 refinement at ed8a1f7 passed real Windows Codex execution for inline file approval, result correction and acceptance, exact session links and history after reload. Native application and unpacked-package scenarios passed independently on Windows, macOS and Linux. Updated screenshots and evidence are in REV-270.

D54 delivers a further P5 visual refinement: a flat black workspace, compact sidebar and header, a focused empty-session composer and restrained panels. The inline decision flow and saved result details remain intact. The desktop scenario passed on Windows during the refinement; the final layout at a9c6b2d passed a focused visual check including normal and compact dialogs, drafts, inline feedback and session links. P5 is In Review and still requires owner acceptance; no later stage is authorized by these visual references.

P0 execution tasks: REV-266 baseline/master; REV-260 workspace/rules; REV-271 desktop/host/contracts; REV-262 launch/platforms.
D55 is a P5 correction, not a new stage. The application defaults to English, presents compact decision rows and moves routine diagnostics on demand. New Codex sessions start without a role choice; a valid worker proposal makes orchestration visible without changing access permissions. D55 originally limited writable parents to read-only workers to preserve attribution. D81 supersedes that restriction for Git workspaces. Unsupported proposals are rejected explicitly rather than silently downgraded. P5 is In Review for this correction; P6 remains unstarted.

D56 records the owner's need for visible agent activity and a clearer diff viewer. D57 authorizes both a persisted per-turn activity timeline and a saved-result diff side panel together as a P5 refinement, with one final owner review. The timeline uses actual provider events with terminal timestamps and bounded history. The side panel identifies the exact saved result version, with file navigation and numbered changes. Both are delivered at 6399a3d, with real Windows Codex evidence and separate native application/package checks on all three operating systems. Live working-tree diffs remain outside this package. P5 is In Review; P6 has not started.
Detailed checklists and evidence criteria are stored in each stage issue. P6 skill discovery also uses REV-261.

D84 refines P5 so the Inbox asks for a decision, an answer or a review only when the turn requires one. Informational replies stay in Saved results and show Done in the session list. The Windows fixture scenario covers the mixed Inbox and unread status.

D58 extends P5 with a read-only session file explorer: on-demand directories, bounded filename search, current text preview, refresh and navigation back to an exact saved result diff. It does not add file editing or a live working-tree diff. P6 remains Backlog: provider-aware discovery, selection and a verified skill invocation are not yet implemented. The installed Codex protocol exposes skills/list and skill turn input, which is a foundation to investigate in P6 rather than evidence of a working Nesvo skill flow.

D59 explicitly authorizes P6.1 discovery after the file explorer delivery. The session Skills panel lists names, descriptions, sources and reported or declared availability, with filtering and refresh. Codex uses its native skill catalog under the session isolation profile. Claude uses bounded local metadata inventory without launching its CLI, with unverified provider availability and incomplete sources stated explicitly. Discovery does not execute skills or modify configuration. P6.2 invocation and its real-task acceptance remain separate, unimplemented work.

P6.1 is delivered at 653ad2d and In Review in REV-261. Actual Windows discovery and separate native application/package checks on Windows, macOS and Linux passed; see docs/platforms.md. P6 remains In Progress because invocation and its owner acceptance are still pending.

Cursor, mobile control, automatic merge and a general plugin marketplace are deferred. D63 below supersedes the earlier deferral of remote hosts/VPS.
The prototype prioritizes operator satisfaction, visible control and a coherent working flow.

D60 authorizes P6.2: slash selection, one skill per message, native Codex invocation and persisted source attribution. The selected skill is verified again in the isolated execution process; unavailable selections fail without silently running an ordinary prompt. The supported Claude picker remains discovery-only until exact invocation is verified. The stage requires a real Codex task and owner review; it does not authorize P7 through P10.

P6.2 is delivered at 684558b and In Review in REV-275. The slash picker selects one native Codex skill per message; the host revalidates it before the provider turn and saves its resolved source in history. A real Windows task proved instruction delivery and persistence after application restart. Native application and unpacked-package scenarios passed independently on Windows, macOS and Linux using fixtures; see docs/platforms.md. Claude's supported picker remains discovery-only. Damian's acceptance is still required; later stages have not started.

D61 extends P6 with the owner-authorized common local library. Both providers see supported Claude, Codex and shared sources, with physical deduplication, origin labels and explicit incompatibility reasons. Codex retains native invocation through process-local extra roots; Claude receives a validated static snapshot labeled Shared instructions. Selected content hashes are revalidated, session permissions stay unchanged and user configuration is never rewritten. The earlier D60 Claude discovery-only limitation is superseded by this explicit instruction-delivery mode, not by native Claude invocation. Real Windows Codex use of a Claude-source skill passed; real Claude success is still blocked by the weekly account limit. Delivery and platform evidence are recorded in docs/platforms.md and REV-275.

D62 explicitly authorizes P7 after the owner reviewed its goal: reopen the app and safely continue the same work. The stage restores the last session/Inbox and saved-diff location, keeps durable conversation/worker/review identities and explains host shutdown, host recovery and provider disconnection. A data directory has one host owner. There is no automatic replay; continuation requires a new operator message in the existing provider thread. Review retry identity survives restart. P8 through P10 remain separate stages, and successful real Claude evidence remains open independently.

P7 implementation and regression checks at 1ef58dd passed the existing host cases and native application/package scenarios separately on Windows, macOS and Linux. Real Windows Codex demonstrated parent/worker and pending-review recovery, acceptance retry and deliberate continuation in the same thread after closing an active session. The latest saved worker group takes precedence over earlier parent review dependencies. Local fixture cleanup remained intermittently unstable; targeted probes and an instrumented full scenario did not reproduce it, so its cause is not claimed as fixed. Screenshots, evidence and the explicit observation are in REV-273. P7 is In Review. D63 separately authorizes the next remote-host stage without changing P7's owner-review status.

## D63: Local and VPS extension

The owner authorized this extension before P8 on November 8. Local stays the default and uses its existing lifecycle. A Linux host owns its provider processes and state independently of desktop connections. Reconnecting reads current state without replaying messages, decisions or Stop. A session and all its workers stay on one host; accounts, files and skills are not copied between machines.

| Stage | Delivery                                                    | Owner review                                                        |
| ----- | ----------------------------------------------------------- | ------------------------------------------------------------------- |
| R1    | Independent host, private channel and reconnect             | Disconnect during worker execution, recover the same run and result |
| R2    | Computers, host routing and unified Inbox                   | Use two hosts without mixing sessions or decisions                  |
| R3    | SSH with identity verification and installation preparation | Exercise connection failures and recovery in an isolated setup      |
| R4    | Actual VPS installation and provider login                  | Complete real work after disconnecting the desktop                  |

R1 is In Review: transport fc280cd, integration 48542bb, documentation de6cf4e. Linux Docker and native Ubuntu CI passed the reconnect/worker/approval scenario; Windows passed local checks and the existing built-desktop scenario. See docs/platforms.md for exact evidence and limits. Subsequent stages require owner acceptance. P8 through P10 follow this extension; November 16 remains the demonstration target. Cross-host delegation, session migration and repository/skill synchronization remain deferred. No actual VPS has been supplied yet. Runtime fixtures and CI evidence must not be presented as proof on that VPS.

Linear rejected a new R1 issue because the workspace issue limit was reached. R1 status and evidence are tracked in the project discussion and approved roadmap document, without repurposing unrelated issues.

D64 authorizes continuing R2 and R3 without intermediate acceptance pauses after the owner's explicit instruction on November 8. Computers, host-specific routing, SSH verification and installation preparation form the next delivery. Keep separate evidence and small commits; final owner review still applies. R4 requires an available VPS and does not authorize a purchase, credential copying or global SSH configuration changes. This supersedes the earlier R2/R3 pause requirements.

R2 and R3 are delivered and In Review at runtime 5dfba75, with the focused remote scenario at 72f46f1. Computers preserves Local as the default, routes sessions/files/skills/decisions by host and combines their Inbox. Verified SSH attaches to an existing private Linux daemon. Offline history survives reopening; reconnect refreshes newer authoritative state without replay. The service-unit generator and installation instructions are ready. Actual Windows-to-Linux SSH and separate native desktop/package checks on Windows, macOS and Linux passed; see docs/platforms.md. R4 remains pending an available VPS, its installed provider accounts and real systemd/logout evidence. Final owner acceptance is still separate from these checks.

## D65: Provider limits and accounts

The owner authorized a narrow left rail for current Claude Code and Codex subscription limits, with an account icon below. The delivery reads each selected computer's native account/usage metadata without model turns, shows remaining allowance and reset times, and distinguishes unavailable, stale and offline observations. The account panel exposes the reported identity and plan without adding login management or billing. Claude's experimental capability must fail visibly if unsupported. This stage does not widen R4 or require another server. Implementation is delivered at 3ef253f, da74148 and c0afdd3; existing host/desktop coverage is extended at 7e5fb3f. Platform and actual-provider evidence are recorded separately in docs/platforms.md. Owner review remains required.

## D66: Mobile companion before the demonstration

The owner approved M1 through M3 as one continuous delivery on November 8, with a single final review after emulator testing. This supersedes the earlier mobile deferral. M1 adds Expo, explicit device pairing and computer/session selection; M2 adds authoritative history, activity and reconnect; M3 adds messages in existing conversations, Stop and one-time operation/worker decisions. Full file editing, a mobile diff workspace, push notifications and store distribution remain deferred. The phone controls work on existing hosts and does not run provider CLIs. Reconnect never retries a mutation automatically.

The clean mobile workspace is apps/mobile-client. Shared Zod contracts define a narrow authenticated gateway; tokens can be revoked, external connections require TLS, and emulator development uses loopback only. The main mobile scenario must run on an actual Android emulator, with screenshots and separate fixture/real-provider evidence. iOS, physical devices and an actual VPS must not be claimed without their own execution evidence. REV-263 tracks implementation and REV-276 tracks the complete mobile acceptance scenario. P8 through P10 remain the final packaging, rehearsal and demonstration stages.

M1 through M3 are implemented with small checkpoints through c20ca03, with the native Android scenario at d8b3365. The current connection uses a running Desktop gateway for Local and already-connected SSH computers; a standalone VPS mobile gateway is not included. Setup is in docs/mobile.md and separate fixture, real Codex and platform evidence is in docs/platforms.md. Final owner acceptance remains required.

## R5: Automations and workflows

Automations (scheduled jobs) and Workflows (step graphs) are owned by the host that stores them and run unattended on Local or a Linux daemon, with provider limits checked before each start. Prompt automations default to read-only. D94 lets the owner choose any mode the provider reports, the workspace and allow rules; see [Automations](automations.md). Missed occurrences are recorded as one skipped run and never replayed, and reconnecting a client reads the stored run and pending result. The R5-G stage adds fixture-based desktop and daemon scenarios and their screenshots. See docs/testing.md. Real Codex on Windows, a scheduled run on the VPS daemon and a real Claude attempt are still pending separate evidence, listed in docs/platforms.md, and the stage needs Damian's review.

## D76: Running apps

Damian chose the smallest scope on November 18: a switch in Settings › General, off by default, that shows the ports of apps a session started beside that session. The host owns the reading: it lists listening TCP ports on its computer and returns only the ones it can attribute to a session, so other processes stay on the host. Nothing is stopped, restarted or replayed. A per-computer overview grouped by repository and worktree, port conflict warnings and an explicit Stop action are later options that need their own decision.

The session details show web servers and the owning session, including direct workers and child sessions. An **Other ports** disclosure keeps other attributed listeners available. The desktop only polls with a visible session or sidebar, and a paired phone polls while its session's Servers section is open and in the foreground. Each host coalesces overlapping scans and serves fresh results from a short cache. It probes loopback addresses with a time-limited HTTP GET to the root path and classifies HTML responses and navigation redirects as web servers. Only desktop-local web servers can be opened from this view.

## D77: Learning loop for workflow gates

Settled workflow runs can propose up to two gate rules from the owner's commented Fix and Reject decisions. The read-only proposing session uses the run's gate model. The desktop Inbox reviews proposals, and a rule approved there becomes a file with verified provenance and an Undo record. Later runs pin the rule and validate its citation in verifier evidence. The workflow setting controls generation per computer.

## D78: Gate rule and lesson metrics

The step inspector and Settings › Lessons display per-entry delivery counts, broken-rule citation counts and the last cited date. The host validates cited lesson IDs against the verifier prompt. Repeatedly cited instructions and entries unused for 60 days are flagged for owner review.

## D79 External Inbox

D79 (2026-11-18) authorizes external Inbox items: a `nesvo` command line tool and an equivalent MCP tool (`inbox_post`) let scripts, CI and agents outside Nesvo post an item to a computer's Inbox and optionally wait for the operator's decision. The tool talks to the host on that computer with a revocable per-device token; nothing travels in URLs or logs. An item is data only: Nesvo never runs anything from it and its text is never treated as instructions. Every post carries an idempotency key, is never replayed after reconnect, and shows its source. Inbox rules route external items like any other row (Inbox, parent session or both). Decisions are the item's declared actions only; session permissions never change.

The desktop distribution includes the CLI and stdio MCP server. External items appear in the desktop Inbox and the parent conversation. Mobile rendering remains separate.

## D80 — Costs from local transcripts

Approved on November 18, 2026. This supersedes the D72 rule that counted only provider-reported USD from Nesvo turns. The Costs view includes activity from local Claude Code and Codex transcripts on each computer, including CLI sessions outside Nesvo. The host reads the transcripts without modifying them and keeps an incremental index of usage metadata in its own data directory.

Provider-reported cost takes precedence. The host downloads the public [LiteLLM price table](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) at most once per 24 hours, reuses the cached table offline and labels each cost as provider-reported, estimated or unpriced. The request for the price table contains no session or usage data. Token counts remain available for unpriced models. Budgets use known costs from the same index and disclose estimated and unpriced usage.

Day, week and month use the desktop's time zone in Costs and the host's time zone for budgets. The view includes project, provider, model and session-group breakdowns and links transcripts to current Nesvo sessions by provider session ID. Cache savings estimate the difference between standard input and cache read prices on cached input.

## D82: Claude autonomy controls

The owner authorized fewer repeat approvals and an embedded Claude terminal on November 18, 2026. From a reviewable tool call, the operator can allow once or save an editable rule for the session or project on the current computer. The editor validates Bash prefix patterns, relative file globs, configured MCP tool and server patterns, and exact WebFetch domains. Risky commands, uploads and paths outside the session folder are excluded by default; D94 lets the owner lift named push exclusions for one automation. Rules apply from the next matching call and can be removed in Context or Settings. History records the approved pattern and scope.

Full access is available only when the installed provider reports support and the computer-wide setting is enabled. The setting starts off. The operator confirms the folder and risk for each session. Messages record the selected mode and a history divider marks mode changes. New sessions, group defaults and workers never inherit Full access unless the D100 level is Full. An automation uses it only as the owner's explicit choice on that automation (D94) or at the D100 Full level. Disabling the setting revokes confirmations and stops active Full access turns.

The Claude terminal opens from the session header and renders read-only tool activity, emitted command output and available edit hunks. The Claude adapter uses JSON streams over pipes. The panel updates as events arrive and shows command output when Claude reports it.

## G3 coordinator workers

D81 authorizes parallel writable workers in host-managed Git worktrees. Each branch starts from the coordinator's current commit and derives its name from the coordinator branch. The owner reviews the branch diff and explicitly confirms merge or discard before the host removes the checkout. Non-Git folders keep the D55 scope guards.

The per-computer coordinator policy defaults to four sessions per group including the coordinator. The owner can raise the group size up to 32 (D95). By default, children cannot delegate. The owner can allow one additional level within the same group limit. Both providers use the shared session control contract and existing Inbox decisions. Existing Codex threads keep their recorded tool names and thread identity.

The coordinator records its pending wait and worker identities. After a desktop reconnect the host still owns active turns. After host recovery, the Inbox and session header offer Continue for a recovered wait. A new coordinator turn receives the saved outcomes only on that explicit action. The coordinator header and its Workers list identify workers interrupted by restart. Continue resumes the selected worker's recorded thread in the original workspace with a short recovery note. Continue all applies the same action to each eligible worker shown. An interrupted plan still requires approval before edits. Recovery never replays a provider turn, queued message or decision.

## D91: Orchestrator workflows P1

Damian approved the package on November 22, 2026. Workflow authors can launch approved child workflows through session control, with Inbox review for undeclared or changed definitions. The package also covers item-specific child mappings, a run-tree session limit, action-specific gates, parallel child checks joined before a decision, explicit child PR output and the graph editor's author permission picker. See [Workflows](workflows.md#starting-workflows-from-an-orchestrator) for the operating contract and keep delivery on `t3/orchestrator-p1` for owner review.

## D95: Coordinator sessions start workflows

Damian approved the package on November 23, 2026 for `0.0.1-alpha.5`, under the release principle recorded as D98: guards are owner-changeable defaults. An ordinary coordinator session starts workflow runs through `session_start_workflow`, and `session_create` accepts `workflow` with the same effect. The call names the workflow, the task as text or as a task spec, the folder or a tracked repository, worktree isolation and the author provider, model, effort and mode.

The launch policy of the computer lists the workflow, folder and mode combinations that start directly, by exact value or wildcard. It starts empty, so every launch first asks the owner. A launch outside the policy becomes an Inbox decision with Allow once and Always allow, and Always allow saves that workflow, folder and mode to the policy with a change receipt, history and Undo. The policy is editable in Settings › Session control › Workflow launches and through the `launch-policy` configuration area of the `nesvo` CLI and MCP tools, together with the group size and nesting limits. A proposed widening is confirmed by the owner in the desktop.

A launched run executes its pinned definition with every gate. Human gates wait for the owner and no session control tool decides them. The launching session receives the launch decision, each settled step, each human gate and the final report through `events_wait`, and `session_status` carries the run status, the open gate and the report. Launches are idempotent by action ID, occupy a slot of the coordinator group while the run is active and are not replayed after a restart. A Full access launch needs the D82 host switch and an explicit policy entry or the owner's decision. The maximum group size setting now accepts up to 32 sessions and still defaults to four.

At the D100 Auto level, a new workflow launch outside the launch policy is approved once for its exact request. Full access launches require the Full level for automatic approval. Previously pending requests retain their Inbox decision, and approval keeps the existing launch checks and workflow gates.

## D97: External events, import relations, profile repositories and release signing

D97 lets a watcher run a long-wait command approved by hash and route its framed events to a session by exact title within a group, or to the Inbox with the reason, marked with the source. Watchers restart with bounded backoff, can start with the app and are configurable through the change service from the desktop, CLI and MCP. Autonomous wake per session is opt-in, with write-capable sessions behind a separate choice. Imports keep a parent session relationship when the source records one and report what was not transferred. The setup profile's `github` entries track a repository and verify its local checkout through review. Tagged or dispatched releases fail unless the macOS artifacts are signed, notarized and stapled. `bun install` now downloads the Electron executable.

## D92: Desktop composer parity

D92 approves composer interruption, command and history search shortcuts, first-message attachments and workspace file references, provider-specific follow-up delivery, and the shared /clear, /model and /compact commands. Desktop evidence uses isolated profiles, screenshots and separate native provider results.

## D99: Every setting reachable by an agent

D99 targets every owner-facing setting in the desktop, the `nesvo` CLI and the MCP tools through the D85 change service. The owner can grant a configuration device direct apply per area, for eligible pending decisions or for all areas, in Settings › Devices or with `nesvo config device` on that computer. Without a grant a device change stays a preview and the response names the grant. One host function decides whether a change needs the owner. The [configuration coverage reference](configuration-coverage.md) tracks the implemented settings and open operations. See [Configuring Nesvo with an agent](agent-configuration.md).

## D94: Owner-managed authority for automations

Approved on November 23, 2026. An automation declares its permission mode, workspace, allow rules and push choices. Saving it in the desktop editor approves that exact definition; a definition changed elsewhere waits for approval. Calls outside the rules wait in the Inbox with Allow once and Always allow, and run history lists the approved definition and every rule use. Full access is a mode of the automation behind the D82 switch of the computer. Every setting is a typed target of the D85 change service for the command line tool and the MCP tools. See [Automations](automations.md).

## D98: Operator-managed authority

Approved on November 23, 2026. Guards are defaults the owner can change, not prohibitions. New objects keep the safe defaults of the earlier decisions, Nesvo never widens authority by itself, and a refusal names the setting or rule that would allow the action. Earlier wording that made Full access or force push unavailable regardless of the owner's choice is superseded: they are off by default behind an explicit, labelled setting.

## D100: Autonomy levels

Damian asked on November 23, 2026 for one setting after which Nesvo asks him nothing. Each computer has an autonomy level: Ask (the default, unchanged behaviour), Auto (the host answers its own questions except calls it classifies as destructive) and Full (nothing asks, and the Full access switch counts as on). Overrides narrow or widen the level per decision category, project, workflow, automation or session, and the most specific one wins. The level is set in Settings › Autonomy, with `nesvo autonomy`, through the `autonomy_*` MCP tools or from the machine-local layer of the setup profile. Every automatic answer takes the same host path as a manual one and is recorded with its category, level and scope; the Inbox History view lists them. A restart never answers a waiting decision.

One host service owns the rule. See [Autonomy](autonomy.md) for the owner's view and [Autonomy decisions](autonomy-decisions.md) for the decision points, which of them are connected on this version and how to add one. Delivery is on `t3/alpha5-autonomy` for owner review with the 0.0.1-alpha.5 packages.

## D96: Workflow step refinements

D96 lets child mappings take provider and mode from item fields and step outputs, bounded by optional `child_limits` in the workflow. A mapping can request the browser and run a prompt without a child workflow. Read-only agent turns can run command prefixes approved in the definition. One table classifies Git and `gh` commands for the external-effect heuristic and for those prefixes. On conditional graphs an external step needs a human step on each route that can start it, and a step or the workflow may waive that. `command` steps publish outputs like `action` steps. Every lowered guard appears as a review flag in validation, the step inspector and the Run menu. See [Workflows](workflows.md#review-flags). Delivery is on `t3/alpha5-workflow-steps` for owner review. Full access for agent steps, child mappings and prompt-only children follows the D82 host switch and the per-session confirmation.

## D101: Instruction-first agent steps

D101 makes the agent step a turn in the session that runs the workflow, read-only unless the step names a mode. `runs_in: new` gives a step its own session with a provider, model, effort, folder or repository, worktree, browser, Session control, the MCP servers and hooks of the computer, optional criteria with a chosen verifier and bounded attempts, and typed outputs. No second provider is imposed: the provider for separate step sessions is the author's unless the workflow, the step or the caller names another. See [Agent steps](workflows.md#agent-steps). The second round delivered the same model in the workflow session: any reported mode for one turn, criteria with a verifier that follows the definition, attempts and typed outputs, every skill, MCP server and hook of the computer by default with optional lists that only narrow, and Full access behind the D82 switch and confirmation. Structural limits became owner settings (`max_parallel_steps`, the `workflow-project-browser` setting) or were raised. See [Owner settings](workflows.md#owner-settings). Open in this package: hooks stay off in read-only turns, default skills are delivered as an index with readable folders instead of native registration, and Codex is covered by fixtures only. Prompt automations with agent task settings use the shared executor and retain the scheduled definition's provider, mode and workspace checks.
