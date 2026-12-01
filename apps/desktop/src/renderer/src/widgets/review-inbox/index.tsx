import { ListGroup } from '@/shared/ui/list-group';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ALLOW_WORKFLOW_LAUNCH_ALWAYS,
  type DecisionRoute,
  type PullRequestReference,
  type GateRuleProposal,
  type DecideDelegationInput,
  type DecideSessionParentInput,
  type RespondApprovalInput,
} from '@nesvo/contracts';
import { Ellipsis, Inbox, MessageSquareText } from 'lucide-react';
import type { ConfigurationInboxSubject, HostId } from '@nesvo/contracts';
import { ConfigurationChangeRow } from '@/features/configuration/change-row';
import { useConfigurationChanges } from '@/features/configuration/use-configuration-changes';
import { HiddenFeatureNotice } from '@/features/feature-visibility/hidden-feature-notice';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { IconButton } from '@/shared/ui/icon-button';
import { InboxAssistant } from './inbox-assistant';
import {
  compactPreview,
  reviewPreview,
  resultReason,
  reviewStatusLabels,
  type Review,
} from '@/entities/review';
import {
  approvalKindLabels,
  directoryLabel,
  modeLabel,
  modelLabel,
  type Session,
} from '@/entities/session';
import { SteeringDecisionActions } from '@/features/session-mode/steering-decision-actions';
import { ApprovalActions } from '@/features/session-mode/approval-actions';
import {
  decideChildSteeringInHost,
  validateApprovalRuleInHost,
} from '@/features/session-mode/session-mode-host';
import { approvalOffersAlways } from '@/features/session-mode/approval-offers-always';
import { automationRefusal } from '@/features/session-mode/automation-refusal';
import type { Computer } from '@nesvo/contracts';
import { cn } from '@/shared/lib/cn';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import type { ScheduledJob } from '@/entities/scheduled-job';
import {
  ReviewDecision,
  type ReviewDecisionProps,
} from '@/features/review-decision';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { ListRow } from '@/shared/ui/list-row';
import { PageColumn } from '@/shared/ui/page-column';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import type { WorkflowRun, WorkflowStepRecord } from '@/entities/workflow';
import { WorkflowGateDecision } from '@/features/workflow-gate-decision';
import { StatusMessage } from '@/shared/ui/status-message';
import { HelperText } from '@/shared/ui/helper-text';
import { PanelStrip } from '@/shared/ui/panel';
import { RelativeTime } from '@/shared/ui/relative-time';
import { Separator } from '@/shared/ui/separator';
import { Text } from '@/shared/ui/text';
import { DecisionActions } from '@/entities/review/decision-actions';
import { useHasAttribute } from './use-has-attribute';
import { CodeBlock } from '@/shared/ui/code-block';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { undoGateRule } from '@/features/gate-rules/undo-gate-rule';
import { errorDetail } from '@/entities/session';
import {
  sessionDecisionRows,
  type ActionRow,
  type Filter,
} from './decision-rows';
import { rowFeatureArea } from './row-feature-area';
import { DecisionCard } from '@/entities/review/decision-card';
import { groupDecisionRows, type DecisionGroup } from './decision-groups';
import { GateRuleRow } from './gate-rule-row';
import type { useInboxGateRules } from './use-inbox-gate-rules';
import {
  PlanDecision,
  QuestionAnswer,
  type StageActions,
} from '@/widgets/session-stages';
import {
  InboxRuleDecisions,
  InboxRuleSummary,
  VISIBLE_INBOX_RULE_ACTIONS,
  inboxItemKey,
  inboxRuleActions,
  inboxRuleDecision,
  inboxRuleMeta,
  inboxRuleNoteName,
  launchRequest,
  launchSentence,
  type HostedInboxItem,
  type InboxItemDecision,
  type InboxRuleAction,
} from '@/features/inbox-rules';

import { TurnQuestionReply } from '@/features/review-decision/turn-question-reply';
import { CoordinatorWait } from '@/widgets/delegations/coordinator-wait';

type Props = ReviewDecisionProps & {
  linkedItem?: { hostId: string; id: string } | null;
  onContinueCoordinator: (session: Session) => Promise<void>;
  reviews: Review[];
  workflowRuns: WorkflowRun[];
  workflowSteps: WorkflowStepRecord[];
  sessions: Session[];
  loading: boolean;
  error: string;
  operationEnabled: boolean;
  computers: Computer[];
  isOperationEnabled: (session: Pick<Session, 'hostId'>) => boolean;
  operationErrors: Record<string, string>;
  approvalPending: Record<string, boolean>;
  delegationPending: Record<string, boolean>;
  parentPending: Record<string, boolean>;
  onParent: (input: DecideSessionParentInput, hostId: string) => void;
  onApproval: (
    input: RespondApprovalInput,
    hostId: string,
  ) => void | Promise<void>;
  onDelegation: (input: DecideDelegationInput, hostId: string) => void;
  onSession: (sessionId: string, targetId?: string) => void;
  onDiff: (review: Review) => void;
  onReply: (
    session: Session,
    runId: string,
    text: string,
    messageId: string,
  ) => Promise<void>;
  onRefresh: () => void;
  automations: ScheduledJob[];
  automationPending: Record<string, boolean>;
  automationErrors: Record<string, string>;
  onAutomation: (job: ScheduledJob) => void;
  onAutomationDecision: (job: ScheduledJob, decision: 'start' | 'skip') => void;
  onAutomationResolve: (
    job: ScheduledJob,
    action: 'approve' | 'acknowledge-notice',
  ) => void;
  originLabel?: (review: Review) => string;
  notice?: ReactNode;
  automatic?: (history: boolean, showHistory: () => void) => ReactNode;
  lessons?: ReactNode;
  gateRules: ReturnType<typeof useInboxGateRules>;
  stages: StageActions;
  ruleItems: HostedInboxItem[];
  rulePending: Record<string, boolean>;
  ruleErrors: Record<string, string>;
  onRuleDecision: (
    item: HostedInboxItem,
    decision: InboxItemDecision,
  ) => void | Promise<void>;
  onRuleOpenChanges: (item: HostedInboxItem) => void;
  onRuleOpenPullRequest: (
    item: HostedInboxItem,
    reference: PullRequestReference,
  ) => void;
  routeOf: (session: Session) => DecisionRoute;
};

type ApprovalDecision = Pick<
  RespondApprovalInput,
  'decision' | 'message' | 'allowScope' | 'allowPattern'
>;

type AssistantSelection = {
  hostId: HostId;
  subject: ConfigurationInboxSubject | null;
};

