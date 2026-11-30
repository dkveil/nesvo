import type {
  DecideDelegationInput,
  DecideSessionParentInput,
  DecideReviewInput,
  DesktopReview as Review,
  DesktopSession as Session,
  PullRequestReference,
  RespondApprovalInput,
} from '@nesvo/contracts';
import { entityKey, hostKey } from '@/shared/lib/host-key';
import { StatusMessage } from '@/shared/ui/status-message';
import { ReviewInbox } from '@/widgets/review-inbox';
import type { useInboxGateRules } from '@/widgets/review-inbox/use-inbox-gate-rules';
import type { useInboxItems, HostedInboxItem } from '@/features/inbox-rules';
import type { useStageDecisions } from '@/widgets/session-stages';
import { AutonomyInbox } from '@/features/computer-autonomy/autonomy-inbox';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { LessonInbox } from '@/widgets/lesson-inbox';
import type { ScheduledJob } from '@/entities/scheduled-job';
import type { ReactElement } from 'react';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';

type InboxPaneProps = {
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
  inboxGateRules: ReturnType<typeof useInboxGateRules>;
  inboxLink: {
    hostId: string;
    id: string;
  } | null;
  inboxRules: ReturnType<typeof useInboxItems>;
  openRuleChanges: (item: HostedInboxItem) => void;
  openRulePullRequest: (
    item: HostedInboxItem,
    reference: PullRequestReference,
  ) => void;
  routeOf: (session: Session) => 'inbox' | 'parent' | 'both';
  computerAutonomy: ReturnType<typeof useComputerAutonomy>;
  store: WorkspaceStore;
  select: (id: string, targetId?: string) => void;
  automations: WorkspaceAutomations;
  automationPending: Record<string, boolean>;
  automationErrors: Record<string, string>;
  openAutomations: (target?: string) => void;
  decideAutomationStart: (
    job: ScheduledJob,
    decision: 'start' | 'skip',
  ) => Promise<void>;
  resolveAutomation: (
    job: ScheduledJob,
    action: 'approve' | 'acknowledge-notice',
  ) => Promise<void>;
  errors: Record<string, string>;
  approvalPending: Record<string, boolean>;
  delegationPending: Record<string, boolean>;
  parentPending: Record<string, boolean>;
  continueCoordinator: (session: Session) => Promise<void>;
  openInboxDiff: (review: Review) => void;
  replyToQuestion: (
    session: Session,
    runId: string,
    text: string,
    messageId: string,
  ) => Promise<void>;
  stages: ReturnType<typeof useStageDecisions>;
  decideSessionParent: (
    input: DecideSessionParentInput,
    hostId?: string,
  ) => Promise<void>;
  respondApproval: (
    input: RespondApprovalInput,
    hostId?: string,
  ) => Promise<void>;
  decideDelegation: (
    input: DecideDelegationInput,
    hostId?: string,
  ) => Promise<void>;
  jobOf: (
    session: Pick<Session, 'hostId' | 'scheduledJobId' | 'workflowRunId'>,
  ) => ScheduledJob | undefined;
  isAutomationSession: (session: Session) => boolean;
  runningAutomations: Session[];
  automationBusy: (session: Session, reportKey?: string) => ReactElement;
  automationErrorKey: (session: Session) => string;
  agentReviewSession: (session: Session) => boolean;
};

export function InboxPane({
  reviewDecisionProps,
  inboxGateRules,
  inboxLink,
  inboxRules,
  openRuleChanges,
  openRulePullRequest,
  routeOf,
  computerAutonomy,
  store,
  select,
  automations,
  automationPending,
  automationErrors,
  openAutomations,
  decideAutomationStart,
  resolveAutomation,
  errors,
  approvalPending,
  delegationPending,
  parentPending,
  continueCoordinator,
  openInboxDiff,
  replyToQuestion,
  stages,
  decideSessionParent,
  respondApproval,
  decideDelegation,
  jobOf,
  isAutomationSession,
  runningAutomations,
  automationBusy,
  automationErrorKey,
  agentReviewSession,
}: InboxPaneProps) {
  return (
    <ReviewInbox
      {...reviewDecisionProps}
      gateRules={inboxGateRules}
      linkedItem={inboxLink}
      ruleItems={inboxRules.items}
      rulePending={inboxRules.pending}
      ruleErrors={inboxRules.errors}
      onRuleDecision={inboxRules.decide}
      onRuleOpenChanges={openRuleChanges}
      onRuleOpenPullRequest={openRulePullRequest}
      routeOf={routeOf}
      automatic={(history, showHistory) => (
        <AutonomyInbox
          controller={computerAutonomy}
          computers={store.computers}
          sessions={store.sessions}
          history={history}
          onHistory={showHistory}
          onSession={(hostId, sessionId) => select(hostKey(sessionId, hostId))}
        />
      )}
      reviews={store.reviews}
      workflowRuns={store.workflowRuns}
      workflowSteps={store.workflowSteps}
      automations={automations.jobs}
      automationPending={automationPending}
      automationErrors={automationErrors}
      onAutomation={job => openAutomations(entityKey(job))}
      onAutomationDecision={(job, decision) =>
        void decideAutomationStart(job, decision)
      }
      onAutomationResolve={(job, action) => void resolveAutomation(job, action)}
      sessions={store.sessions}
      loading={store.reviewsLoading}
      error={store.reviewsError}
      operationEnabled={!store.loading && !store.error}
      computers={store.computers}
      isOperationEnabled={session => store.hostReady(session.hostId)}
      operationErrors={errors}
      approvalPending={approvalPending}
      delegationPending={delegationPending}
      parentPending={parentPending}
      onContinueCoordinator={continueCoordinator}
      onDiff={openInboxDiff}
      onReply={replyToQuestion}
      stages={stages}
      onParent={(input, hostId) => void decideSessionParent(input, hostId)}
      onApproval={respondApproval}
      onDelegation={(input, hostId) => void decideDelegation(input, hostId)}
      onSession={select}
      onRefresh={store.reload}
      originLabel={review => {
        const session = store.sessions.find(
          item => item.id === review.sessionId && item.hostId === review.hostId,
        );
        const name = session && jobOf(session)?.name;
        if (session && agentReviewSession(session))
          return `Agent review · #${session.pullRequest?.number}`;
        return session && isAutomationSession(session)
          ? name
            ? `Automation · ${name}`
            : 'Automation'
          : '';
      }}
      lessons={
        <LessonInbox
          computers={store.computers}
          sessions={store.sessions}
          api={window.nesvo}
          onSession={select}
        />
      }
      notice={runningAutomations.map(session => (
        <div key={entityKey(session)} className="mb-3 space-y-1 px-2">
          <StatusMessage>{automationBusy(session)}</StatusMessage>
          {automationErrors[automationErrorKey(session)] && (
            <StatusMessage tone="error">
              {automationErrors[automationErrorKey(session)]}
            </StatusMessage>
          )}
        </div>
      ))}
    />
  );
}
