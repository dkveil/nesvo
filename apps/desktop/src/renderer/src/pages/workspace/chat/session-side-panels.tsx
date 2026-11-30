import {
  lazy,
  Suspense,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from 'react';
import type {
  DesktopReview as Review,
  DesktopSession as Session,
  Computer,
  RunningApp,
  SubsessionEntry,
} from '@nesvo/contracts';
import {
  BookOpen,
  FileCode2,
  FolderOpen,
  GitCompareArrows,
  WifiOff,
} from 'lucide-react';
import { entityKey } from '@/shared/lib/host-key';
import { Button } from '@/shared/ui/button';
import { RunningAppsSection } from '@/features/running-apps/running-apps-chip';
import type { useGitBranch } from '@/features/git-branch/use-git-branch';
import { EmptyState } from '@/shared/ui/empty-state';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { StatusMessage } from '@/shared/ui/status-message';
import type { FileTarget } from '@/widgets/conversation/message-link-target';
import { ChildWorkDrawer } from '@/widgets/delegations/child-work-drawer';
import { CoordinatorWakeSetting } from '@/widgets/delegations/coordinator-wake';
import type { useCoordinatorWake } from '@/widgets/delegations/use-coordinator-wake';
import { PermissionRules } from '@/features/session-mode/permission-rules';
import type { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import { ClaudeTerminal } from '@/widgets/claude-terminal';
import { SessionDetails } from '@/widgets/session-details';
import {
  type useSessionWorktreeRecipe,
  WorktreeRecipeResources,
} from '@/features/worktree-recipe';
import {
  ContextSection,
  WorkflowSection,
  SessionCard,
  UsageSection,
  PullRequestSection,
  SubsessionsSection,
} from '@/widgets/session-card';
import type { SettingsPage } from '@/widgets/settings';
import { desktopApi } from '../use-sessions';
import type { AgentCommentTarget } from '@/features/code-comments/agent-target';
import { ChangesRow } from '@/features/session-changes/changes-row';
import { PullRequestCard } from '@/features/session-pull-request/pull-request-card';
import type { PullRequestTarget } from '@/entities/pull-request';
import type { useProviderUsage } from '../use-provider-usage';
import { PanelPlaceholder } from '../panel-placeholder';
import { SidePanel, SidePanelHeader } from '@/shared/ui/side-panel';
import type {
  WorkspaceStore,
  WorkflowRunSnapshot,
  ChildWorkTarget,
} from '@/pages/workspace/model/types';

type SessionSidePanelsProps = {
  cardOpen: boolean;
  selectedComputer: Computer | undefined;
  connection: 'connecting' | 'ready' | 'unavailable';
  cardSession: Session | null;
  cardRun: WorkflowRunSnapshot | undefined;
  branch: ReturnType<typeof useGitBranch>;
  pullRequestApi: (hostId: string) => ReturnType<typeof desktopApi> | null;
  pullRequestBlockedReason: (hostId: string) => string;
  reviewPullRequest: (target: PullRequestTarget) => void;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  openFiles: () => void;
  supportsAutonomy: (hostId: string) => boolean;
  contextTrigger: RefObject<HTMLButtonElement | null>;
  setPanel: Dispatch<
    SetStateAction<
      | 'diff'
      | 'files'
      | 'skills'
      | 'pull-request'
      | 'changes'
      | 'terminal'
      | 'details'
      | 'context'
      | 'child-work'
      | null
    >
  >;
  store: WorkspaceStore;
  supportsSessionChanges: (hostId: string) => boolean;
  openChanges: () => void;
  runAssignedWorkflow: (session: Session) => Promise<void>;
  closeCard: () => void;
  selectedRunSteps: WorkspaceStore['workflowSteps'][number][];
  selectedHostId: string;
  workflowPending: Record<string, boolean>;
  workflowErrors: Record<string, string>;
  controlWorkflow: (
    action: 'stop' | 'resume' | 'confirm',
    stepId?: string,
  ) => Promise<void>;
  openInbox: () => void;
  select: (id: string, targetId?: string) => void;
  subsessions: SubsessionEntry<Session>[];
  stop: (target?: Session | undefined) => Promise<string>;
  selectedApps: readonly RunningApp[];
  portOwner: (id: string) => string;
  usage: ReturnType<typeof useProviderUsage>;
  orchestration: boolean;
  coordinatorChildren: Session[];
  wakeControl: ReturnType<typeof useCoordinatorWake>;
  panel:
    | 'diff'
    | 'files'
    | 'skills'
    | 'pull-request'
    | 'changes'
    | 'terminal'
    | 'details'
    | 'context'
    | 'child-work'
    | null;
  selected: Session | undefined;
  childWork: ChildWorkTarget | null;
  inspectedChild: Session | null | undefined;
  closeDiff: () => void;
  selectNow: (id: string, targetId?: string) => void;
  setMessageTarget: Dispatch<SetStateAction<{ id: string } | null>>;
  openDiff: (reviewId: string, path?: string) => void;
  browsing: boolean;
  creating: boolean;
  autonomy: ReturnType<typeof useClaudeAutonomy>;
  selectedKey: string;
  openPullRequestSurface: (target: PullRequestTarget) => void;
  sessionRecipe: ReturnType<typeof useSessionWorktreeRecipe>;
  diffReview: Review | undefined;
  diffTarget: {
    reviewId: string;
    path?: string;
  } | null;
  setDiffTarget: Dispatch<
    SetStateAction<{
      reviewId: string;
      path?: string;
    } | null>
  >;
  agentCommentsFor: (
    target: Session | null,
    preferred: boolean,
    onAdded: (target: Session) => void,
  ) => AgentCommentTarget;
  fileLink: (FileTarget & { sessionKey: string; request: string }) | null;
  rememberDiffTrigger: (trigger: HTMLElement | null) => void;
};

export function SessionSidePanels({
  cardOpen,
  selectedComputer,
  connection,
  cardSession,
  cardRun,
  branch,
  pullRequestApi,
  pullRequestBlockedReason,
  reviewPullRequest,
  setSettingsPage,
  openFiles,
  supportsAutonomy,
  contextTrigger,
  setPanel,
  store,
  supportsSessionChanges,
  openChanges,
  runAssignedWorkflow,
  closeCard,
  selectedRunSteps,
  selectedHostId,
  workflowPending,
  workflowErrors,
  controlWorkflow,
  openInbox,
  select,
  subsessions,
  stop,
  selectedApps,
  portOwner,
  usage,
  orchestration,
  coordinatorChildren,
  wakeControl,
  panel,
  selected,
  childWork,
  inspectedChild,
  closeDiff,
  selectNow,
  setMessageTarget,
  openDiff,
  browsing,
  creating,
  autonomy,
  selectedKey,
  openPullRequestSurface,
  sessionRecipe,
  diffReview,
  diffTarget,
  setDiffTarget,
  agentCommentsFor,
  fileLink,
  rememberDiffTrigger,
}: SessionSidePanelsProps) {
  return (
    <>
      {' '}
      {cardOpen && (
        <SessionCard
          id="session-card"
          computer={selectedComputer}
          connection={connection}
          session={cardSession}
          run={cardRun}
          gitBranch={branch}
          pullRequest={
            cardSession?.pullRequest && (
              <PullRequestSection
                hostId={cardSession.hostId}
                reference={cardSession.pullRequest}
                api={pullRequestApi(cardSession.hostId)}
                unavailableReason={pullRequestBlockedReason(cardSession.hostId)}
                onReview={() => {
                  if (cardSession.pullRequest)
                    reviewPullRequest({
                      hostId: cardSession.hostId,
                      reference: cardSession.pullRequest,
                    });
                }}
              />
            )
          }
          onComputers={() => setSettingsPage('computers')}
          onFiles={openFiles}
          onPermissions={
            cardSession?.provider === 'Claude Code' &&
            supportsAutonomy(cardSession.hostId)
              ? () => {
                  rememberDiffTrigger(contextTrigger.current);
                  setPanel('context');
                }
              : undefined
          }
          changes={
            cardSession &&
            store.hostReady(cardSession.hostId) &&
            supportsSessionChanges(cardSession.hostId) && (
              <ChangesRow
                session={cardSession}
                api={desktopApi(cardSession.hostId)}
                onOpen={openChanges}
              />
            )
          }
          onRunWorkflow={() =>
            cardSession && void runAssignedWorkflow(cardSession)
          }
          onClose={closeCard}
          workflow={
            cardRun && (
              <WorkflowSection
                key={entityKey(cardRun)}
                run={cardRun}
                hostId={cardRun.hostId}
                gateRulesEnabled={store.computers.some(
                  computer =>
                    computer.id === cardRun.hostId &&
                    computer.capabilities.includes('gate-rules'),
                )}
                steps={selectedRunSteps}
                connected={store.hostReady(selectedHostId)}
                pending={!!workflowPending[entityKey(cardRun)]}
                error={workflowErrors[entityKey(cardRun)] ?? ''}
                api={window.nesvo.workflows}
                onStop={() => void controlWorkflow('stop')}
                onResume={() => void controlWorkflow('resume')}
                onConfirmAction={stepId =>
                  void controlWorkflow('confirm', stepId)
                }
                onInbox={openInbox}
                onSession={select}
              />
            )
          }
          workers={
            cardSession && (
              <SubsessionsSection
                entries={subsessions}
                parentDirectory={cardSession.directory}
                connected={store.hostReady(selectedHostId)}
                onSession={select}
                onStop={child => void stop(child)}
              />
            )
          }
          servers={
            cardSession &&
            selectedApps.length > 0 && (
              <RunningAppsSection
                apps={selectedApps}
                owner={portOwner}
                local={selectedHostId === 'local'}
              />
            )
          }
          usage={
            <UsageSection
              states={usage.states}
              connected={store.hostReady(selectedHostId)}
            />
          }
          coordination={
            orchestration &&
            coordinatorChildren.length > 0 && (
              <CoordinatorWakeSetting
                id="session-coordinator-wake"
                label="Resume when children finish"
                control={wakeControl}
              />
            )
          }
          context={
            cardSession && (
              <ContextSection
                context={cardSession.context}
                provider={cardSession.provider}
              />
            )
          }
        />
      )}
      {panel === 'child-work' &&
        selected &&
        childWork &&
        inspectedChild &&
        childWork.coordinatorId === selected.id &&
        childWork.hostId === selected.hostId && (
          <ChildWorkDrawer
            key={entityKey(inspectedChild) + ':' + childWork.runId}
            coordinator={selected}
            child={inspectedChild}
            runId={childWork.runId}
            api={window.nesvo}
            connected={store.hostReady(childWork.hostId)}
            review={store.reviews.find(
              review =>
                review.hostId === childWork.hostId &&
                review.sessionId === childWork.childId &&
                review.runId === childWork.runId,
            )}
            onClose={closeDiff}
            onOpen={messageId => {
              selectNow(entityKey(inspectedChild));
              if (messageId) setMessageTarget({ id: messageId });
            }}
            onDiff={review => {
              selectNow(entityKey(inspectedChild));
              openDiff(review.id);
            }}
          />
        )}
      {panel === 'context' && !browsing && !creating && selected && (
        <SidePanel
          kind="context"
          resizeLabel="Resize context panel"
          role="dialog"
          aria-label="Context"
          focusOnOpen
          onEscape={closeDiff}
        >
          <SidePanelHeader
            title="Context"
            closeLabel="Close context"
            onClose={closeDiff}
          />
          <ScrollArea className="min-h-0 flex-1">
            <SessionDetails
              session={selected}
              permissions={
                selected.provider === 'Claude Code' &&
                autonomy.data && (
                  <PermissionRules
                    key={selectedKey}
                    rules={autonomy.data.rules.filter(rule => {
                      if (rule.scope === 'session')
                        return rule.sessionId === selected.id;
                      const folder = selected.directory.replaceAll('\\', '/');
                      const project = rule.directory
                        .replaceAll('\\', '/')
                        .replace(/\/$/, '');
                      return (
                        folder === project || folder.startsWith(project + '/')
                      );
                    })}
                    onRemove={async id => {
                      await autonomy.execute({
                        action: 'remove-rule',
                        id,
                      });
                    }}
                  />
                )
              }
            >
              <RunningAppsSection
                apps={selectedApps}
                owner={portOwner}
                local={selected.hostId === 'local'}
              />
              {selected.pullRequest && (
                <PullRequestCard
                  hostId={selectedHostId}
                  reference={selected.pullRequest}
                  api={pullRequestApi(selectedHostId)}
                  unavailableReason={pullRequestBlockedReason(selectedHostId)}
                  onReview={next =>
                    reviewPullRequest({
                      hostId: selectedHostId,
                      reference: next,
                    })
                  }
                  onOpen={next =>
                    openPullRequestSurface({
                      hostId: selectedHostId,
                      reference: next,
                    })
                  }
                />
              )}

              {sessionRecipe.run && (
                <WorktreeRecipeResources
                  run={sessionRecipe.run}
                  runningApps={selectedApps.filter(
                    app => app.sessionId === selected.id,
                  )}
                  local={selectedComputer?.kind === 'local'}
                />
              )}
            </SessionDetails>
          </ScrollArea>
        </SidePanel>
      )}
      {(panel === 'files' || panel === 'skills') &&
        !browsing &&
        !creating &&
        selected &&
        !store.hostReady(selectedHostId) && (
          <PanelPlaceholder
            onClose={closeDiff}
            kind={panel === 'files' ? 'files-tree' : 'skills'}
            icon={panel === 'files' ? FolderOpen : BookOpen}
            title={panel === 'files' ? 'Files' : 'Shared library'}
          >
            <EmptyState
              size="sm"
              icon={WifiOff}
              title="This computer is offline"
              description="Current files and skills are unavailable; saved conversations and result diffs remain readable."
              action={
                <Button variant="outline" onClick={closeDiff}>
                  Close panel
                </Button>
              }
            />
          </PanelPlaceholder>
        )}
      {panel === 'diff' && !creating && diffReview && diffTarget && (
        <Suspense
          fallback={
            <PanelPlaceholder
              onClose={closeDiff}
              kind="diff"
              icon={FileCode2}
              title="Saved diff"
            >
              <StatusMessage tone="loading" layout="padded">
                Loading saved diff…
              </StatusMessage>
            </PanelPlaceholder>
          }
        >
          <ReviewDiff
            key={entityKey(diffReview)}
            review={diffReview}
            selectedPath={diffTarget.path}
            onSelectPath={path =>
              setDiffTarget({ reviewId: diffReview.id, path })
            }
            onClose={closeDiff}
            onFiles={() => setPanel('files')}
            agentComments={agentCommentsFor(
              store.sessions.find(
                session =>
                  session.id === diffReview.sessionId &&
                  session.hostId === diffReview.hostId,
              ) ?? null,
              true,
              () => undefined,
            )}
          />
        </Suspense>
      )}
      {panel === 'files' &&
        !browsing &&
        !creating &&
        selected &&
        store.hostReady(selectedHostId) && (
          <Suspense
            fallback={
              <PanelPlaceholder
                onClose={closeDiff}
                kind="files-tree"
                icon={FolderOpen}
                title="Files"
              >
                <StatusMessage tone="loading" layout="padded">
                  Loading files…
                </StatusMessage>
              </PanelPlaceholder>
            }
          >
            <WorkspaceFiles
              key={
                fileLink?.sessionKey === selectedKey
                  ? fileLink.request
                  : selectedKey
              }
              initialFile={
                fileLink?.sessionKey === selectedKey ? fileLink : undefined
              }
              session={selected}
              api={desktopApi(selectedHostId)}
              savedVersion={diffReview?.version}
              onSavedDiff={() => setPanel('diff')}
              onClose={closeDiff}
            />
          </Suspense>
        )}
    </>
  );
}

type SessionToolPanelsProps = {
  panel:
    | 'diff'
    | 'files'
    | 'skills'
    | 'pull-request'
    | 'changes'
    | 'terminal'
    | 'details'
    | 'context'
    | 'child-work'
    | null;
  browsing: boolean;
  creating: boolean;
  selected: Session | undefined;
  selectedKey: string;
  store: WorkspaceStore;
  selectedHostId: string;
  closeDiff: () => void;
  supportsSessionChanges: (hostId: string) => boolean;
  agentCommentsFor: (
    target: Session | null,
    preferred: boolean,
    onAdded: (target: Session) => void,
  ) => AgentCommentTarget;
};

export function SessionToolPanels({
  panel,
  browsing,
  creating,
  selected,
  selectedKey,
  store,
  selectedHostId,
  closeDiff,
  supportsSessionChanges,
  agentCommentsFor,
}: SessionToolPanelsProps) {
  return (
    <>
      {' '}
      {panel === 'terminal' &&
        !browsing &&
        !creating &&
        selected?.provider === 'Claude Code' && (
          <ClaudeTerminal
            key={selectedKey}
            session={selected}
            connected={store.hostReady(selectedHostId)}
            onClose={closeDiff}
          />
        )}
      {panel === 'changes' &&
        !browsing &&
        !creating &&
        selected &&
        store.hostReady(selectedHostId) &&
        supportsSessionChanges(selectedHostId) && (
          <Suspense
            fallback={
              <PanelPlaceholder
                onClose={closeDiff}
                kind="changes"
                icon={GitCompareArrows}
                title="Changes"
              >
                <StatusMessage tone="loading" layout="padded">
                  Loading changes…
                </StatusMessage>
              </PanelPlaceholder>
            }
          >
            <SessionChangesPanel
              key={selectedKey}
              session={selected}
              api={desktopApi(selectedHostId)}
              agentComments={agentCommentsFor(selected, true, () => undefined)}
              onClose={closeDiff}
            />
          </Suspense>
        )}
      {panel === 'skills' &&
        !browsing &&
        !creating &&
        selected &&
        store.hostReady(selectedHostId) && (
          <Suspense
            fallback={
              <PanelPlaceholder
                onClose={closeDiff}
                kind="skills"
                icon={BookOpen}
                title="Shared library"
              >
                <StatusMessage tone="loading" layout="padded">
                  Loading skills…
                </StatusMessage>
              </PanelPlaceholder>
            }
          >
            <SessionSkills
              key={selectedKey}
              session={selected}
              api={desktopApi(selectedHostId)}
              onClose={closeDiff}
            />
          </Suspense>
        )}
    </>
  );
}

const ReviewDiff = lazy(() => import('@/widgets/review-diff'));

const WorkspaceFiles = lazy(() => import('@/widgets/workspace-files'));

const SessionChangesPanel = lazy(() => import('@/widgets/session-changes'));

const SessionSkills = lazy(() => import('@/widgets/session-skills'));