function assistantSubject(row: ActionRow): AssistantSelection | null {
  switch (row.type) {
    case 'steering':
      return null;
    case 'rule':
      return {
        hostId: row.item.hostId,
        subject: { kind: 'rule', id: row.item.id },
      };
    case 'review':
      return {
        hostId: row.review.hostId,
        subject: { kind: 'review', id: row.review.id },
      };
    case 'automation':
      return {
        hostId: row.job.hostId,
        subject: { kind: 'automation', id: row.job.id },
      };
    case 'gate-rule-proposal':
      return {
        hostId: row.hostId,
        subject: { kind: 'gate-rule-proposal', id: row.row.id },
      };
    case 'workflow-gate':
      return {
        hostId: row.run.hostId,
        subject: { kind: 'workflow-gate', id: row.step.id, runId: row.run.id },
      };
    default: {
      const id =
        row.type === 'approval'
          ? row.approval.id
          : row.type === 'delegation'
            ? row.delegation.id
            : row.type === 'plan'
              ? row.plan.id
              : row.type === 'parent'
                ? row.request.id
                : row.type === 'question'
                  ? row.record.id
                  : row.type === 'turn-question'
                    ? row.question.messageId
                    : row.session.coordinatorWait?.runId;
      return id
        ? {
            hostId: row.session.hostId,
            subject: { kind: row.type, id, sessionId: row.session.id },
          }
        : null;
    }
  }
}

const SECONDARY_CONTENT_ATTRIBUTES = [
  'data-autonomy-history',
  'data-autonomy-undelivered',
  'data-lesson-key',
] as const;

const firstLine = (text: string) =>
  compactPreview(text.trim().split('\n', 1)[0] ?? '', 200);

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

function DetailText({ children }: { children: ReactNode }) {
  return (
    <Text
      as="p"
      size="ui"
      tone="default"
      breakAnywhere
      className="max-h-60 overflow-y-auto whitespace-pre-wrap"
    >
      {children}
    </Text>
  );
}

function DetailFacts({
  facts,
  directory,
}: {
  facts: (string | false | null | undefined)[];
  directory?: string;
}) {
  return (
    <HelperText className="flex min-w-0 items-center gap-x-1.5">
      <span className="shrink-0">{facts.filter(Boolean).join(' · ')}</span>
      {directory && (
        <>
          <span aria-hidden="true">·</span>
          <MiddleTruncatedText
            path
            value={directory}
            aria-label={`Working directory: ${directory}`}
          />
        </>
      )}
    </HelperText>
  );
}

function Decisions({
  accept,
  decline,
  enabled,
  status,
  onDecide,
}: {
  accept: string;
  decline: string;
  enabled: boolean;
  status: ReactNode;
  onDecide: (decision: 'accept' | 'decline') => void;
}) {
  return (
    <DecisionActions inline status={status}>
      <Button
        type="button"
        variant="secondary"
        disabled={!enabled}
        onClick={() => onDecide('accept')}
      >
        {accept}
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={!enabled}
        onClick={() => onDecide('decline')}
      >
        {decline}
      </Button>
    </DecisionActions>
  );
}

function OperationStatus({
  deciding,
  error,
}: {
  deciding: boolean;
  error: string | undefined;
}) {
  return (
    <>
      {deciding && (
        <StatusMessage tone="loading">Sending decision…</StatusMessage>
      )}
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
    </>
  );
}

function approvalPreview(approval: Session['pendingApprovals'][number]) {
  const fallback = compactPreview(approval.detail, 360);
  if (approval.kind !== 'file-change') return fallback;
  const headers = [...approval.detail.matchAll(/^(\{[^\n]+\}) ([^\n]+)$/gm)];
  if (headers.length === 0) return fallback;
  const directory = approval.directory
    ?.replaceAll('\\', '/')
    .replace(/\/$/, '');
  const relativePath = (path: string) => {
    const normalized = path.replaceAll('\\', '/');
    return directory && normalized.startsWith(`${directory}/`)
      ? normalized.slice(directory.length + 1)
      : normalized;
  };
  const changes: string[] = [];
  for (const header of headers) {
    try {
      const change: unknown = JSON.parse(header[1]!);
      if (!change || typeof change !== 'object' || !('type' in change))
        return fallback;
      const action =
        change.type === 'add'
          ? 'Write'
          : change.type === 'delete'
            ? 'Delete'
            : change.type === 'update'
              ? 'Edit'
              : '';
      if (!action) return fallback;
      const destination =
        'move_path' in change
          ? change.move_path
          : 'movePath' in change
            ? change.movePath
            : null;
      const source = relativePath(header[2]!.trim());
      changes.push(
        typeof destination === 'string'
          ? `Move: ${source} → ${relativePath(destination)}`
          : `${action}: ${source}`,
      );
    } catch {
      return fallback;
    }
  }
  return compactPreview(changes.join(' · '), 360);
}

