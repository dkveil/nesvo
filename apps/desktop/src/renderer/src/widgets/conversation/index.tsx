import { Heading } from '@/shared/ui/heading';
import { isCostBudgetRefusal } from '@/shared/lib/cost-budget-refusal';
import { Badge } from '@/shared/ui/badge';
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ArrowDown, ListEnd, Square } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import {
  delegationActivityTitle,
  hasEarlierMessages,
  providerModelMatches,
  sessionControlToolTitle,
  windowOffset,
} from '@nesvo/contracts';
import type {
  SessionStageRecord,
  DesktopApi,
  ReasoningEffort,
  RespondApprovalInput,
  SessionMode,
} from '@nesvo/contracts';
import {
  effortLabel,
  modelLabel,
  directoryLabel,
  statusLabels,
  type Provider,
  type ProviderStates,
  type Session,
} from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { DisabledHint } from '@/shared/ui/disabled-hint';
import { ComposerSend, SessionComposer } from '@/shared/ui/composer';
import { Text } from '@/shared/ui/text';
import { IconButton } from '@/shared/ui/icon-button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { Separator } from '@/shared/ui/separator';
import { StatusMessage } from '@/shared/ui/status-message';
import { Hint } from '@/shared/ui/tooltip';
import {
  ComposerEditor,
  type ComposerEditorHandle,
} from '@/shared/ui/composer-editor';
import { SelectSkill, type SelectedSkill } from '@/features/select-skill';
import { SelectedSkillChip } from '@/features/select-skill/selected-skill-chip';
import { ModelPicker } from '@/features/new-thread/model-picker';
import {
  localCommandOf,
  type LocalCommand,
} from '@/features/select-skill/local-commands';
import { DecisionCard } from '@/entities/review/decision-card';
import { HelperText } from '@/shared/ui/helper-text';
import { automationRefusal } from '@/features/session-mode/automation-refusal';
import { ApprovalActions } from '@/features/session-mode/approval-actions';
import type { ValidateApprovalRule } from '@/features/session-mode/session-mode-host';
import { ModeSwitch } from '@/features/session-mode/mode-switch';
import { isModeCycleShortcut } from '@/features/session-mode/cycle-mode';
import {
  cycleModeChoice,
  offeredChoices,
  type ModeChoice,
} from '@/features/session-mode/mode-choices';
import { choiceLabel } from '@/features/session-mode/mode-choice-labels';
import { mcpChangeLabel } from '@/features/session-mcp/mcp-labels';
import { resolveProviderEffort } from '@/features/new-thread/reasoning-effort';
import { entityKey } from '@/shared/lib/host-key';
import { AttachButton } from '@/features/attach-files/attach-button';
import { AttachmentPreviewProvider } from '@/features/attach-files/attachment-preview';
import { AttachmentTray } from '@/features/attach-files/attachment-tray';
import { composerTokens } from '@/features/attach-files/composer-tokens';
import type { AttachmentSupport } from '@/features/attach-files/attachment-support';
import { codeCommentTokens } from '@/features/code-comments/composer-tokens';
import {
  placeCodeComments,
  shiftCodeComments,
  useCodeComments,
} from '@/features/code-comments/store';
import type { ComposerAttachments } from '@/features/attach-files/use-composer-attachments';
import {
  expandReferences,
  placeReferences,
  referenceLimit,
  referenceTokens,
  removeTextPlacement,
  type ReferenceDraft,
} from '@/features/file-mentions/references';
import { useFileMentionPicker } from '@/features/file-mentions/use-file-mention-picker';
import { MessageBody } from './message-body';
import { MessageBubble } from '@/shared/ui/message-bubble';
import { interruptionLabels } from './interruption-labels';
import { failureTitle } from './failure-notice-copy';
import { DisconnectDetails, FailureNotice } from './failure-notice';
import { MessageArticle } from './message-article';
import { isDelegationReply } from '@/entities/session/delegation-reply';
import {
  MessageLinkContext,
  type MessageLinkScope,
} from './message-link-context';
import type { Review } from '@/entities/review';
import { TurnChanges } from './turn-changes';
import {
  activeChild,
  inlineWorkerIds,
} from '@/widgets/delegations/worker-status';
import { TurnChildren } from './turn-children';

const MESSAGE_MAX_LENGTH = 32000;
const PASTE_NOTICE_MS = 5000;
const MODE_NOTICE_MS = 4000;
const NEAR_BOTTOM_PX = 96;
const ANNOUNCED_REPLY_LENGTH = 280;
const EAGER_TAIL_MESSAGES = 8;
const noActivities: Session['activities'] = [];
const composerColumn = { maxWidth: 'var(--conversation-max-width)' };
const feedColumn = {
  maxWidth: 'calc(var(--conversation-max-width) + 2.5rem)',
};

type ConversationAttachments = ComposerAttachments & {
  support: AttachmentSupport;
};

export type ModelSelection = {
  model: string;
  effort: ReasoningEffort | null;
};

export type ConversationProps = {
  session: Session;
  focusTarget: string;
  messageTarget: { id: string } | null;
  workers: Session[];
  activityBar?: ReactNode;
  coordinationFooter?: ReactNode;
  coordinatorRecovery?: boolean;
  delegations: ReactNode;
  preparation?: ReactNode;
  messageLinks?: MessageLinkScope;
  turnReviews: Review[];
  onOpenTurnDiff: (id: string, path?: string) => void;
  onOpenChild: (session: Session) => void;
  childReviewPending?: (session: Session) => boolean;
  onInspectChild?: (
    session: Session,
    trigger: HTMLElement,
    runId?: string,
  ) => void;
  steeringFeedback?: { text: string; warning: boolean };
  canSteer?: boolean;
  parentTitle?: string;
  draft: string;
  selectedSkill: SelectedSkill | null;
  connected: boolean;
  skillApi: Pick<DesktopApi, 'discoverSkills'> &
    Partial<Pick<DesktopApi, 'listClaudeCommands'>>;
  nativeCommands?: boolean;
  onSkillChange: (skill: SelectedSkill | null) => void;
  sending: boolean;
  canSend: boolean;
  otherRun: boolean;
  otherRunLabel?: ReactNode;
  approvalsEnabled: boolean;
  approvalPending: Record<string, boolean>;
  validateApprovalRule: ValidateApprovalRule;
  onApproval: (
    decision: Omit<RespondApprovalInput, 'sessionId' | 'runId' | 'fingerprint'>,
  ) => void;
  error: string;
  onManageBudget: () => void;
  onDraft: (value: string) => void;
  onSend: (
    typed?: { text: string; skill: SelectedSkill },
    forceQueue?: boolean,
  ) => void;
  onStop: () => void;
  onLocalCommand: (command: Exclude<LocalCommand, 'model'>) => void;
  references: ReferenceDraft;
  fileMentionEnabled: boolean;
  searchFiles: DesktopApi['searchWorkspaceFiles'];
  onResend: () => void;
  canQueue: boolean;
  activeQueueSend: boolean;
  finishedWorktree?: boolean;
  handoff?: ReactNode;
  onQueuedCancel: (messageId: string) => void;
  onQueuedStart: (messageId: string) => void;
  onQueuedEdit: (messageId: string, text: string) => void;
  statuses: ProviderStates;
  onRefreshProvider: (provider: Provider) => void;
  onOpenProviderSettings?: () => void;
  computerName: string;
  pendingSelection: ModelSelection | null;
  onSelectModel: (selection: ModelSelection | null) => void;
  modes: SessionMode[];
  pendingMode: ModeChoice | null;
  onSelectMode: (mode: ModeChoice | null) => void;
  canChangeMode: boolean;
  canPlan?: boolean;
  workflowChip?: ReactNode;
  mcpChip?: ReactNode;
  mcpNotice?: ReactNode;
  contextMeter?: ReactNode;
  onLoadEarlier: () => Promise<boolean>;
  attachments: ConversationAttachments;
  renderStageRecord?: (record: SessionStageRecord) => ReactNode;
};

