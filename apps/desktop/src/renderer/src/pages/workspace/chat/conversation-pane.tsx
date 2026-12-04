import {
  type DecideDelegationInput,
  type DecideWorkerPlanInput,
  type DecideReviewInput,
  type DesktopReview as Review,
  type DesktopSession as Session,
  type PullRequestReference,
  type RespondApprovalInput,
  providerModelMatches,
  routesToParent,
  type Computer,
  type RunningApp,
  type SubsessionOverview,
} from '@nesvo/contracts';
import type { ModeChoice } from '@/features/session-mode/mode-choices';
import { History } from 'lucide-react';
import {
  directoryLabel,
  providerModes,
  type ProviderState,
  type ProviderStates,
} from '@/entities/session';
import { entityKey } from '@/shared/lib/host-key';
import { TerminalHandoffNotice } from '@/features/session-terminal';
import type { SelectedSkill } from '@/features/select-skill';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { Conversation, type ModelSelection } from '@/widgets/conversation';
import type { FileTarget } from '@/widgets/conversation/message-link-target';
import { Delegations } from '@/widgets/delegations';
import { CoordinatorWakeFooter } from '@/widgets/delegations/coordinator-wake';
import type { useCoordinatorWake } from '@/widgets/delegations/use-coordinator-wake';
import { ChildDecisions } from '@/widgets/child-decisions';
import type { useInboxItems, HostedInboxItem } from '@/features/inbox-rules';
import { StageRecord, type useStageDecisions } from '@/widgets/session-stages';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import type { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import {
  type useSessionWorktreeRecipe,
  WorktreeRecipeCard,
} from '@/features/worktree-recipe';
import { SubsessionBar } from '@/widgets/session-subsessions';
import {
  decideExternalMessage,
  type useSessionIngressHistory,
} from '@/features/session-ingress/use-session-ingress-history';
import {
  SessionIngressDetails,
  SessionIngressItems,
} from '@/features/session-ingress/session-ingress-history';
import type { useProfileStatus } from '@/features/provider-profiles/use-profile-status';
import type { SettingsPage } from '@/widgets/settings';
import { cn } from '@/shared/lib/cn';
import { desktopApi } from '../model/use-sessions';
import { SessionWorkflowChip } from '@/features/session-workflow';
import { attachmentSupport } from '@/features/attach-files/attachment-support';
import type { FileReference } from '@/features/file-mentions/references';
import type { ComposerAttachments } from '@/features/attach-files/use-composer-attachments';
import { McpChip } from '@/features/session-mcp/mcp-chip';
import type { useMcpConnections } from '@/features/session-mcp/use-mcp-connections';
import {
  McpRepositoryNotice,
  RepositoryDecision,
} from '@/features/session-mcp/mcp-repository-notice';
import { PanelBody } from '@/shared/ui/panel';
import type { useMcpConfiguration } from '@/features/session-mcp/use-mcp-configuration';
import { ContextMeter } from '@/features/conversation-context/context-meter';
import type { PullRequestTarget } from '@/entities/pull-request';
import { SidePanel, SidePanelHeader } from '@/shared/ui/side-panel';
import type { Dispatch, SetStateAction, ReactElement } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { ConversationAction } from '@/features/conversation-context/conversation-actions';
import {
  decideChildSteeringInHost,
  validateApprovalRuleInHost,
} from '@/features/session-mode/session-mode-host';

type ConversationPaneProps = {
  visiblePanel:
    | true
    | 'context'
    | 'files'
    | 'diff'
    | 'skills'
    | 'changes'
    | 'details'
    | 'pull-request'
    | 'terminal'
    | 'child-work'
    | null;
  selectedKey: string;
  selected: Session;
  stages: ReturnType<typeof useStageDecisions>;
  sessionTarget: string;
  messageTarget: { id: string } | null;
  workers: Session[];
  selectedApps: readonly RunningApp[];
  selectedComputer: Computer | undefined;
  pullRequestApi: (hostId: string) => ReturnType<typeof desktopApi> | null;
  reviewPullRequest: (target: PullRequestTarget) => void;
  openFiles: () => void;
  setFileLink: Dispatch<
    SetStateAction<
      (FileTarget & { sessionKey: string; request: string }) | null
    >
  >;
  checkMessageFile: (path: string) => Promise<boolean>;
  store: WorkspaceStore;
  select: (id: string, targetId?: string) => void;
  inboxRules: ReturnType<typeof useInboxItems>;
  guardEditor: (proceed: () => void) => void;
  setInboxLink: Dispatch<
    SetStateAction<{
      hostId: string;
      id: string;
    } | null>
  >;
  openInboxNow: () => void;
  openDiff: (reviewId: string, path?: string) => void;
  orchestration: boolean;
  wakeControl: ReturnType<typeof useCoordinatorWake>;
  coordinatorChildren: Session[];
  inspectChild: (child: Session, trigger: HTMLElement, runId?: string) => void;
  feedbackNotice: {
    key: string;
    text: string;
    warning: boolean;
  } | null;
  canSteerSelected: boolean;
  subsessionActivity: SubsessionOverview<Session> | null;
  selectedHostId: string;
  stop: (target?: Session | undefined) => Promise<string>;
  sessionRecipe: ReturnType<typeof useSessionWorktreeRecipe>;
  routeOf: (session: Session) => 'inbox' | 'parent' | 'both';
  reviewDecisionProps: {
    blockedReason: string;
    getBlockedReason: (
      review: Review,
    ) =>
      | ''
      | 'Connect this computer and sync its history before making a decision.'
      | 'Result review is available once this computer’s sessions and workers finish.';
    pending: Record<string, boolean>;
    decisionErrors: Record<string, string>;
    feedbacks: Record<string, string>;
    onFeedback: (reviewId: string, value: string) => void;
    onDecision: (
      review: Review,
      decision: DecideReviewInput['decision'],
      feedback: string,
    ) => undefined;
  };
  openInboxDiff: (review: Review) => void;
  replyToQuestion: (
    session: Session,
    runId: string,
    text: string,
    messageId: string,
  ) => Promise<void>;
  parentStages: ReturnType<typeof useStageDecisions>;
  approvalPending: Record<string, boolean>;
  respondApproval: (
    input: RespondApprovalInput,
    hostId?: string,
  ) => Promise<void>;
  openRuleChanges: (item: HostedInboxItem) => void;
  openRulePullRequest: (
    item: HostedInboxItem,
    reference: PullRequestReference,
  ) => void;
  operationEnabled: boolean;
  delegationPending: Record<string, boolean>;
  restartingWorkers: boolean;
  workerRestartErrors: Record<string, string>;
  continueWorkers: (coordinator: Session, targets: Session[]) => Promise<void>;
  decideDelegation: (
    input: DecideDelegationInput,
    hostId?: string,
  ) => Promise<void>;
  decideWorkerPlan: (
    input: DecideWorkerPlanInput,
    hostId?: string,
  ) => Promise<void>;
  drafts: Record<string, string>;
  selectedSkills: Record<string, SelectedSkill | null>;
  changeSkill: (id: string, skill: SelectedSkill | null) => void;
  sending: boolean;
  finishedWorktree: boolean;
  terminalNames: Record<string, string>;
  terminalPending: string;
  returnFromTerminal: (session: Session) => Promise<void>;
  folderBusy: boolean;
  connection: 'connecting' | 'ready' | 'unavailable';
  selectedProviderState: ProviderState | undefined;
  blockingSession: Session | undefined;
  isAutomationSession: (session: Session) => boolean;
  automationBusy: (session: Session, reportKey?: string) => ReactElement;
  goToSession: (key: string) => void;
  activeRun: Session | undefined;
  errors: Record<string, string>;
  openCostsView: (budgets: boolean) => void;
  changeDraft: (id: string, value: string) => void;
  send: (
    typed?: { text: string; skill: SelectedSkill },
    forceQueue?: boolean,
  ) => Promise<void>;
  runConversationCommand: (
    command: 'clear' | 'compact',
    target: Session,
  ) => Promise<void>;
  referenceDraft: (key: string) => {
    onChange: (items: FileReference[]) => void;
    items: FileReference[];
  };
  changeQueued: (
    target: Session,
    messageId: string,
    action: 'cancel' | 'start',
  ) => Promise<boolean>;
  editQueued: (
    target: Session,
    messageId: string,
    text: string,
  ) => Promise<void>;
  resend: () => Promise<void>;
  sessionStatuses: ProviderStates;
  selectedProfileStatus: ReturnType<typeof useProfileStatus>;
  modelSelections: Record<string, ModelSelection | null>;
  setModelSelections: Dispatch<
    SetStateAction<Record<string, ModelSelection | null>>
  >;
  autonomy: ReturnType<typeof useClaudeAutonomy>;
  pendingModeOf: (target: Session) => ModeChoice | null;
  computerAutonomy: ReturnType<typeof useComputerAutonomy>;
  setModeSelections: Dispatch<
    SetStateAction<Record<string, ModeChoice | null>>
  >;
  setFullAccessTarget: Dispatch<SetStateAction<Session | null>>;
  supportsModes: (hostId: string) => boolean;
  attachmentDraft: (key: string, hostId: string) => ComposerAttachments;
  supportsSessionWorkflow: (hostId: string) => boolean;
  assignWorkflow: (
    session: Session,
    workflow: Session['workflow'],
  ) => Promise<void>;
  openWorkflowEditor: (hostId: string, directory: string, name: string) => void;
  loadEarlier: (key: string) => Promise<boolean>;
  sessionConversationActions: (session: Session) => ConversationAction[];
  supportsMcpTrust: boolean;
  isolatedMcp: boolean;
  mcpConfiguration: ReturnType<typeof useMcpConfiguration>;
  setRepositoryReviewKey: Dispatch<SetStateAction<string | null>>;
  externalEntries: ReturnType<typeof useSessionIngressHistory>;
  setExternalReceipt: Dispatch<
    SetStateAction<{
      key: string;
      id: string;
    } | null>
  >;
  mcpConnections: ReturnType<typeof useMcpConnections>;
  supportsMcp: (hostId: string) => boolean;
  setAccountSettingsHostId: Dispatch<SetStateAction<string | undefined>>;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
};

export function ConversationPane({
  visiblePanel,
  selectedKey,
  selected,
  stages,
  sessionTarget,
  messageTarget,
  workers,
  selectedApps,
  selectedComputer,
  pullRequestApi,
  reviewPullRequest,
  openFiles,
  setFileLink,
  checkMessageFile,
  store,
  select,
  inboxRules,
  guardEditor,
  setInboxLink,
  openInboxNow,
  openDiff,
  orchestration,
  wakeControl,
  coordinatorChildren,
  inspectChild,
  feedbackNotice,
  canSteerSelected,
  subsessionActivity,
  selectedHostId,
  stop,
  sessionRecipe,
  routeOf,
  reviewDecisionProps,
  openInboxDiff,
  replyToQuestion,
  parentStages,
  approvalPending,
  respondApproval,
  openRuleChanges,
  openRulePullRequest,
  operationEnabled,
  delegationPending,
  restartingWorkers,
  workerRestartErrors,
  continueWorkers,
  decideDelegation,
  decideWorkerPlan,
  drafts,
  selectedSkills,
  changeSkill,
  sending,
  finishedWorktree,
  terminalNames,
  terminalPending,
  returnFromTerminal,
  folderBusy,
  connection,
  selectedProviderState,
  blockingSession,
  isAutomationSession,
  automationBusy,
  goToSession,
  activeRun,
  errors,
  openCostsView,
  changeDraft,
  send,
  runConversationCommand,
  referenceDraft,
  changeQueued,
  editQueued,
  resend,
  sessionStatuses,
  selectedProfileStatus,
  modelSelections,
  setModelSelections,
  autonomy,
  pendingModeOf,
  computerAutonomy,
  setModeSelections,
  setFullAccessTarget,
  supportsModes,
  attachmentDraft,
  supportsSessionWorkflow,
  assignWorkflow,
  openWorkflowEditor,
  loadEarlier,
  sessionConversationActions,
  supportsMcpTrust,
  isolatedMcp,
  mcpConfiguration,
  setRepositoryReviewKey,
  externalEntries,
  setExternalReceipt,
  mcpConnections,
  supportsMcp,
  setAccountSettingsHostId,
  setSettingsPage,
}: ConversationPaneProps) {
  return (
    <div
      className={cn(
        'flex min-h-0 min-w-0 flex-1',
        visiblePanel && visiblePanel !== 'pull-request' && 'max-dock:hidden',
      )}
    >
      <Conversation
        key={selectedKey}
        session={selected}
        renderStageRecord={record => (
          <StageRecord session={selected} record={record} actions={stages} />
        )}
        focusTarget={sessionTarget.startsWith('review-') ? '' : sessionTarget}
        messageTarget={messageTarget}
        workers={workers}
        messageLinks={{
          directory: selected.directory,
          ports: new Set(selectedApps.map(app => app.port)),
          hostId: selected.hostId,
          hostName:
            selectedComputer?.name ??
            (selected.hostId === 'local' ? 'Local' : 'Remote computer'),
          local: selected.hostId === 'local',
          pullRequests: pullRequestApi(selected.hostId),
          openPullRequest: reference =>
            reviewPullRequest({ hostId: selected.hostId, reference }),
          openFile: file => {
            openFiles();
            setFileLink({
              ...file,
              sessionKey: selectedKey,
              request: crypto.randomUUID(),
            });
          },
          fileExists: checkMessageFile,
          internalLink: (kind, id, hostId = selected.hostId) => {
            if (kind === 'session') {
              const session = store.sessions.find(
                item => item.id === id && item.hostId === hostId,
              );
              return session
                ? {
                    label: session.title,
                    open: () => select(entityKey(session)),
                  }
                : null;
            }
            const item = inboxRules.items.find(
              item => item.id === id && item.hostId === hostId,
            );
            return item
              ? {
                  label: item.subject,
                  open: () =>
                    guardEditor(() => {
                      setInboxLink({ hostId, id });
                      openInboxNow();
                    }),
                }
              : null;
          },
        }}
        turnReviews={store.reviews.filter(
          review =>
            review.sessionId === selected.id &&
            review.hostId === selected.hostId,
        )}
        onOpenTurnDiff={openDiff}
        onOpenChild={child => select(entityKey(child))}
        childReviewPending={child =>
          orchestration &&
          store.reviews.some(
            review =>
              review.hostId === child.hostId &&
              review.sessionId === child.id &&
              review.runId === child.runId &&
              review.status === 'pending' &&
              !!review.route &&
              routesToParent(review.route),
          )
        }
        coordinatorRecovery={!!wakeControl.state?.continueRequired}
        coordinationFooter={
          wakeControl.state?.pending || wakeControl.state?.effective ? (
            <CoordinatorWakeFooter
              key={selectedKey}
              session={selected}
              children={coordinatorChildren}
              control={wakeControl}
            />
          ) : undefined
        }
        onInspectChild={orchestration ? inspectChild : undefined}
        parentTitle={
          selected.parentId
            ? store.sessions.find(
                parent =>
                  parent.id === selected.parentId &&
                  parent.hostId === selected.hostId,
              )?.title
            : undefined
        }
        steeringFeedback={
          feedbackNotice?.key === selectedKey ? feedbackNotice : undefined
        }
        canSteer={canSteerSelected}
        activityBar={
          subsessionActivity?.visible && (
            <SubsessionBar
              overview={subsessionActivity}
              parentDirectory={selected.directory}
              connected={store.hostReady(selectedHostId)}
              onStopChild={child => void stop(child)}
              onOpen={select}
            />
          )
        }
        preparation={
          sessionRecipe.run ||
          store.sessions.some(
            child =>
              child.parentId === selected.id &&
              child.hostId === selected.hostId,
          ) ||
          inboxRules.items.some(
            item =>
              item.status === 'pending' &&
              item.parentId === selected.id &&
              item.hostId === selected.hostId,
          ) ? (
            <>
              {sessionRecipe.run && (
                <WorktreeRecipeCard
                  {...sessionRecipe}
                  run={sessionRecipe.run}
                  enabled={store.hostReady(selectedHostId)}
                />
              )}
              <ChildDecisions
                parent={selected}
                sessions={store.sessions}
                items={inboxRules.items}
                routeOf={routeOf}
                reviews={store.reviews}
                reviewDecisions={reviewDecisionProps}
                onOpenDiff={openInboxDiff}
                onReply={replyToQuestion}
                enabled={
                  !store.loading &&
                  !store.error &&
                  store.hostReady(selectedHostId)
                }
                stages={parentStages}
                rulePending={inboxRules.pending}
                ruleErrors={inboxRules.errors}
                onRuleDecision={(item, decision) =>
                  void inboxRules.decide(item, decision)
                }
                approvalPending={approvalPending}
                onApproval={(input, hostId) =>
                  void respondApproval(input, hostId)
                }
                onSteeringDecision={decideChildSteeringInHost}
                onOpen={select}
                onOpenChanges={openRuleChanges}
                onOpenPullRequest={openRulePullRequest}
              />
            </>
          ) : undefined
        }
        delegations={
          <Delegations
            session={selected}
            children={workers}
            enabled={operationEnabled}
            worktreeActions={selectedComputer?.capabilities.includes(
              'coordinator-workers',
            )}
            onWorkerWorktree={window.nesvo.workerWorktree}
            pending={delegationPending}
            restartEnabled={
              operationEnabled &&
              !!selectedComputer?.capabilities.includes('worker-restart')
            }
            restartPending={restartingWorkers}
            restartError={workerRestartErrors[entityKey(selected)] ?? ''}
            onContinueWorkers={targets =>
              void continueWorkers(selected, targets)
            }
            onDecision={(delegationId, decision) =>
              selected.runId &&
              void decideDelegation(
                {
                  sessionId: selected.id,
                  runId: selected.runId,
                  delegationId,
                  decision,
                },
                selectedHostId,
              )
            }
            onPlanDecision={(delegationId, decision, correction) =>
              selected.runId &&
              void decideWorkerPlan(
                {
                  sessionId: selected.id,
                  runId: selected.runId,
                  delegationId,
                  decision,
                  ...(correction ? { correction } : {}),
                },
                selectedHostId,
              )
            }
            onSelect={select}
          />
        }
        draft={drafts[selectedKey] ?? ''}
        selectedSkill={selectedSkills[selectedKey] ?? null}
        skillApi={desktopApi(selectedHostId)}
        nativeCommands={
          selected.provider === 'Claude Code' &&
          !!selectedComputer?.capabilities.includes('claude-commands')
        }
        connected={store.hostReady(selectedHostId)}
        onSkillChange={skill => changeSkill(selectedKey, skill)}
        sending={sending}
        finishedWorktree={finishedWorktree}
        handoff={
          selected.externalAttachment ? (
            <TerminalHandoffNotice
              provider={selected.provider}
              attachedAt={selected.externalAttachment.attachedAt}
              terminal={terminalNames[selectedKey] ?? null}
              pending={terminalPending === selectedKey}
              disabled={!store.hostReady(selectedHostId)}
              onReturn={() => void returnFromTerminal(selected)}
            />
          ) : undefined
        }
        canSend={
          !sending &&
          !finishedWorktree &&
          !folderBusy &&
          connection === 'ready' &&
          selectedProviderState?.status?.status === 'ready' &&
          !selectedProviderState.loading &&
          !selectedProviderState.error
        }
        approvalsEnabled={operationEnabled}
        approvalPending={approvalPending}
        validateApprovalRule={validateApprovalRuleInHost}
        onApproval={input =>
          selected.runId &&
          void respondApproval(
            { ...input, sessionId: selected.id, runId: selected.runId },
            selectedHostId,
          )
        }
        otherRunLabel={
          blockingSession && isAutomationSession(blockingSession) ? (
            automationBusy(blockingSession, selectedKey)
          ) : (
            <>
              Waiting for{' '}
              {directoryLabel(
                selected.waitingFor?.directory ??
                  blockingSession?.directory ??
                  selected.directory,
              )}
              {blockingSession && (
                <>
                  {', used by '}
                  <Button
                    type="button"
                    variant="link"
                    size="inline"
                    onClick={() => goToSession(entityKey(blockingSession))}
                  >
                    {blockingSession.title}
                  </Button>
                </>
              )}
            </>
          )
        }
        otherRun={
          folderBusy &&
          activeRun?.id !== selected.id &&
          selected.status !== 'running' &&
          selected.status !== 'stopping'
        }
        error={errors[selectedKey] ?? ''}
        onManageBudget={() => openCostsView(true)}
        onDraft={value => changeDraft(selectedKey, value)}
        onSend={(typed, forceQueue) => void send(typed, forceQueue)}
        onLocalCommand={command =>
          void runConversationCommand(command, selected)
        }
        references={referenceDraft(selectedKey)}
        fileMentionEnabled={
          !!selectedComputer?.capabilities.includes('workspace-file-mentions')
        }
        searchFiles={window.nesvo.searchWorkspaceFiles}
        onStop={() => void stop()}
        canQueue={
          !sending &&
          !finishedWorktree &&
          connection === 'ready' &&
          !selected.workflowStepId
        }
        activeQueueSend={
          !!selectedComputer?.capabilities.includes('queued-send-now')
        }
        onQueuedCancel={messageId =>
          void changeQueued(selected, messageId, 'cancel')
        }
        onQueuedStart={messageId =>
          void changeQueued(selected, messageId, 'start')
        }
        onQueuedEdit={(messageId, text) =>
          void editQueued(selected, messageId, text)
        }
        onResend={() => void resend()}
        statuses={sessionStatuses}
        onRefreshProvider={provider => {
          if (selected.profileId && selected.provider === provider)
            selectedProfileStatus.refresh();
          else void store.refreshProvider(provider, selectedHostId);
        }}
        onOpenProviderSettings={() => {
          setAccountSettingsHostId(selected.hostId);
          setSettingsPage('general');
        }}
        computerName={
          selectedComputer?.name ??
          (selected.hostId === 'local' ? 'Local' : 'Remote computer')
        }
        pendingSelection={modelSelections[selectedKey] ?? null}
        onSelectModel={selection =>
          setModelSelections(previous => ({
            ...previous,
            [selectedKey]: selection,
          }))
        }
        modes={providerModes(
          selected.provider,
          selectedProviderState?.status,
          !!autonomy.data?.fullAccessEnabled &&
            !selected.parentId &&
            !selected.workflowRunId &&
            !selected.scheduledJobId &&
            selected.plan?.status !== 'planning' &&
            selected.plan?.status !== 'plan-ready',
        )}
        pendingMode={pendingModeOf(selected)}
        onSelectMode={mode => {
          if (
            mode === 'full-access' &&
            computerAutonomy.view(selectedHostId)?.autonomy.level === 'full'
          )
            void window.nesvo
              .claudeAutonomy(
                {
                  action: 'confirm-full-access',
                  sessionId: selected.id,
                  directory: selected.directory,
                },
                selectedHostId,
              )
              .then(
                () =>
                  setModeSelections(previous => ({
                    ...previous,
                    [selectedKey]: mode,
                  })),
                () => setFullAccessTarget(selected),
              );
          else if (mode === 'full-access') setFullAccessTarget(selected);
          else
            setModeSelections(previous => ({
              ...previous,
              [selectedKey]: mode,
            }));
        }}
        canChangeMode={supportsModes(selectedHostId)}
        canPlan={
          !!selectedComputer?.capabilities.includes('session-plan-turns')
        }
        attachments={{
          ...attachmentDraft(selectedKey, selectedHostId),
          support: attachmentSupport({
            provider: selected.provider,
            model: modelSelections[selectedKey]?.model ?? selected.model,
            modelLabel:
              selectedProviderState?.status?.models.find(option =>
                providerModelMatches(
                  option,
                  modelSelections[selectedKey]?.model ?? selected.model,
                ),
              )?.label ?? 'This model',
            state: selectedProviderState,
            capabilities: selectedComputer?.capabilities ?? [],
          }),
        }}
        workflowChip={
          <SessionWorkflowChip
            hostId={selected.hostId}
            directory={selected.directory}
            provider={selected.provider}
            assigned={selected.workflow}
            disabled={
              connection !== 'ready' ||
              selected.status === 'running' ||
              selected.status === 'stopping' ||
              selected.role === 'worker'
            }
            unsupported={!supportsSessionWorkflow(selectedHostId)}
            listDefinitions={window.nesvo.workflows.listDefinitions}
            onAssign={workflow => void assignWorkflow(selected, workflow)}
            onOpenEditor={name =>
              openWorkflowEditor(selected.hostId, selected.directory, name)
            }
          />
        }
        onLoadEarlier={() => loadEarlier(selectedKey)}
        contextMeter={
          <ContextMeter
            context={selected.context}
            provider={selected.provider}
            compact={sessionConversationActions(selected).find(
              action => action.id === 'compact',
            )}
          />
        }
        mcpNotice={
          <>
            {supportsMcpTrust && !isolatedMcp && (
              <McpRepositoryNotice
                configuration={mcpConfiguration}
                onReview={() => setRepositoryReviewKey(selectedKey)}
              />
            )}
            <SessionIngressItems
              entries={externalEntries}
              onOpen={id => {
                if (selectedKey) setExternalReceipt({ key: selectedKey, id });
              }}
            />
          </>
        }
        mcpChip={
          <McpChip
            key={selectedKey}
            configuration={mcpConfiguration}
            connections={mcpConnections}
            provider={selected.provider}
            readOnly={['read-only', 'plan'].includes(
              pendingModeOf(selected) ?? selected.mode,
            )}
            isolated={isolatedMcp}
            disabled={connection !== 'ready'}
            unsupported={!supportsMcp(selectedHostId)}
            supportsTrust={supportsMcpTrust}
            readEnabledPlanHooks={
              selected.provider === 'Claude Code' &&
              selectedComputer?.capabilities.includes(
                'readonly-integration-grants',
              )
                ? async () => {
                    const reply = await window.nesvo.readonlyIntegrationGrants(
                      { action: 'read', sessionId: selected.id },
                      selected.hostId,
                    );
                    return reply.action === 'read'
                      ? reply.hooks.filter(hook => hook.enabled).length
                      : 0;
                  }
                : undefined
            }
            onReadOnlySettings={
              selectedComputer?.capabilities.includes(
                'readonly-integration-grants',
              )
                ? () => {
                    setAccountSettingsHostId(selected.hostId);
                    setSettingsPage('permissions');
                  }
                : undefined
            }
          />
        }
      />
    </div>
  );
}

type EmptyConversationPaneProps = {
  store: WorkspaceStore;
};

export function EmptyConversationPane({ store }: EmptyConversationPaneProps) {
  return (
    <section
      className="flex flex-1 items-center justify-center"
      aria-label="Sessions"
    >
      <EmptyState
        icon={History}
        title={store.loading ? 'Loading sessions…' : 'History is unavailable'}
        description={
          store.loading
            ? 'Loading your local history.'
            : 'Reconnect to load your saved sessions.'
        }
      />
    </section>
  );
}

type ConversationDetailsProps = {
  selectedKey: string;
  repositoryReviewKey: string | null;
  creating: boolean;
  reviewRepository:
    | NonNullable<ReturnType<typeof useMcpConfiguration>['list']>['repository']
    | undefined;
  mcpConfiguration: ReturnType<typeof useMcpConfiguration>;
  setRepositoryReviewKey: Dispatch<SetStateAction<string | null>>;
  externalReceipt: {
    key: string;
    id: string;
  } | null;
  selectedHostId: string;
  externalEntries: ReturnType<typeof useSessionIngressHistory>;
  setExternalReceipt: Dispatch<
    SetStateAction<{
      key: string;
      id: string;
    } | null>
  >;
};

export function ConversationDetails({
  selectedKey,
  repositoryReviewKey,
  creating,
  reviewRepository,
  mcpConfiguration,
  setRepositoryReviewKey,
  externalReceipt,
  selectedHostId,
  externalEntries,
  setExternalReceipt,
}: ConversationDetailsProps) {
  return (
    <>
      {' '}
      {selectedKey &&
        selectedKey === repositoryReviewKey &&
        !creating &&
        reviewRepository &&
        mcpConfiguration.showDecision && (
          <SidePanel
            kind="details"
            resizeLabel="Resize repository review"
            focusOnOpen
            onEscape={() => setRepositoryReviewKey(null)}
          >
            <SidePanelHeader
              title="Review repository"
              closeLabel="Close repository review"
              onClose={() => setRepositoryReviewKey(null)}
            />
            <PanelBody className="overflow-y-auto p-3">
              <RepositoryDecision
                key={mcpConfiguration.decisionKey}
                configuration={mcpConfiguration}
                repository={reviewRepository}
                onClose={() => setRepositoryReviewKey(null)}
              />
            </PanelBody>
          </SidePanel>
        )}
      {selectedKey && externalReceipt?.key === selectedKey && !creating && (
        <SessionIngressDetails
          entries={externalEntries}
          selectedId={externalReceipt.id}
          onOpen={id => setExternalReceipt({ key: selectedKey, id })}
          onClose={() => setExternalReceipt(null)}
          onDecide={decision => decideExternalMessage(selectedHostId, decision)}
        />
      )}
    </>
  );
}