export function ReviewInbox({
  reviews,
  workflowRuns,
  workflowSteps,
  sessions,
  loading,
  error,
  operationEnabled,
  computers,
  isOperationEnabled,
  operationErrors,
  approvalPending,
  delegationPending,
  parentPending,
  onParent,
  onApproval,
  onDelegation,
  onContinueCoordinator,
  onSession,
  onDiff,
  onReply,
  onRefresh,
  automations,
  automationPending,
  automationErrors,
  onAutomation,
  onAutomationDecision,
  onAutomationResolve,
  originLabel,
  notice,
  automatic,
  lessons,
  gateRules,
  stages,
  ruleItems,
  linkedItem,
  rulePending,
  ruleErrors,
  onRuleDecision,
  onRuleOpenChanges,
  onRuleOpenPullRequest,
  routeOf,
  ...decisionProps
}: Props) {
  useEffect(() => {
    if (!linkedItem) return;
    const row = document.getElementById(
      `inbox-${linkedItem.hostId}-${linkedItem.id}`,
    );
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
  }, [linkedItem, ruleItems]);
  const [filter, setFilter] = useState<Filter>('pending');
  const [gateFeedback, setGateFeedback] = useState<{
    row: GateRuleProposal;
    hostId: string;
    undone?: boolean;
  } | null>(null);
  const [undoError, setUndoError] = useState('');
  const [undoPending, setUndoPending] = useState(false);
  const [note, setNote] = useState<{ id: string; text: string } | null>(null);
  const [denying, setDenying] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [busyGroups, setBusyGroups] = useState<Record<string, boolean>>({});
  const pendingRowIds = useRef(new Set<string>());
  const undoSaved = async () => {
    if (!gateFeedback?.row.changeId) return;
    setUndoPending(true);
    setUndoError('');
    try {
      await undoGateRule(gateFeedback.hostId, {
        conversationId: gateFeedback.row.sessionId,
        changeId: gateFeedback.row.changeId,
      });
      setGateFeedback({ ...gateFeedback, undone: true });
    } catch (reason) {
      setUndoError(errorDetail(reason));
    } finally {
      setUndoPending(false);
    }
  };
  const rowAnchor = (hostId: string, id: string) => ({
    id: `inbox-${hostId}-${id}`,
    tabIndex: -1,
  });
  const rows: ActionRow[] = sessionDecisionRows(
    sessions,
    reviews,
    ruleItems,
    routeOf,
    filter,
  );
  if (filter !== 'history')
    for (const run of workflowRuns) {
      if (run.status !== 'awaiting-human') continue;
      for (const step of workflowSteps) {
        if (
          step.runId !== run.id ||
          step.hostId !== run.hostId ||
          step.state !== 'awaiting-human'
        )
          continue;
        rows.push({
          type: 'workflow-gate',
          run,
          step,
          at: step.startedAt ?? run.updatedAt,
          id: hostKey(step.id, run.hostId),
        });
      }
    }
  if (filter !== 'history')
    for (const job of automations) {
      if (job.pendingStart)
        rows.push({
          type: 'automation',
          kind: 'start',
          job,
          at: job.pendingStart.at,
          id: `${entityKey(job)}/${job.pendingStart.id}`,
        });
      if (job.approval?.state === 'withheld')
        rows.push({
          type: 'automation',
          kind: 'approval',
          job,
          at: job.updatedAt,
          id: `${entityKey(job)}/approval/${job.approval.hash}`,
        });
      if (job.notice)
        rows.push({
          type: 'automation',
          kind: 'notice',
          job,
          at: job.notice.at,
          id: `${entityKey(job)}/notice/${job.notice.id}`,
        });
    }
  if (filter !== 'history')
    for (const { hostId, proposal } of gateRules.rows)
      rows.push({
        type: 'gate-rule-proposal',
        row: proposal,
        hostId,
        at: proposal.createdAt,
        id: hostKey(proposal.id, hostId),
      });
  const decisionCount = rows.filter(
    row => row.type !== 'gate-rule-proposal' || row.row.status === 'pending',
  ).length;
  if (
    filter !== 'history' &&
    gateFeedback &&
    !rows.some(
      row =>
        row.type === 'gate-rule-proposal' &&
        row.id === hostKey(gateFeedback.row.id, gateFeedback.hostId),
    )
  ) {
    rows.push({
      type: 'gate-rule-proposal',
      row: gateFeedback.row,
      hostId: gateFeedback.hostId,
      id: hostKey(gateFeedback.row.id, gateFeedback.hostId),
      at: gateFeedback.row.createdAt,
    });
  }
  rows.sort(
    (left, right) =>
      right.at.localeCompare(left.at) || left.id.localeCompare(right.id),
  );
  const entries = groupDecisionRows(rows);
  useEffect(() => {
    pendingRowIds.current = new Set(rows.map(row => row.id));
  });
  const runGroup = async (
    group: DecisionGroup,
    decide: (row: ActionRow) => void | Promise<void>,
  ) => {
    setBusyGroups(previous => ({ ...previous, [group.id]: true }));
    try {
      for (const row of group.rows)
        if (pendingRowIds.current.has(row.id)) await decide(row);
    } finally {
      setBusyGroups(previous => ({ ...previous, [group.id]: false }));
    }
  };
  const [assistant, setAssistant] = useState<AssistantSelection | null>(null);
  const column = useRef<HTMLDivElement>(null);
  const secondaryContent = useHasAttribute(
    column,
    SECONDARY_CONTENT_ATTRIBUTES,
  );
  const changes = useConfigurationChanges(computers);
  const shownChanges = changes.filter(change => {
    const needsReview =
      change.status === 'pending' || change.status === 'conflicted';
    return (
      filter === 'all' || (filter === 'pending' ? needsReview : !needsReview)
    );
  });
  const activeComputer = computers.find(
    computer => computer.id === assistant?.hostId,
  );
  const defaultComputer = computers.find(
    computer =>
      computer.status === 'connected' &&
      computer.capabilities.includes('configuration'),
  );
  const location = (hostId: string) => {
    const online = isOperationEnabled({ hostId });
    if (hostId === 'local' && computers.length <= 1 && online) return '';
    const name = computers.find(item => item.id === hostId)?.name ?? hostId;
    return online ? name : `${name} · Offline snapshot`;
  };
  const time = (at: string) =>
    filter === 'pending' ? null : <RelativeTime at={at} ago />;
  const rowMenu = (row: ActionRow | null, items: ReactNode[] = []) => {
    const selection = row && assistantSubject(row);
    const assisted =
      !!selection &&
      computers.some(
        computer =>
          computer.id === selection.hostId &&
          computer.capabilities.includes('configuration'),
      );
    if (!items.length && !assisted)
      return <span aria-hidden="true" className="size-7" />;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton label="Inbox item actions">
            <Ellipsis />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {items}
          {assisted && (
            <DropdownMenuItem onSelect={() => setAssistant(selection)}>
              Change how this reaches me
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };
  const frame = (
    key: string,
    content: ReactNode,
    menu: ReactNode,
    nested = false,
    below: ReactNode = null,
  ) => (
    <div key={key} data-inbox-row="" className="min-w-0">
      <div className="flex min-w-0 items-start">
        <div className="min-w-0 flex-1">{content}</div>
        <div
          className={cn('flex shrink-0 items-center', nested ? 'h-9' : 'h-11')}
        >
          {menu}
        </div>
      </div>
      {below}
    </div>
  );
  const ruleRowError = (row: ActionRow) =>
    row.type === 'rule'
      ? ruleErrors[inboxItemKey(row.item)]
      : row.type === 'approval'
        ? operationErrors[entityKey(row.session)]
        : undefined;
  const renderRow = (row: ActionRow, nested = false): ReactNode => {
    const wrap = (content: ReactNode, items?: ReactNode[]) =>
      frame(row.id, content, rowMenu(row, items), nested);
    if (row.type === 'gate-rule-proposal') {
      const title =
        sessions.find(
          session =>
            session.hostId === row.hostId &&
            session.id === row.row.taskSessionId,
        )?.title ?? row.row.workflow;
      if (
        gateFeedback?.hostId === row.hostId &&
        gateFeedback.row.id === row.row.id
      )
        return frame(
          row.id,
          <DecisionCard
            aria-label="Gate rule decision"
            title={title}
            location={location(row.hostId)}
            typeLabel="Gate rule proposal"
            summary={row.row.proposal.body.rule}
            meta={[
              <StatusMessage
                key="status"
                tone={undoError ? 'error' : 'success'}
              >
                {undoError ||
                  (gateFeedback.undone
                    ? 'Gate rule change undone'
                    : gateFeedback.row.status === 'dismissed'
                      ? 'Gate rule dismissed'
                      : 'Gate rule saved')}
              </StatusMessage>,
            ]}
          >
            <DecisionActions inline>
              {gateFeedback.row.changeId && !gateFeedback.undone && (
                <Button
                  variant="ghost"
                  disabled={undoPending}
                  onClick={() => void undoSaved()}
                >
                  Undo
                </Button>
              )}
              <Button variant="ghost" onClick={() => setGateFeedback(null)}>
                Close
              </Button>
            </DecisionActions>
          </DecisionCard>,
          rowMenu(null),
        );
      return wrap(
        <GateRuleRow
          row={row.row}
          hostId={row.hostId}
          title={title}
          location={location(row.hostId)}
          onSession={onSession}
          onSaved={(saved, hostId) => {
            setUndoError('');
            setGateFeedback({ row: saved, hostId });
          }}
        />,
      );
    }
    if (row.type === 'coordinator-wait') {
      const { session } = row;
      return wrap(
        <ListRow
          className="min-h-11"
          title={session.title}
          onClick={() => onSession(entityKey(session))}
          actions={
            <CoordinatorWait
              session={session}
              sessions={sessions}
              enabled={isOperationEnabled(session)}
              onContinue={() => onContinueCoordinator(session)}
            />
          }
          actionsPlacement="visible"
        />,
      );
    }
    if (row.type === 'steering') {
      const { session, request } = row;
      return wrap(
        <DecisionCard
          title={session.title}
          location={location(session.hostId)}
          {...rowAnchor(session.hostId, row.id)}
          aria-label={`Approve feedback: ${session.title}`}
          data-inbox-kind="decision-needed"
          kind="worker"
          typeLabel="Feedback for a worker"
          onOpen={() => onSession(entityKey(session))}
          summary={firstLine(request.text)}
          fullSummary={request.text}
          details={<DetailText>{request.text}</DetailText>}
          detailsLabel="Full text"
          meta={[time(request.createdAt)]}
        >
          <SteeringDecisionActions
            child={session}
            request={request}
            enabled={operationEnabled && isOperationEnabled(session)}
            onDecide={decideChildSteeringInHost}
          />
        </DecisionCard>,
      );
    }
    if (row.type === 'turn-question') {
      const { session, question } = row;
      return wrap(
        <DecisionCard
          {...rowAnchor(session.hostId, row.id)}
          aria-label={`Question for you: ${session.title}`}
          data-inbox-kind="question-for-you"
          title={session.title}
          onOpen={() => onSession(entityKey(session), question.messageId)}
          why={
            question.questions.some(item => item.options.length)
              ? 'Asks you to choose an option'
              : 'Asks for your reply'
          }
          location={location(session.hostId)}
        >
          <TurnQuestionReply
            questions={question.questions}
            enabled={
              operationEnabled &&
              isOperationEnabled(session) &&
              !ruleItems.some(
                item =>
                  item.status === 'pending' &&
                  item.action === 'hold' &&
                  item.sessionId === session.id &&
                  item.hostId === session.hostId,
              )
            }
            onReply={(text, messageId) =>
              onReply(session, question.runId, text, messageId)
            }
          />
        </DecisionCard>,
      );
    }
    if (row.type === 'workflow-gate') {
      const { run, step } = row;
      const task = sessions.find(
        session =>
          session.hostId === run.hostId && session.id === run.sessionId,
      );
      const body =
        run.workflow.steps.find(item => item.name === step.name)?.body.trim() ||
        'Review this step before the workflow continues.';
      const brief = firstLine(body);
      const preparation = step.recommendation;
      const preparationLabel = preparation?.unavailable
        ? preparation.reason
        : preparation
          ? `${preparation.outcome === 'would-approve' ? 'Recommend approval' : 'Recommend review'} · ${preparation.reason}`
          : undefined;
      return wrap(
        <DecisionCard
          aria-label={`Workflow gate: ${step.name}`}
          data-host-id={run.hostId}
          data-workflow-step-id={step.id}
          kind="result"
          typeLabel="Workflow gate"
          title={brief}
          openLabel={`Open session: ${task?.title ?? run.specTitle}`}
          onOpen={
            run.sessionId
              ? () => onSession(hostKey(run.sessionId!, run.hostId))
              : undefined
          }
          location={location(run.hostId)}
          summary={preparationLabel}
          hideSummaryWhenExpanded
          details={
            preparation || brief !== body ? (
              <div className="space-y-1">
                <DetailText>{preparation?.report?.summary ?? body}</DetailText>
                {preparation?.report?.evidence && (
                  <DetailText>{preparation.report.evidence}</DetailText>
                )}
                {preparation?.report?.references.length ? (
                  <DetailText>
                    Evidence: {preparation.report.references.join(', ')}
                  </DetailText>
                ) : null}
                {preparationLabel && (
                  <DetailText>{preparationLabel}</DetailText>
                )}
              </div>
            ) : undefined
          }
          detailsLabel={preparation ? 'Preparation' : 'Full step'}
          meta={[time(row.at)]}
        >
          <WorkflowGateDecision
            run={run}
            step={step}
            showPreparation={false}
            enabled={isOperationEnabled(run)}
          />
        </DecisionCard>,
      );
    }
    if (row.type === 'review') {
      const { review } = row;
      const origin = originLabel?.(review) ?? '';
      const title =
        sessions.find(
          session =>
            session.id === review.sessionId && session.hostId === review.hostId,
        )?.title ?? review.title;
      const awaitingGate = rows.some(
        item =>
          item.type === 'workflow-gate' &&
          item.run.hostId === review.hostId &&
          item.run.sessionId === review.sessionId,
      );
      const reviewError = decisionProps.decisionErrors[entityKey(review)];
      const preview = reviewPreview(review);
      return wrap(
        <DecisionCard
          {...rowAnchor(review.hostId, row.id)}
          aria-label={`Review result: ${review.title}, version ${review.version}`}
          data-host-id={review.hostId}
          title={
            origin.startsWith('Automation · ')
              ? origin.slice('Automation · '.length)
              : title
          }
          kind="result"
          typeLabel={
            review.status === 'pending'
              ? 'Saved result'
              : reviewStatusLabels[review.status]
          }
          why={resultReason(review)}
          data-inbox-kind="result-to-review"
          onOpen={() =>
            onSession(
              hostKey(review.sessionId, review.hostId),
              `review-${review.id}`,
            )
          }
          location={location(review.hostId)}
          summary={preview}
          details={
            review.decision?.feedback ? (
              <DetailText>{review.decision.feedback}</DetailText>
            ) : undefined
          }
          detailsLabel="Feedback"
          meta={[
            origin && <span data-origin="automation">{origin}</span>,
            review.diff.files.length > 0 && (
              <Button
                variant="quiet"
                size="inline"
                onClick={() => onDiff(review)}
              >
                Open diff
              </Button>
            ),
            `Version ${review.version}`,
            review.diff.status === 'unavailable' && 'Diff unavailable',
            time(review.createdAt),
          ]}
        >
          {awaitingGate ? (
            <DecisionActions
              inline
              status={
                <StatusMessage>
                  Decide the workflow step before reviewing this result.
                </StatusMessage>
              }
            >
              {null}
            </DecisionActions>
          ) : review.status === 'pending' ? (
            <ReviewDecision compact review={review} {...decisionProps} />
          ) : (
            reviewError && (
              <DecisionActions
                inline
                status={
                  <StatusMessage tone="error">{reviewError}</StatusMessage>
                }
              >
                {null}
              </DecisionActions>
            )
          )}
        </DecisionCard>,
      );
    }
    if (row.type === 'rule') {
      const { item } = row;
      const key = inboxItemKey(item);
      const pending = item.status === 'pending';
      const external = item.binding === 'external';
      const launch = launchRequest(item);
      const subjectSession = sessions.find(
        session =>
          session.id === item.sessionId && session.hostId === item.hostId,
      );
      const sessionTitle = subjectSession?.title ?? item.sessionTitle;
      const actions = inboxRuleActions(item);
      const overflow = actions.slice(VISIBLE_INBOX_RULE_ACTIONS);
      const noteText = note?.id === row.id ? note.text : null;
      const takesNote = actions.some(action => action.takesNote);
      const enabled = isOperationEnabled(item) && !rulePending[key];
      const body = item.presentation.text.trim();
      const computer = location(item.hostId);
      const openSubject =
        item.sessionId || item.presentation.pullRequest
          ? () =>
              item.sessionId
                ? onSession(hostKey(item.sessionId, item.hostId))
                : item.presentation.pullRequest &&
                  onRuleOpenPullRequest(item, item.presentation.pullRequest)
          : undefined;
      return wrap(
        <DecisionCard
          aria-label={
            external
              ? `External Inbox item: ${item.subject}`
              : item.binding === 'workflow-launch'
                ? `Workflow launch request from ${item.sessionTitle}`
                : `Inbox rule ${item.rule.name}: ${item.sessionTitle}`
          }
          id={`inbox-${item.hostId}-${item.id}`}
          tabIndex={-1}
          nested={nested}
          data-host-id={item.hostId}
          typeLabel={
            nested
              ? undefined
              : !pending
                ? inboxRuleMeta(item)
                : external
                  ? 'External request'
                  : item.binding === 'workflow-launch'
                    ? 'Workflow launch'
                    : item.trigger === 'workflow-step'
                      ? 'Workflow step hold'
                      : item.action === 'hold'
                        ? 'Held by a rule'
                        : 'Inbox rule'
          }
          data-inbox-rule={item.rule?.name}
          data-inbox-type={external ? 'external' : undefined}
          title={
            external
              ? item.subject
              : nested && launch
                ? launch.title
                : sessionTitle
          }
          openLabel={
            item.sessionId ? `Open session: ${sessionTitle}` : undefined
          }
          onOpen={external || (nested && launch) ? undefined : openSubject}
          data-inbox-kind="decision-needed"
          location={
            external
              ? [!nested && item.source, computer].filter(Boolean).join(' · ')
              : computer
          }
          summary={
            launch
              ? [!nested && launch.title !== launch.workflow && launch.title]
                  .concat(launchSentence(launch))
                  .filter(Boolean)
                  .join(' · ')
              : external
                ? firstLine(body) || item.subject
                : `${item.rule.name} · ${firstLine(item.presentation.command ?? item.subject)}`
          }
          fullSummary={launch ? undefined : (item.presentation.command ?? body)}
          details={
            launch ? (
              <div className="space-y-1">
                <DetailFacts facts={[launch.agent]} directory={launch.folder} />
                {launch.prompt && <DetailText>{launch.prompt}</DetailText>}
                <HelperText>{item.rule?.description}</HelperText>
              </div>
            ) : (
              <InboxRuleSummary
                item={item}
                hideSource
                onOpenChanges={
                  item.sessionId ? () => onRuleOpenChanges(item) : undefined
                }
                onOpenPullRequest={reference =>
                  onRuleOpenPullRequest(item, reference)
                }
              />
            )
          }
          meta={[external && !!item.sessionId && sessionTitle, time(row.at)]}
        >
          <InboxRuleDecisions
            compact
            item={item}
            enabled={isOperationEnabled(item)}
            deciding={!!rulePending[key]}
            error={ruleErrors[key]}
            note={noteText}
            onNoteChange={text =>
              setNote(text === null ? null : { id: row.id, text })
            }
            onDecide={decision => void onRuleDecision(item, decision)}
          />
        </DecisionCard>,
        [
          ...overflow.map(action => (
            <DropdownMenuItem
              key={action.label}
              disabled={!enabled}
              onSelect={() =>
                void onRuleDecision(item, inboxRuleDecision(action, noteText))
              }
            >
              {action.label}
            </DropdownMenuItem>
          )),
          ...(takesNote && noteText === null
            ? [
                <DropdownMenuItem
                  key="note"
                  disabled={!enabled}
                  onSelect={() => setNote({ id: row.id, text: '' })}
                >
                  Add {inboxRuleNoteName(item)}
                </DropdownMenuItem>,
              ]
            : []),
        ],
      );
    }
    if (row.type === 'automation' && row.kind !== 'start') {
      const { job, at, kind } = row;
      const key = entityKey(job);
      const deciding = !!automationPending[key];
      const approving = kind === 'approval';
      const reason =
        (approving ? job.approval?.reason : job.notice?.message) ?? '';
      return wrap(
        <DecisionCard
          data-inbox-kind={approving ? 'decision-needed' : 'automation-notice'}
          aria-label={`${approving ? 'Automation approval' : 'Automation note'}: ${job.name}`}
          data-host-id={job.hostId}
          typeLabel={approving ? 'Automation approval' : 'Automation note'}
          title={job.name}
          openLabel={`Open automation: ${job.name}`}
          onOpen={() => onAutomation(job)}
          location={location(job.hostId)}
          summary={firstLine(reason)}
          fullSummary={reason}
          meta={[time(at)]}
        >
          <DecisionActions
            inline
            status={
              <OperationStatus
                deciding={deciding}
                error={automationErrors[key]}
              />
            }
          >
            {approving ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!isOperationEnabled(job) || deciding}
                  onClick={() => onAutomationResolve(job, 'approve')}
                >
                  Approve
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onAutomation(job)}
                >
                  Review
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="ghost"
                disabled={!isOperationEnabled(job) || deciding}
                onClick={() => onAutomationResolve(job, 'acknowledge-notice')}
              >
                Dismiss
              </Button>
            )}
          </DecisionActions>
        </DecisionCard>,
      );
    }
    if (row.type === 'automation') {
      const { job, at } = row;
      const key = entityKey(job);
      const deciding = !!automationPending[key];
      return wrap(
        <DecisionCard
          aria-label={`Automation start: ${job.name}`}
          data-host-id={job.hostId}
          typeLabel="Automation start"
          title={job.name}
          openLabel={`Open automation: ${job.name}`}
          onOpen={() => onAutomation(job)}
          location={location(job.hostId)}
          summary="The check output changed since the last run."
          meta={[time(at)]}
        >
          <Decisions
            accept="Start"
            decline="Skip"
            enabled={isOperationEnabled(job) && !deciding}
            status={
              <OperationStatus
                deciding={deciding}
                error={automationErrors[key]}
              />
            }
            onDecide={decision =>
              onAutomationDecision(
                job,
                decision === 'accept' ? 'start' : 'skip',
              )
            }
          />
        </DecisionCard>,
      );
    }
    const { session } = row;
    const operationError = operationErrors[entityKey(session)];
    const parentTitle = session.parentId
      ? sessions.find(
          item =>
            item.id === session.parentId && item.hostId === session.hostId,
        )?.title
      : undefined;
    const from = parentTitle ? `for ${parentTitle}` : '';
    if (row.type === 'plan') {
      const { plan } = row;
      const preview =
        compactPreview(
          (plan.text ?? '').replace(/^#{1,6}\s.*$/gm, '').replace(/[*_`]/g, ''),
          180,
        ) || 'Empty plan';
      return wrap(
        <DecisionCard
          data-inbox-kind="decision-needed"
          typeLabel={plan.round > 0 ? `Plan ${plan.round + 1}` : 'Plan'}
          why="Plan needs your approval"
          {...rowAnchor(session.hostId, row.id)}
          aria-label={`Plan: ${session.title}`}
          data-host-id={session.hostId}
          title={session.title}
          onOpen={() => onSession(entityKey(session), `plan-${plan.id}`)}
          location={location(session.hostId)}
          summary={preview}
          details={plan.text ? <DetailText>{plan.text}</DetailText> : undefined}
          detailsLabel="Full plan"
          meta={[
            `then ${modeLabel(session.provider, plan.targetMode)}`,
            from,
            time(row.at),
          ]}
        >
          <PlanDecision session={session} actions={stages} compact />
        </DecisionCard>,
      );
    }
    if (row.type === 'question') {
      const { record } = row;
      return wrap(
        <DecisionCard
          typeLabel={
            record.question.kind === 'product'
              ? 'Product question'
              : 'Technical question'
          }
          {...rowAnchor(session.hostId, row.id)}
          aria-label={`Question: ${session.title}`}
          data-host-id={session.hostId}
          title={session.title}
          onOpen={() => onSession(entityKey(session), `question-${record.id}`)}
          location={location(session.hostId)}
          summary={record.question.question}
          details={
            record.question.recommendation ? (
              <DetailText>{record.question.recommendation}</DetailText>
            ) : undefined
          }
          detailsLabel="Recommendation"
          meta={[from, time(row.at)]}
        >
          <QuestionAnswer
            session={session}
            record={record}
            actions={stages}
            compact
          />
        </DecisionCard>,
      );
    }
    if (row.type === 'parent') {
      const { request } = row;
      const deciding = !!parentPending[row.id];
      return wrap(
        <DecisionCard
          typeLabel="Coordinator request"
          {...rowAnchor(session.hostId, row.id)}
          aria-label={`Join coordinator: ${session.title}`}
          data-host-id={session.hostId}
          title={session.title}
          onOpen={() => onSession(entityKey(session))}
          location={location(session.hostId)}
          summary={`${request.parentTitle} asks to coordinate this session.`}
          meta={[time(request.requestedAt)]}
        >
          <Decisions
            accept="Allow"
            decline="Decline"
            enabled={
              operationEnabled && isOperationEnabled(session) && !deciding
            }
            status={
              <OperationStatus deciding={deciding} error={operationError} />
            }
            onDecide={decision =>
              onParent(
                {
                  sessionId: session.id,
                  requestId: request.id,
                  decision,
                },
                session.hostId,
              )
            }
          />
        </DecisionCard>,
      );
    }
    if (row.type === 'approval') {
      const { approval } = row;
      const deciding = !!approvalPending[row.id];
      const enabled =
        operationEnabled && isOperationEnabled(session) && !deciding;
      const directory = approval.directory ?? session.directory;
      const always = approvalOffersAlways(approval);
      const respond = (decision: ApprovalDecision) =>
        session.runId
          ? onApproval(
              {
                sessionId: session.id,
                runId: session.runId,
                requestId: approval.id,
                ...decision,
              },
              session.hostId,
            )
          : undefined;
      return wrap(
        <DecisionCard
          data-inbox-kind="decision-needed"
          {...rowAnchor(session.hostId, row.id)}
          aria-label={`Operation approval: ${session.title}`}
          kind="operation"
          typeLabel={nested ? undefined : 'Operation approval'}
          nested={nested}
          data-approval-id={approval.id}
          data-host-id={session.hostId}
          title={nested ? approval.title : session.title}
          onOpen={
            nested
              ? undefined
              : () => onSession(entityKey(session), `approval-${approval.id}`)
          }
          location={location(session.hostId)}
          why={approval.automation ? 'Outside its rules' : undefined}
          summary={approvalPreview(approval) || approval.title}
          fullSummary={`${approval.title}\n${approval.detail}`}
          details={
            <div className="space-y-1.5">
              <CodeBlock
                code={approval.detail || approval.title}
                variant="flat"
                aria-label="Operation"
                wrap
                maxHeightClassName="max-h-40"
              />
              <DetailFacts
                facts={[approvalKindLabels[approval.kind], session.provider]}
                directory={directory}
              />
              {approval.automation ? (
                <HelperText data-automation-refusal="">
                  {automationRefusal(approval.automation)}
                </HelperText>
              ) : (
                approval.allowRuleReason && (
                  <HelperText>
                    Always allow unavailable. {approval.allowRuleReason}
                  </HelperText>
                )
              )}
            </div>
          }
          meta={[directoryLabel(directory)]}
        >
          <ApprovalActions
            compact
            approval={approval}
            sessionId={session.id}
            runId={session.runId ?? ''}
            hostId={session.hostId}
            enabled={enabled}
            denying={denying === row.id}
            onDenyingChange={open => setDenying(open ? row.id : null)}
            validateRule={validateApprovalRuleInHost}
            onDecide={decision => void respond(decision)}
          />
          <div className="col-span-full space-y-1">
            <OperationStatus deciding={deciding} error={operationError} />
          </div>
        </DecisionCard>,
        always
          ? [
              <DropdownMenuItem
                key="deny"
                disabled={!enabled}
                onSelect={() => setDenying(row.id)}
              >
                Deny
              </DropdownMenuItem>,
            ]
          : [],
      );
    }
    const { delegation } = row;
    const deciding = !!delegationPending[row.id];
    const enabled =
      operationEnabled && isOperationEnabled(session) && !deciding;
    return wrap(
      <DecisionCard
        {...rowAnchor(session.hostId, row.id)}
        aria-label={`Start worker: ${delegation.title}`}
        data-host-id={session.hostId}
        kind="worker"
        typeLabel="Worker approval"
        title={delegation.title}
        openLabel={`Open session: ${session.title}`}
        onOpen={() =>
          onSession(entityKey(session), `delegation-${delegation.id}`)
        }
        location={location(session.hostId)}
        summary={[
          delegation.scope || firstLine(delegation.task),
          `${modeLabel(delegation.provider, delegation.mode)} in ${directoryLabel(delegation.directory)}`,
        ]
          .filter(Boolean)
          .join(' · ')}
        details={
          <div className="space-y-1">
            <DetailFacts
              facts={[
                `From ${session.title}`,
                delegation.provider,
                modelLabel(delegation.model),
              ]}
              directory={delegation.directory}
            />
            <DetailText>{delegation.task}</DetailText>
          </div>
        }
        detailsLabel="Task"
      >
        <Decisions
          accept="Approve worker"
          decline="Decline"
          enabled={enabled}
          status={
            <OperationStatus deciding={deciding} error={operationError} />
          }
          onDecide={decision => {
            if (session.runId)
              onDelegation(
                {
                  sessionId: session.id,
                  runId: session.runId,
                  delegationId: delegation.id,
                  decision,
                },
                session.hostId,
              );
          }}
        />
      </DecisionCard>,
    );
  };
  const renderGroup = (group: DecisionGroup): ReactNode => {
    const count = group.rows.length;
    const busy = !!busyGroups[group.id];
    const failed = group.rows.filter(ruleRowError).length;
    const open =
      openGroups[group.id] ??
      (failed > 0 ||
        group.rows.some(row => row.id === note?.id || row.id === denying));
    const setOpen = (next: boolean) =>
      setOpenGroups(previous => ({ ...previous, [group.id]: next }));
    const members = (
      <div className="relative mb-2 ml-2 pl-1">
        <Separator
          orientation="vertical"
          className="absolute inset-y-0 left-0"
        />
        <ListGroup as="div" data-inbox-group-members="">
          {group.rows.map(row => renderRow(row, true))}
        </ListGroup>
      </div>
    );
    const status = (
      <>
        {busy && (
          <StatusMessage tone="loading">Sending decisions…</StatusMessage>
        )}
        {!busy && failed > 0 && (
          <StatusMessage tone="error">
            {failed} of {count} could not be sent and still wait below.
          </StatusMessage>
        )}
      </>
    );
    if (group.kind === 'approval') {
      const { session } = group.rows[0]!;
      const enabled =
        operationEnabled &&
        isOperationEnabled(session) &&
        !busy &&
        !!session.runId;
      const respondAll = (decision: 'accept' | 'decline') =>
        void runGroup(group, row =>
          row.type === 'approval' && row.session.runId
            ? onApproval(
                {
                  sessionId: row.session.id,
                  runId: row.session.runId,
                  requestId: row.approval.id,
                  decision,
                },
                row.session.hostId,
              )
            : undefined,
        );
      return frame(
        group.id,
        <DecisionCard
          aria-label={`${plural(count, 'operation approval')} from ${session.title}`}
          data-inbox-group="approval"
          data-inbox-kind="decision-needed"
          kind="operation"
          typeLabel={`${plural(count, 'operation approval')} from`}
          title={session.title}
          onOpen={() => onSession(entityKey(session))}
          location={location(session.hostId)}
          summary={group.rows
            .map(row => approvalPreview(row.approval) || row.approval.title)
            .join(' · ')}
          details
          detailsBelow
          detailsLabel={`Show all ${count}`}
          detailsOpen={open}
          onDetailsOpenChange={setOpen}
        >
          <DecisionActions inline status={status}>
            <Button
              variant="secondary"
              disabled={!enabled}
              onClick={() => respondAll('accept')}
            >
              Allow all once
            </Button>
            <Button
              variant="ghost"
              disabled={!enabled}
              onClick={() => respondAll('decline')}
            >
              Deny all
            </Button>
          </DecisionActions>
        </DecisionCard>,
        rowMenu(null),
        false,
        open && members,
      );
    }
    const items = group.rows.map(row => row.item);
    const first = items[0]!;
    const enabled = isOperationEnabled(first) && !busy;
    const matches = (left: InboxRuleAction, right: InboxRuleAction) =>
      left.decision.decision === right.decision.decision &&
      left.decision.option === right.decision.option;
    const shared = inboxRuleActions(first).filter(action =>
      items.every(item =>
        inboxRuleActions(item).some(other => matches(other, action)),
      ),
    );
    const launches = items.map(launchRequest);
    const firstLaunch = launches[0];
    const sameLaunch =
      firstLaunch &&
      launches.every(
        launch =>
          launch?.workflow === firstLaunch.workflow &&
          launch.folder === firstLaunch.folder &&
          launch.mode === firstLaunch.mode,
      );
    const offered = shared.filter(
      action =>
        group.kind !== 'launch' ||
        action.decision.option !== ALLOW_WORKFLOW_LAUNCH_ALWAYS ||
        sameLaunch,
    );
    const decideAll = (selected: InboxRuleAction) =>
      void runGroup(group, row => {
        if (row.type !== 'rule') return;
        const action = inboxRuleActions(row.item).find(candidate =>
          matches(candidate, selected),
        );
        return action
          ? onRuleDecision(row.item, inboxRuleDecision(action, null))
          : undefined;
      });
    const allLabel = (label: string) =>
      label === 'Always allow'
        ? label
        : /^(Allow|Approve|Decline|Dismiss)\b/u.test(label)
          ? label.replace(/^(\w+)/u, '$1 all')
          : `${label} all`;
    const session = sessions.find(
      candidate =>
        candidate.id === first.sessionId && candidate.hostId === first.hostId,
    );
    const source =
      first.binding === 'external'
        ? first.source
        : (session?.title ?? first.sessionTitle);
    const noun =
      group.kind === 'launch'
        ? 'workflow launch'
        : group.kind === 'external'
          ? 'external request'
          : 'held operation';
    const heading =
      group.kind === 'launch'
        ? `${count} workflow launches`
        : plural(count, noun);
    const workflows = [
      ...new Set(launches.map(launch => launch?.workflow).filter(Boolean)),
    ];
    const folders = [
      ...new Set(launches.map(launch => launch?.folderName).filter(Boolean)),
    ];
    const modes = [
      ...new Set(launches.map(launch => launch?.mode).filter(Boolean)),
    ];
    return frame(
      group.id,
      <DecisionCard
        aria-label={`${heading} from ${source}`}
        data-inbox-group={group.kind}
        data-inbox-kind="decision-needed"
        data-host-id={first.hostId}
        typeLabel={`${heading} from`}
        title={source}
        onOpen={
          first.binding !== 'external' && first.sessionId
            ? () => onSession(hostKey(first.sessionId!, first.hostId))
            : undefined
        }
        location={location(first.hostId)}
        summary={
          group.kind === 'launch' && workflows.length
            ? `${workflows.join(', ')} in ${folders.join(', ')} · ${modes.join(', ')}`
            : group.kind === 'external'
              ? items.map(item => firstLine(item.presentation.text)).join(' · ')
              : items
                  .map(item =>
                    firstLine(item.presentation.command ?? item.subject),
                  )
                  .join(' · ')
        }
        details
        detailsBelow
        detailsLabel={`Show all ${count}`}
        detailsOpen={open}
        onDetailsOpenChange={setOpen}
      >
        <DecisionActions inline status={status}>
          {offered.slice(0, VISIBLE_INBOX_RULE_ACTIONS).map((action, index) => (
            <Button
              key={JSON.stringify(action.decision)}
              variant={index === 0 ? 'secondary' : 'ghost'}
              className="max-w-48"
              disabled={!enabled}
              onClick={() => decideAll(action)}
            >
              <span className="truncate">{allLabel(action.label)}</span>
            </Button>
          ))}
        </DecisionActions>
      </DecisionCard>,
      rowMenu(
        null,
        offered.slice(VISIBLE_INBOX_RULE_ACTIONS).map(action => (
          <DropdownMenuItem
            key={JSON.stringify(action.decision)}
            disabled={!enabled}
            onSelect={() => decideAll(action)}
          >
            {allLabel(action.label)}
          </DropdownMenuItem>
        )),
      ),
      false,
      open && members,
    );
  };
  const inbox = (
    <section
      aria-label="Inbox"
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <PanelStrip className="px-0">
        <PageColumn className="flex items-center justify-between gap-3">
          <Text size="xs" tone="muted" tabular className="px-2">
            {decisionCount + shownChanges.length > 0 &&
              `${decisionCount + shownChanges.length} ${filter === 'history' ? 'past decisions' : filter === 'all' ? 'items' : 'pending'}`}
          </Text>
          {defaultComputer && (
            <IconButton
              className="ml-auto"
              label="Open Inbox assistant"
              onClick={() =>
                setAssistant({ hostId: defaultComputer.id, subject: null })
              }
            >
              <MessageSquareText />
            </IconButton>
          )}
          <SegmentedControl<Filter>
            label="Inbox view"
            value={filter}
            options={[
              { value: 'pending', label: 'Pending' },
              { value: 'history', label: 'History' },
              { value: 'all', label: 'All' },
            ]}
            onChange={setFilter}
          />
        </PageColumn>
      </PanelStrip>
      <div ref={column} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <PageColumn className="flex min-h-full flex-col pt-1 pb-6">
          {notice}
          <HiddenFeatureNotice
            areas={rows.map(rowFeatureArea)}
            className="mb-2"
          />
          {filter !== 'all' &&
            automatic?.(filter === 'history', () => setFilter('history'))}
          {filter !== 'history' && lessons}
          {filter !== 'history' &&
            gateRules.errors.map(message => (
              <StatusMessage key={message} className="mb-2 px-2" tone="error">
                {message}
              </StatusMessage>
            ))}
          {error && (
            <div className="mb-4 flex flex-wrap items-center gap-3 px-2">
              <StatusMessage tone="error">{error}</StatusMessage>
              <Button variant="ghost" onClick={onRefresh}>
                Refresh results
              </Button>
            </div>
          )}
          {loading && (
            <StatusMessage tone="loading" className="px-2 py-3">
              Loading results…
            </StatusMessage>
          )}
          {filter !== 'history' &&
            decisionProps.blockedReason &&
            reviews.some(review => review.status === 'pending') && (
              <StatusMessage className="mb-3 px-2">
                {decisionProps.blockedReason}
              </StatusMessage>
            )}
          {filter !== 'history' &&
            !operationEnabled &&
            rows.some(
              row =>
                row.type === 'approval' ||
                row.type === 'delegation' ||
                row.type === 'parent' ||
                row.type === 'plan' ||
                row.type === 'question' ||
                row.type === 'turn-question' ||
                row.type === 'steering' ||
                row.type === 'automation',
            ) && (
              <StatusMessage className="mb-3 px-2">
                Reconnect to respond to pending requests.
              </StatusMessage>
            )}
          {shownChanges.map(change => (
            <ConfigurationChangeRow
              key={`${change.hostId}/${change.id}`}
              change={change}
              computer={location(change.hostId) || 'Local'}
              online={isOperationEnabled(change)}
              onOpenSession={id => onSession(hostKey(id, change.hostId))}
            />
          ))}
          {rows.length > 0 ? (
            <ListGroup as="div">
              {entries.map(entry =>
                entry.type === 'group' ? renderGroup(entry) : renderRow(entry),
              )}
            </ListGroup>
          ) : (
            !shownChanges.length &&
            !loading &&
            !error &&
            !secondaryContent && (
              <EmptyState
                icon={Inbox}
                className="flex-1"
                title={
                  filter === 'history'
                    ? 'No past decisions'
                    : 'You are all caught up'
                }
                description={
                  filter === 'history'
                    ? 'Decisions and feedback will appear here.'
                    : 'Requests and completed results will appear here.'
                }
              />
            )
          )}
        </PageColumn>
      </div>
    </section>
  );
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1">
      {inbox}
      {assistant && activeComputer && (
        <InboxAssistant
          key={
            assistant.hostId +
            '/' +
            (assistant.subject?.kind ?? '') +
            '/' +
            (assistant.subject?.id ?? '')
          }
          computer={activeComputer}
          subject={assistant.subject}
          changes={changes}
          close={() => setAssistant(null)}
          openSession={id => onSession(hostKey(id, assistant.hostId))}
        />
      )}
    </div>
  );
}