export function Conversation({
  session,
  focusTarget,
  messageTarget,
  workers,
  activityBar,
  coordinationFooter,
  coordinatorRecovery,
  delegations,
  preparation,
  messageLinks,
  turnReviews,
  onOpenTurnDiff,
  onOpenChild,
  childReviewPending,
  onInspectChild,
  steeringFeedback,
  canSteer,
  parentTitle,
  draft,
  selectedSkill,
  connected,
  skillApi,
  nativeCommands = false,
  onSkillChange,
  sending,
  canSend,
  otherRun,
  otherRunLabel,
  approvalsEnabled,
  approvalPending,
  validateApprovalRule,
  onApproval,
  error,
  onManageBudget,
  onDraft,
  onSend,
  onStop,
  onLocalCommand,
  references,
  fileMentionEnabled,
  searchFiles,
  onResend,
  canQueue,
  activeQueueSend,
  finishedWorktree,
  handoff,
  onQueuedCancel,
  onQueuedStart,
  onQueuedEdit,
  statuses,
  onRefreshProvider,
  onOpenProviderSettings,
  computerName,
  pendingSelection,
  onSelectModel,
  modes,
  pendingMode,
  onSelectMode,
  canChangeMode,
  canPlan = false,
  workflowChip,
  mcpChip,
  mcpNotice,
  contextMeter,
  onLoadEarlier,
  attachments,
  renderStageRecord,
}: ConversationProps) {
  const bottom = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const sessionKey = entityKey(session);
  const codeComments = useCodeComments(sessionKey);
  const messageInput = useRef<ComposerEditorHandle>(null);
  const removePromptText = (start: number, end: number) => {
    onDraft(draft.slice(0, start) + draft.slice(end));
    attachments.onPlace(
      removeTextPlacement(
        attachments.items.map(item => ({
          id: item.localId,
          offset: item.offset,
        })),
        start,
        end,
      ),
    );
    placeCodeComments(
      sessionKey,
      removeTextPlacement(
        codeComments.map(item => ({
          id: item.comment.id,
          offset: item.offset,
        })),
        start,
        end,
      ),
    );
    return removeTextPlacement(references.items, start, end);
  };
  const mentions = useFileMentionPicker({
    scope: { sessionId: session.id },
    hostId: session.hostId,
    api: searchFiles,
    enabled: connected && fileMentionEnabled,
    value: draft,
    onPick: (path, start, end) => {
      if (references.items.length >= referenceLimit) {
        attachments.onNotice(
          `Reference up to ${referenceLimit} files per message.`,
        );
        return;
      }
      const { offsets } = removePromptText(start, end);
      references.onChange([
        ...references.items.map(item => ({
          ...item,
          offset: offsets[item.id] ?? item.offset,
        })),
        { id: crypto.randomUUID(), path, offset: start },
      ]);
    },
  });
  const [modelOpen, setModelOpen] = useState(false);
  const runLocalCommand = (command: LocalCommand) => {
    const prefix = /^\s*\/[^\s]*\s?/.exec(draft)?.[0];
    if (prefix) placeReferences(references, removePromptText(0, prefix.length));
    if (command === 'model') requestAnimationFrame(() => setModelOpen(true));
    else onLocalCommand(command);
  };
  const latestDraft = useRef(draft);
  useEffect(() => {
    latestDraft.current = draft;
  }, [draft]);
  const followOutput = useRef(true);
  const jumping = useRef(false);
  const [jumpSessionId, setJumpSessionId] = useState('');
  const [recallState, setRecall] = useState<{
    sessionId: string;
    index: number;
    text: string;
  } | null>(null);
  const recall = recallState?.sessionId === session.id ? recallState : null;
  const [pasteTruncated, setPasteTruncated] = useState(false);
  const pasteTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pasteTimer.current), []);
  const [modeNotice, setModeNotice] = useState('');
  const modeNoticeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(modeNoticeTimer.current), []);
  const firstIndex = windowOffset(session);
  const earlierAvailable = hasEarlierMessages(session);
  const earlierMarker = useRef<HTMLDivElement>(null);
  const loadingEarlierRef = useRef(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [earlierError, setEarlierError] = useState('');
  const showEarlier = async () => {
    if (loadingEarlierRef.current) return;
    loadingEarlierRef.current = true;
    setLoadingEarlier(true);
    setEarlierError('');
    try {
      await onLoadEarlier();
    } catch {
      setEarlierError(
        'Earlier messages could not be loaded. Check the connection and try again.',
      );
    } finally {
      loadingEarlierRef.current = false;
      setLoadingEarlier(false);
    }
  };
  const showEarlierRef = useRef(showEarlier);
  useEffect(() => {
    showEarlierRef.current = showEarlier;
  });
  useEffect(() => {
    const marker = earlierMarker.current;
    if (!marker || !earlierAvailable || earlierError) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && !followOutput.current)
        void showEarlierRef.current();
    });
    observer.observe(marker);
    return () => observer.disconnect();
  }, [earlierAvailable, earlierError, firstIndex, session.id]);
  const running = session.status === 'running' || session.status === 'stopping';
  const queueSendDisabled =
    session.pendingApprovals.length > 0 ||
    session.status === 'stopping' ||
    !!session.externalAttachment ||
    (running ? !activeQueueSend || !canQueue : !canSend);
  const queueSendReason = session.pendingApprovals.length
    ? 'Resolve the pending operation approval before sending.'
    : running && !activeQueueSend
      ? 'Update this computer’s host to send queued messages during a turn.'
      : session.status === 'stopping'
        ? 'Wait for the turn to finish stopping.'
        : '';
  const queueing = running || otherRun;
  const [dragging, setDragging] = useState(false);
  const uploading = attachments.items.some(item => item.status === 'uploading');
  const attachmentFailed = attachments.items.some(
    item => item.status === 'failed',
  );
  const attachmentsReady = !uploading && !attachmentFailed;
  const expandedTooLong =
    references.items.length > 0 &&
    expandReferences(draft, references.items, 0).text.length >
      MESSAGE_MAX_LENGTH;
  const canSubmit =
    (queueing ? canQueue : canSend) && attachmentsReady && !expandedTooLong;
  const hasMessage = !!draft.trim() || !!references.items.length;
  const steerDraft =
    canSteer && !codeComments.length && !draft.trimStart().startsWith('/');
  const addFiles = (files: File[], offset?: number | null) => {
    if (attachments.support.enabled)
      attachments.onAdd(
        files,
        offset ?? messageInput.current?.selection().start ?? draft.length,
        attachments.support,
      );
    else
      attachments.onNotice(
        `Files cannot be attached in this session. ${attachments.support.reason}`,
      );
  };
  const groupRun =
    !session.parentId &&
    (session.delegations.some(
      delegation =>
        delegation.runId === session.runId &&
        (delegation.status === 'pending' || delegation.childSessionId),
    ) ||
      workers.some(worker => worker.parentRunId === session.runId));
  const workersByAge = workers.toSorted(
    (left, right) =>
      left.createdAt.localeCompare(right.createdAt) ||
      left.id.localeCompare(right.id),
  );
  const inlineWorkers = inlineWorkerIds(session, workers);
  const wait = session.coordinatorWait;
  const waitingChildren =
    running && wait?.runId === session.runId && !wait.away
      ? workersByAge.filter(
          worker =>
            (wait.workers.length
              ? wait.workers.some(item => item.sessionId === worker.id)
              : worker.parentRunId === session.runId) &&
            (activeChild(worker) || worker.queue.some(item => !item.held)),
        )
      : [];
  const waitingLabel = waitingChildren.length
    ? 'Waiting on ' +
      waitingChildren.length +
      (waitingChildren.length === 1 ? ' child session' : ' child sessions')
    : '';
  const waitingTitles = waitingChildren.map(child => child.title).join(', ');
  const stopLabel = groupRun ? 'Stop group' : 'Stop';
  const stopText =
    session.status === 'stopping'
      ? groupRun
        ? 'Stopping group…'
        : 'Stopping…'
      : stopLabel;
  const threadStarts = new Set(session.providerThreadStarts);
  const compactedAt = new Set(
    session.compactions.map(compaction => compaction.index),
  );
  const runWithoutMessages =
    running &&
    !session.messages.some(
      message => message.runId === session.runId && message.author === 'agent',
    );
  const empty =
    session.messageCount === 0 &&
    !session.pendingClaudeFork &&
    threadStarts.size === 0 &&
    !running &&
    !session.error &&
    !error &&
    session.pendingApprovals.length === 0 &&
    session.delegations.length === 0 &&
    session.queue.length === 0 &&
    !preparation;
  const providerState = statuses[session.provider];
  const labelFor = (id: string) =>
    providerState.status?.models.find(option =>
      providerModelMatches(option, id),
    )?.label ?? modelLabel(id);
  const selectionChanges = new Map<string, string>();
  let recorded: Session['messages'][number] | undefined;
  const planRuns = new Set(
    session.stageRecords.flatMap(record =>
      record.kind === 'plan' ? [record.runId] : [],
    ),
  );
  if (session.plan?.runId) planRuns.add(session.plan.runId);
  let recordedMode: ModeChoice | null = null;
  let recordedMcp: Session['messages'][number]['mcp'] = null;
  let previousOperatorAt = '';
  for (const message of session.messages) {
    if (message.author !== 'operator') continue;
    const changes: string[] = [];
    const since = previousOperatorAt;
    previousOperatorAt = message.createdAt;
    const modeRecorded = session.stageRecords.some(
      record =>
        record.kind === 'mode-change' &&
        record.to === message.mode &&
        record.at > since &&
        record.at <= message.createdAt,
    );
    if (message.model) {
      if (recorded?.model && recorded.model !== message.model)
        changes.push(
          `Model changed to ${labelFor(message.model)}${message.effort ? `, ${effortLabel(message.effort)} effort` : ''}`,
        );
      else if (recorded && recorded.effort !== message.effort)
        changes.push(
          `Effort changed to ${message.effort ? effortLabel(message.effort) : 'Default'}`,
        );
      recorded = message;
    }
    if (message.mode) {
      const messageMode: ModeChoice = planRuns.has(message.runId)
        ? 'plan'
        : message.mode;
      if (recordedMode && recordedMode !== messageMode && !modeRecorded)
        changes.push(
          `Mode changed to ${choiceLabel(session.provider, messageMode)}`,
        );
      recordedMode = messageMode;
    }
    if (message.mcp) {
      const change = recordedMcp && mcpChangeLabel(recordedMcp, message.mcp);
      if (change) changes.push(change);
      recordedMcp = message.mcp;
    }
    if (changes.length > 0)
      selectionChanges.set(message.id, changes.join(', '));
  }
  const planStage =
    session.plan?.status === 'planning' ||
    session.plan?.status === 'plan-ready';
  const modeLockedReason =
    session.role === 'worker'
      ? 'Set by the parent decision'
      : session.workflowRunId
        ? 'Set when the workflow task started'
        : !canChangeMode
          ? 'Update the host to change modes'
          : planStage
            ? 'The plan decision sets the mode'
            : '';
  const currentMode: ModeChoice = planStage ? 'plan' : session.mode;
  const offeredModes = offeredChoices(modes, canPlan);
  const modeRefusals: Partial<Record<ModeChoice, string>> = {
    ...statuses[session.provider].status?.modeRefusals,
    ...(canPlan || planStage
      ? {}
      : { plan: 'Update the host on this computer to plan here.' }),
  };
  const chooseMode = (next: ModeChoice | null) =>
    onSelectMode(next === session.mode && next !== 'full-access' ? null : next);
  const nextCycleMode = cycleModeChoice(
    session.provider,
    offeredModes,
    pendingMode ?? session.mode,
  );
  const cycleSessionMode = () => {
    const next = nextCycleMode;
    chooseMode(next);
    setModeNotice(
      `Mode: ${choiceLabel(session.provider, next)}${next === session.mode ? '' : ' from the next turn'}`,
    );
    window.clearTimeout(modeNoticeTimer.current);
    modeNoticeTimer.current = window.setTimeout(
      () => setModeNotice(''),
      MODE_NOTICE_MS,
    );
  };
  const chooseModel = (nextModel: string, nextEffort: string) => {
    if (nextModel === session.model && nextEffort === (session.effort ?? '')) {
      onSelectModel(null);
      return;
    }
    const effort =
      resolveProviderEffort(
        session.provider,
        providerState,
        nextModel,
        nextEffort,
      ) || null;
    onSelectModel(
      nextModel === session.model && effort === session.effort
        ? null
        : { model: nextModel, effort },
    );
  };
  const operatorBodies = session.messages
    .filter(message => message.author === 'operator')
    .map(message => message.body);
  const limitReached = draft.length >= MESSAGE_MAX_LENGTH || expandedTooLong;
  const lastMessage = session.messages.at(-1);
  const lastOperator = session.messages.findLast(
    message => message.author === 'operator',
  );
  const canResend =
    !running &&
    !!lastOperator &&
    !lastOperator.skill &&
    !lastOperator.skillId &&
    lastMessage?.author === 'agent' &&
    (lastMessage.state === 'failed' || lastMessage.state === 'interrupted');
  const failedCause =
    session.failureCause?.kind === 'interrupted'
      ? undefined
      : session.failureCause;
  const stoppedCause =
    session.failureCause?.kind === 'interrupted' &&
    session.failureCause.reason === 'stopped'
      ? session.failureCause
      : undefined;
  const queueStartError =
    session.status === 'completed' && session.queue.length > 0
      ? session.error
      : '';
  const runStarts = new Map(
    session.messages
      .filter(message => message.author === 'operator')
      .map(message => [message.runId, message.createdAt]),
  );
  const activitiesByRun = useMemo(() => {
    const grouped = new Map<string, Session['activities']>();
    for (const item of session.activities) {
      const items = grouped.get(item.runId);
      if (items) items.push(item);
      else grouped.set(item.runId, [item]);
    }
    return grouped;
  }, [session.activities]);
  const delegatedRuns = useMemo(() => {
    const runs = new Set(session.delegations.map(proposal => proposal.runId));
    const createWorker = sessionControlToolTitle('session_create');
    for (const activity of session.activities)
      if (
        activity.title === delegationActivityTitle ||
        activity.title === createWorker
      )
        runs.add(activity.runId);
    return runs;
  }, [session.activities, session.delegations]);
  const truncatedRuns = useMemo(
    () => new Set(session.activityTruncatedRunIds),
    [session.activityTruncatedRunIds],
  );
  const lastAgent = session.messages.findLast(
    message => message.author === 'agent',
  );
  const latestApproval = session.pendingApprovals.at(-1);
  const announcement =
    running && latestApproval
      ? `${session.provider} needs approval: ${latestApproval.title}`
      : !running && lastAgent?.completedAt && lastAgent === lastMessage
        ? lastAgent.state === 'completed'
          ? `${session.provider} replied. ${lastAgent.body.slice(0, ANNOUNCED_REPLY_LENGTH)}`
          : `${session.provider}: ${statusLabels[lastAgent.state]}`
        : '';
  const stagesAfter = new Map<string, SessionStageRecord[]>();
  const stagesBefore: SessionStageRecord[] = [];
  for (const record of renderStageRecord ? session.stageRecords : []) {
    const anchor = session.messages.findLast(
      message => message.createdAt < record.at,
    );
    if (anchor)
      stagesAfter.set(anchor.id, [
        ...(stagesAfter.get(anchor.id) ?? []),
        record,
      ]);
    else if (firstIndex === 0) stagesBefore.push(record);
  }
  const stageItems = (records: readonly SessionStageRecord[] | undefined) =>
    records?.map(record => (
      <Fragment key={`stage-${record.id}`}>
        {renderStageRecord?.(record)}
      </Fragment>
    ));
  const firstAgents = new Map<string, string>();
  for (const message of session.messages)
    if (message.author === 'agent' && !firstAgents.has(message.runId))
      firstAgents.set(message.runId, message.id);
  const lastAgents = new Map(
    session.messages
      .filter(message => message.author === 'agent')
      .map(message => [message.runId, message.id]),
  );
  const reviewsByRun = new Map(
    turnReviews
      .filter(
        review => review.diff.status === 'complete' && review.diff.files.length,
      )
      .map(review => [review.runId, review]),
  );
  const queueButton = (
    <Hint
      label={
        running && !session.queue.some(item => item.held)
          ? 'Send when this turn ends'
          : 'Keep queued until you choose Send now'
      }
    >
      <ComposerSend
        label="Queue message"
        data-queue-message
        shortcut={steerDraft ? 'Tab' : undefined}
        tooltip={false}
        disabled={!hasMessage || !canSubmit}
      >
        <ListEnd />
      </ComposerSend>
    </Hint>
  );
  const composer = (
    <SelectSkill
      key={entityKey(session)}
      scope={{
        hostId: session.hostId,
        provider: session.provider,
        input: { sessionId: session.id },
      }}
      api={skillApi}
      enabled={connected}
      nativeCommands={nativeCommands}
      onLocalCommand={runLocalCommand}
      onCommand={name => {
        const next = /^\/[^\s]*\s?/.test(draft)
          ? draft.replace(/^\/[^\s]*\s?/, `/${name} `)
          : `/${name} ${draft}`;
        const added = next.length - draft.length;
        onDraft(next);
        shiftCodeComments(sessionKey, -added);
        attachments.onPlace({
          offsets: Object.fromEntries(
            attachments.items.flatMap(item =>
              item.offset == null
                ? []
                : [[item.localId, Math.max(0, item.offset + added)]],
            ),
          ),
          removed: [],
        });
      }}
      draft={draft}
      onSelect={skill => {
        onSkillChange(skill);
        if (!draft.startsWith('/')) return;
        const next = draft.replace(/^\/[^\s]*\s?/, '');
        const removed = draft.length - next.length;
        onDraft(next);
        shiftCodeComments(sessionKey, removed);
        attachments.onPlace({
          offsets: Object.fromEntries(
            attachments.items.flatMap(item =>
              item.offset == null
                ? []
                : [[item.localId, Math.max(0, item.offset - removed)]],
            ),
          ),
          removed: [],
        });
      }}
      onFocusMessage={() => messageInput.current?.focus()}
    >
      {({
        anchor,
        notice,
        onKeyDown,
        onInput,
        hasTypedCommand,
        resolveTyped,
        inputAria,
      }) => (
        <form
          className="mx-auto w-full space-y-2"
          style={composerColumn}
          onDragEnter={event => {
            if (event.dataTransfer.types.includes('Files')) setDragging(true);
          }}
          onDragOver={event => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = attachments.support.enabled
              ? 'copy'
              : 'none';
          }}
          onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node))
              setDragging(false);
          }}
          onDrop={event => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            setDragging(false);
            const files = [...event.dataTransfer.files];
            if (files.length)
              addFiles(
                files,
                messageInput.current?.offsetAt(event.clientX, event.clientY),
              );
          }}
          onSubmit={event => {
            event.preventDefault();
            const command = localCommandOf(draft);
            if (command && !selectedSkill) {
              runLocalCommand(command);
              return;
            }
            if (!hasMessage || !canSubmit) return;
            const submitter = (event.nativeEvent as SubmitEvent).submitter;
            const forceQueue =
              submitter?.hasAttribute('data-queue-message') ?? false;
            setRecall(null);
            if (selectedSkill || !hasTypedCommand) {
              onSend(undefined, forceQueue);
              return;
            }
            const submitted = draft;
            void resolveTyped(submitted).then(typed => {
              if (latestDraft.current !== submitted) return;
              if (typed.status === 'skill')
                onSend({ text: typed.text, skill: typed.skill }, forceQueue);
              else if (typed.status === 'none') onSend(undefined, forceQueue);
            });
          }}
        >
          {mcpNotice}
          {waitingLabel ? (
            <Text
              as="div"
              size="xs"
              tone="muted"
              className="flex min-h-7 items-center justify-between gap-2"
            >
              {activityBar ?? (
                <Hint label={`${waitingLabel}: ${waitingTitles}`}>
                  <Text role="status" className="min-w-0 truncate">
                    <Text tone="default" className="mr-1.5">
                      {waitingLabel}
                    </Text>
                    {waitingTitles}
                  </Text>
                </Hint>
              )}
              <Button
                size="xs"
                variant="ghost"
                type="button"
                disabled={!connected || session.status === 'stopping'}
                onClick={onStop}
                aria-label={stopLabel}
              >
                <Square fill="currentColor" />
                {stopText}
              </Button>
            </Text>
          ) : (
            activityBar
          )}
          {coordinationFooter}
          {anchor(
            <SessionComposer
              dragging={dragging && attachments.support.enabled}
              tray={
                <AttachmentTray
                  items={attachments.items.filter(
                    item => item.kind === 'image' || item.offset == null,
                  )}
                  onRemove={attachments.onRemove}
                />
              }
              skill={
                selectedSkill && (
                  <SelectedSkillChip
                    skill={selectedSkill}
                    onRemove={() => onSkillChange(null)}
                  />
                )
              }
              editor={mentions.wrap(
                <div>
                  <ComposerEditor
                    ref={messageInput}
                    id="message-input"
                    aria-label="Message"
                    {...inputAria}
                    {...mentions.inputAria}
                    onKeyDown={event => {
                      mentions.onKeyDown(event);
                      onKeyDown(event);
                      if (event.defaultPrevented) return;
                      const target = event.currentTarget;
                      const selection = messageInput.current?.selection() ?? {
                        start: draft.length,
                        end: draft.length,
                      };
                      if (isModeCycleShortcut(event.nativeEvent)) {
                        if (
                          !modeLockedReason &&
                          connected &&
                          nextCycleMode !== (pendingMode ?? session.mode)
                        ) {
                          event.preventDefault();
                          cycleSessionMode();
                        }
                        return;
                      }
                      if (
                        event.key === 'Tab' &&
                        steerDraft &&
                        draft.trim() &&
                        canSubmit &&
                        !event.shiftKey &&
                        !event.altKey &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        const form = target.closest('form');
                        const button = form?.querySelector<HTMLButtonElement>(
                          '[data-queue-message]',
                        );
                        if (button) {
                          event.preventDefault();
                          form?.requestSubmit(button);
                          return;
                        }
                      }
                      if (
                        event.key === 'Enter' &&
                        !event.shiftKey &&
                        !event.altKey &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        if (!running || canQueue || localCommandOf(draft))
                          target.closest('form')?.requestSubmit();
                        return;
                      }
                      if (
                        event.shiftKey ||
                        event.altKey ||
                        event.ctrlKey ||
                        event.metaKey ||
                        event.nativeEvent.isComposing ||
                        selection.start !== selection.end
                      )
                        return;
                      if (draft && draft !== recall?.text) return;
                      if (event.key === 'ArrowUp') {
                        if (draft.slice(0, selection.start).includes('\n'))
                          return;
                        const index = recall
                          ? Math.max(0, recall.index - 1)
                          : operatorBodies.length - 1;
                        const text = operatorBodies[index];
                        if (!text) return;
                        event.preventDefault();
                        setRecall({ sessionId: session.id, index, text });
                        onDraft(text);
                      } else if (event.key === 'ArrowDown' && recall) {
                        if (draft.slice(selection.end).includes('\n')) return;
                        event.preventDefault();
                        const index = recall.index + 1;
                        const text = operatorBodies[index];
                        if (text) {
                          setRecall({ sessionId: session.id, index, text });
                          onDraft(text);
                        } else {
                          setRecall(null);
                          onDraft('');
                        }
                      }
                    }}
                    onPaste={event => {
                      const pasted = event.clipboardData.getData('text');
                      const files = [...event.clipboardData.files];
                      const selection = messageInput.current?.selection() ?? {
                        start: draft.length,
                        end: draft.length,
                      };
                      if (files.length) {
                        addFiles(files, selection.start);
                        if (!pasted) {
                          event.preventDefault();
                          return;
                        }
                      }
                      const selected = selection.end - selection.start;
                      if (
                        draft.length - selected + pasted.length <=
                        MESSAGE_MAX_LENGTH
                      )
                        return;
                      setPasteTruncated(true);
                      window.clearTimeout(pasteTimer.current);
                      pasteTimer.current = window.setTimeout(
                        () => setPasteTruncated(false),
                        PASTE_NOTICE_MS,
                      );
                    }}
                    onInput={onInput}
                    placeholder={
                      codeComments.length
                        ? 'Describe what to do with the code comments'
                        : 'Ask anything. / for commands'
                    }
                    value={draft}
                    tokens={[
                      ...composerTokens(
                        attachments.items,
                        attachments.onRemove,
                      ),
                      ...codeCommentTokens(codeComments, draft.length),
                      ...referenceTokens(references),
                    ]}
                    onChange={({ value, offsets, removed }) => {
                      setRecall(null);
                      onDraft(value);
                      attachments.onPlace({ offsets, removed });
                      placeCodeComments(sessionKey, { offsets, removed });
                      placeReferences(references, { offsets, removed });
                      mentions.onEdit(
                        value,
                        messageInput.current?.selection().start ?? value.length,
                      );
                    }}
                    maxLength={MESSAGE_MAX_LENGTH}
                  />
                </div>,
              )}
              start={
                <>
                  <AttachButton
                    support={attachments.support}
                    disabled={!connected}
                    onFiles={addFiles}
                  />
                  <ModeSwitch
                    modeRefusals={modeRefusals}
                    provider={session.provider}
                    offered={offeredModes}
                    mode={currentMode}
                    pendingMode={pendingMode}
                    disabled={!connected}
                    readOnlyReason={modeLockedReason}
                    onChange={chooseMode}
                  />
                  {workflowChip}
                  {mcpChip}
                  <Text role="status" className="min-w-0 truncate">
                    {otherRun
                      ? (otherRunLabel ?? 'Waiting for this folder')
                      : uploading
                        ? 'Attaching files…'
                        : running && draft.trim()
                          ? 'Will send when this turn ends'
                          : sending
                            ? 'Sending…'
                            : session.delegations.some(
                                  delegation =>
                                    delegation.runId === session.runId &&
                                    delegation.status === 'pending',
                                )
                              ? 'Worker approval needed'
                              : session.pendingApprovals.length > 0
                                ? 'Approval needed'
                                : running && !groupRun && !draft.trim()
                                  ? 'Response in progress'
                                  : modeNotice}
                  </Text>
                </>
              }
              end={
                <>
                  {contextMeter}
                  <ModelPicker
                    onOpenProviderSettings={onOpenProviderSettings}
                    open={connected && modelOpen}
                    onOpenChange={setModelOpen}
                    provider={session.provider}
                    model={pendingSelection?.model ?? session.model}
                    effort={
                      (pendingSelection
                        ? pendingSelection.effort
                        : session.effort) ?? ''
                    }
                    statuses={statuses}
                    disabled={!connected}
                    lockedProvider
                    claudeEffort
                    triggerLabel="Change model"
                    compact
                    pending={!!pendingSelection}
                    className="min-w-0 max-w-36 shrink px-1.5"
                    onChange={(_provider, nextModel, nextEffort) =>
                      chooseModel(nextModel, nextEffort)
                    }
                    onRefreshProvider={onRefreshProvider}
                  />
                  {running && hasMessage && queueButton}
                  {running && steerDraft && !!draft.trim() && (
                    <ComposerSend
                      label="Steer"
                      disabled={!canSubmit}
                      shortcut="Enter"
                    />
                  )}
                  {running ? (
                    !waitingLabel && (
                      <Hint
                        label={
                          groupRun
                            ? 'Stop this session and its workers'
                            : 'Stop this session'
                        }
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!connected || session.status === 'stopping'}
                          onClick={onStop}
                          aria-label={stopLabel}
                        >
                          <Square fill="currentColor" />
                          {stopText}
                        </Button>
                      </Hint>
                    )
                  ) : otherRun ? (
                    queueButton
                  ) : (
                    <ComposerSend
                      disabled={!hasMessage || !canSubmit}
                      shortcut="Enter"
                    />
                  )}
                </>
              }
            />,
          )}
          {notice}
          {steeringFeedback && (
            <StatusMessage
              tone={steeringFeedback.warning ? 'warning' : 'success'}
              className="px-3"
            >
              {steeringFeedback.text}
            </StatusMessage>
          )}
          {(attachments.notice || attachmentFailed) && (
            <StatusMessage tone="warning" className="px-3">
              {attachments.notice ||
                'Remove the files that could not be attached before sending.'}
            </StatusMessage>
          )}
          {(limitReached || pasteTruncated) && (
            <StatusMessage className="px-3">
              Message limit reached (32,000 characters). Shorten it or split it
              into several messages.
            </StatusMessage>
          )}
          {!connected && (
            <StatusMessage className="px-3">
              Offline snapshot. Work may still be running. Reconnect to send
              messages or decisions.
            </StatusMessage>
          )}
        </form>
      )}
    </SelectSkill>
  );
  useEffect(() => {
    const content = feed.current;
    const viewport = content?.closest<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    );
    if (!content || !viewport) return;
    let frame = 0;
    const follow = () => {
      if (frame || !followOutput.current || jumping.current) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (followOutput.current && !jumping.current)
          viewport.scrollTop = viewport.scrollHeight;
      });
    };
    const trackPosition = () => {
      const near =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <
        NEAR_BOTTOM_PX;
      if (jumping.current && !near) return;
      jumping.current = false;
      if (near === followOutput.current) return;
      followOutput.current = near;
      setJumpSessionId(near ? '' : session.id);
    };
    const interruptJump = () => {
      jumping.current = false;
    };
    const resize = new ResizeObserver(follow);
    resize.observe(content);
    resize.observe(viewport);
    viewport.addEventListener('scroll', trackPosition, { passive: true });
    viewport.addEventListener('wheel', interruptJump, { passive: true });
    viewport.scrollTop = viewport.scrollHeight;
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      viewport.removeEventListener('scroll', trackPosition);
      viewport.removeEventListener('wheel', interruptJump);
    };
  }, [session.id]);
  useEffect(() => {
    if (!focusTarget) return;
    const target = document.getElementById(focusTarget);
    if (target) {
      target.scrollIntoView({ block: 'start' });
      followOutput.current = false;
    }
  }, [session.id, focusTarget]);
  const targetLoaded =
    !!messageTarget &&
    session.messages.some(message => message.id === messageTarget.id);
  useEffect(() => {
    if (!messageTarget) return;
    const target = document.getElementById(`message-${messageTarget.id}`);
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    followOutput.current = false;
    const highlight = target.animate(
      [
        { backgroundColor: 'var(--accent)' },
        { backgroundColor: 'transparent' },
      ],
      { duration: 1800, easing: 'ease-out' },
    );
    return () => highlight.cancel();
  }, [messageTarget, session.id, targetLoaded]);
  const scrollToEnd = () => {
    const viewport = bottom.current?.closest<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    );
    if (!viewport) return;
    jumping.current = true;
    followOutput.current = true;
    setJumpSessionId('');
    viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
  };
  return (
    <AttachmentPreviewProvider
      hostId={session.hostId}
      sessionId={session.id}
      api={attachments.api}
    >
      <section
        aria-label="Conversation"
        data-host-id={session.hostId}
        className="flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <p key={session.id} role="status" className="sr-only">
          {announcement}
        </p>
        <ScrollArea
          className={
            empty ? 'h-0 min-h-0 shrink-0 overflow-hidden' : 'min-h-0 flex-1'
          }
        >
          <div
            ref={feed}
            className="mx-auto w-full space-y-6 px-5 py-6"
            style={feedColumn}
          >
            {earlierAvailable && (
              <div
                ref={earlierMarker}
                className="flex flex-col items-center gap-2"
              >
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={loadingEarlier}
                  onClick={() => void showEarlier()}
                >
                  {loadingEarlier
                    ? 'Loading earlier messages…'
                    : `Show earlier messages (${firstIndex})`}
                </Button>
                {earlierError && (
                  <StatusMessage tone="error">{earlierError}</StatusMessage>
                )}
              </div>
            )}
            {session.pendingClaudeFork && session.messageCount === 0 && (
              <StatusMessage>
                Claude Code will fork the conversation on your next message.
              </StatusMessage>
            )}
            <MessageLinkContext.Provider value={messageLinks ?? null}>
              <div
                role="log"
                aria-live="polite"
                aria-relevant="additions"
                aria-label="Messages"
                className="space-y-6"
              >
                {stageItems(stagesBefore)}
                {session.messages[0]?.origin === 'imported' &&
                  firstIndex === 0 && (
                    <Separator label="Imported conversation, read-only at import" />
                  )}
                {session.messages.map((message, index) => {
                  const live =
                    message.author === 'agent' &&
                    message.runId === session.runId &&
                    running;
                  const lastOfTurn =
                    lastAgents.get(message.runId) === message.id;
                  const review = lastOfTurn
                    ? reviewsByRun.get(message.runId)
                    : undefined;
                  const sent = new Set(
                    session.turnChildren?.find(
                      turn => turn.runId === message.runId,
                    )?.sessionIds,
                  );
                  const children = lastOfTurn
                    ? workersByAge.filter(
                        child =>
                          (child.parentRunId === message.runId ||
                            sent.has(child.id)) &&
                          (child.role !== 'worker' ||
                            inlineWorkers.has(child.id)),
                      )
                    : [];
                  const wakeTitles =
                    message.origin === 'coordinator-wake'
                      ? workersByAge
                          .filter(child => message.body.includes(child.id))
                          .map(child => child.title)
                      : [];
                  const wakeSnippet = wakeTitles.length
                    ? `Updates from ${new Intl.ListFormat('en').format(wakeTitles)}.`
                    : undefined;
                  const showActivity =
                    message.origin !== 'imported' &&
                    firstAgents.get(message.runId) === message.id &&
                    (live ||
                      !!message.completedAt ||
                      activitiesByRun.has(message.runId) ||
                      truncatedRuns.has(message.runId));
                  const delegated =
                    message.author === 'agent' &&
                    delegatedRuns.has(message.runId);
                  return (
                    <div key={message.id} className="space-y-2">
                      <MessageArticle
                        message={message}
                        provider={session.provider}
                        actor={
                          message.origin === 'coordinator-wake' ||
                          message.origin === 'external-wake'
                            ? 'Nesvo'
                            : message.steering
                              ? message.steering.senderSessionId
                                ? (parentTitle ?? 'Coordinator')
                                : 'You'
                              : undefined
                        }
                        displayBody={
                          message.origin === 'external-wake'
                            ? 'Woke for external events. Their text was passed to the provider as data.'
                            : wakeSnippet
                        }
                        live={live}
                        deferred={
                          !live &&
                          index < session.messages.length - EAGER_TAIL_MESSAGES
                        }
                        suppressBody={
                          message.author === 'agent' &&
                          ((delegated && !message.body.trim()) ||
                            isDelegationReply(message.body, live && delegated))
                        }
                        activity={
                          showActivity
                            ? {
                                runId: message.runId,
                                items:
                                  activitiesByRun.get(message.runId) ??
                                  noActivities,
                                startedAt: runStarts.get(message.runId) ?? null,
                                completedAt: message.completedAt,
                                status: live ? session.status : message.state,
                                live: live && connected,
                                waiting: live && !!waitingLabel,
                                offline: live && !connected,
                                truncated: truncatedRuns.has(message.runId),
                              }
                            : null
                        }
                        showInterruption={message.runId !== session.runId}
                        selectionChange={selectionChanges.get(message.id)}
                        threadStart={threadStarts.has(firstIndex + index)}
                        compacted={compactedAt.has(firstIndex + index)}
                      />
                      {children.length > 0 && (
                        <TurnChildren
                          children={children}
                          onOpen={onOpenChild}
                          reviewPending={childReviewPending}
                          onInspect={
                            onInspectChild &&
                            ((child, trigger) =>
                              onInspectChild(
                                child,
                                trigger,
                                session.turnChildren
                                  ?.find(turn => turn.runId === message.runId)
                                  ?.childRuns?.find(
                                    link => link.sessionId === child.id,
                                  )?.runId ??
                                  session.delegations.find(
                                    proposal =>
                                      proposal.runId === message.runId &&
                                      proposal.childSessionId === child.id,
                                  )?.childRunId ??
                                  undefined,
                              ))
                          }
                        />
                      )}
                      {review && (
                        <TurnChanges review={review} onOpen={onOpenTurnDiff} />
                      )}
                      {stageItems(stagesAfter.get(message.id))}
                    </div>
                  );
                })}
                {compactedAt.has(session.messageCount) && (
                  <Separator label="Conversation compacted" />
                )}
                {runWithoutMessages && !waitingLabel && (
                  <StatusMessage tone="loading">
                    {session.activity ?? `${session.provider} is working…`}
                  </StatusMessage>
                )}
                {threadStarts.has(session.messageCount) && (
                  <Separator label="Session restarted" />
                )}
              </div>
            </MessageLinkContext.Provider>
            {(session.error || failedCause) &&
              session.status !== 'interrupted' &&
              session.status !== 'completed' &&
              !stoppedCause && (
                <section aria-label="Failed run" className="space-y-2">
                  {failedCause ? (
                    <FailureNotice
                      cause={failedCause}
                      error={session.error ?? ''}
                      computerName={computerName}
                      resend={{
                        visible: canResend,
                        disabled: !canSend || sending,
                        onResend,
                      }}
                      onCheckProvider={onRefreshProvider}
                      onOpenProviderSettings={onOpenProviderSettings}
                    />
                  ) : (
                    <StatusMessage
                      variant="notice"
                      tone="error"
                      className="whitespace-pre-wrap"
                      actions={
                        canResend && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={!canSend || sending}
                            onClick={onResend}
                          >
                            Resend last message
                          </Button>
                        )
                      }
                    >
                      {session.error}
                    </StatusMessage>
                  )}
                </section>
              )}
            {session.status === 'stopped' && stoppedCause && (
              <section aria-label="Stopped run" className="space-y-2">
                <StatusMessage
                  variant="notice"
                  title={failureTitle(stoppedCause)}
                  actions={
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!canSend || sending}
                      onClick={() => messageInput.current?.focus()}
                    >
                      Write a follow-up
                    </Button>
                  }
                >
                  {session.error ||
                    'You stopped this run before it finished. Review the current state before continuing.'}
                </StatusMessage>
              </section>
            )}
            {!connected &&
              (session.status === 'running' ||
                session.status === 'stopping') && (
                <section aria-label="Host offline" className="space-y-2">
                  <StatusMessage
                    variant="notice"
                    tone="warning"
                    title={`${computerName} is offline`}
                  >
                    Work may still be running there. Its outcome appears when
                    the computer reconnects.
                  </StatusMessage>
                </section>
              )}
            {session.status === 'interrupted' && (
              <section aria-label="Interrupted run" className="space-y-2">
                <StatusMessage
                  variant="notice"
                  tone="warning"
                  title={
                    session.failureCause
                      ? failureTitle(session.failureCause)
                      : session.interruption
                        ? interruptionLabels[session.interruption.reason]
                        : 'This run was interrupted'
                  }
                  actions={
                    !coordinatorRecovery &&
                    !session.coordinatorWait && (
                      <>
                        {canResend && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={!canSend || sending}
                            onClick={onResend}
                          >
                            Resend last message
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={!canSend || sending}
                          onClick={() => messageInput.current?.focus()}
                        >
                          Write a follow-up
                        </Button>
                      </>
                    )
                  }
                >
                  {session.interruption?.reason === 'provider-disconnected' ||
                  session.failureCause?.kind === 'provider-disconnected'
                    ? 'The provider disconnected before confirming the outcome. Review the workspace before continuing.'
                    : session.error ||
                      'The last outcome is unconfirmed. Review the current state before continuing.'}
                  {session.failureCause?.kind === 'provider-disconnected' && (
                    <DisconnectDetails cause={session.failureCause} />
                  )}
                  {!coordinatorRecovery && session.coordinatorWait && (
                    <div>
                      Use Continue coordinator in the session header. Resume
                      interrupted workers from their rows.
                    </div>
                  )}
                </StatusMessage>
              </section>
            )}
            {delegations}
            {session.queue.length > 0 && (
              <section aria-label="Queued messages" className="space-y-3">
                {queueStartError && (
                  <StatusMessage
                    tone="warning"
                    variant="notice"
                    className="whitespace-pre-wrap"
                  >
                    {queueStartError}
                  </StatusMessage>
                )}
                {session.queue.map(entry => (
                  <article
                    key={entry.id}
                    aria-label="Queued message"
                    className="flex flex-col items-end gap-1"
                  >
                    <Hint label={entry.held ? 'Waiting for Send now' : ''}>
                      <Badge>
                        <span>{entry.held ? 'Held' : 'Queued'}</span>
                      </Badge>
                    </Hint>
                    <MessageBubble queued>
                      <MessageBody body={entry.text} />
                    </MessageBubble>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        disabled={!canQueue}
                        onClick={() => onQueuedEdit(entry.id, entry.text)}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        disabled={!canQueue}
                        onClick={() => onQueuedCancel(entry.id)}
                      >
                        Remove
                      </Button>
                      <DisabledHint reason={queueSendReason}>
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          disabled={queueSendDisabled}
                          onClick={() => onQueuedStart(entry.id)}
                        >
                          Send now
                        </Button>
                      </DisabledHint>
                    </div>
                  </article>
                ))}
              </section>
            )}
            {session.pendingApprovals.map(approval => {
              const target =
                approval.kind === 'file-change'
                  ? approval.allowPattern?.pattern.replace(
                      /^[^(]+\((.*)\)$/,
                      '$1',
                    )
                  : undefined;
              const label = target
                ? `${approval.title}: ${/[*?]/.test(target) ? target : directoryLabel(target)}`
                : (approval.label ??
                  (approval.kind === 'command'
                    ? approval.detail.split('\n')[0] || approval.title
                    : approval.title));
              const pending =
                !!approvalPending[
                  `${entityKey(session)}/${session.runId}/${approval.id}`
                ];
              const enabled =
                approvalsEnabled &&
                session.status === 'running' &&
                !!session.runId &&
                !pending;
              return (
                <section
                  key={`${session.runId}/${approval.id}`}
                  id={`approval-${approval.id}`}
                  aria-label="Operation approval"
                  className="min-w-0"
                >
                  <DecisionCard
                    kind="operation"
                    typeLabel="Operation approval"
                    title={label}
                    data-approval-id={approval.id}
                    details={
                      <div className="space-y-1.5">
                        <HelperText breakAnywhere>
                          {approval.directory ?? session.directory}
                        </HelperText>
                        <CodeBlock
                          code={approval.detail}
                          aria-label="Operation"
                          wrap
                          maxHeightClassName="max-h-60"
                        />
                        {approval.automation ? (
                          <HelperText data-automation-refusal="">
                            {automationRefusal(approval.automation)}
                          </HelperText>
                        ) : (
                          approval.allowRuleReason && (
                            <HelperText>
                              Always allow unavailable.{' '}
                              {approval.allowRuleReason}
                            </HelperText>
                          )
                        )}
                      </div>
                    }
                  >
                    <ApprovalActions
                      compact
                      approval={approval}
                      sessionId={session.id}
                      runId={session.runId ?? ''}
                      hostId={session.hostId}
                      enabled={enabled}
                      validateRule={validateApprovalRule}
                      onDecide={decision =>
                        onApproval({ requestId: approval.id, ...decision })
                      }
                      status={
                        (pending || !enabled) && (
                          <StatusMessage tone={pending ? 'loading' : 'info'}>
                            {pending
                              ? 'Sending decision…'
                              : 'This request is inactive. Refresh the connection to check its status.'}
                          </StatusMessage>
                        )
                      }
                    />
                  </DecisionCard>
                </section>
              );
            })}
            {preparation}
            {error && (
              <StatusMessage
                tone="error"
                variant="notice"
                className="whitespace-pre-wrap"
                actions={
                  isCostBudgetRefusal(error) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onManageBudget}
                    >
                      Manage budgets
                    </Button>
                  )
                }
              >
                {error}
              </StatusMessage>
            )}
            <div ref={bottom} />
          </div>
        </ScrollArea>
        {empty && !finishedWorktree && (
          <div
            className="mx-auto mt-auto w-full px-5 pt-10 pb-5 text-center"
            style={composerColumn}
          >
            <Heading level="page">What would you like to work on?</Heading>
          </div>
        )}
        <div
          className={cn(
            'relative shrink-0 px-5',
            empty ? 'mb-auto pb-16' : 'pt-1.5 pb-3',
          )}
        >
          {jumpSessionId === session.id && !empty && (
            <IconButton
              label="Scroll to end"
              shape="round"
              surface="floating"
              className="absolute inset-x-0 -top-9 z-20 mx-auto"
              onMouseDown={event => event.preventDefault()}
              onClick={scrollToEnd}
            >
              <ArrowDown />
            </IconButton>
          )}
          {finishedWorktree ? (
            <StatusMessage
              variant="notice"
              className="mx-auto"
              style={composerColumn}
            >
              This worktree session is finished.
            </StatusMessage>
          ) : (
            (handoff ?? composer)
          )}
        </div>
      </section>
    </AttachmentPreviewProvider>
  );
}
