import { ListGroup } from '@/shared/ui/list-group';
import {
  pendingStageQuestion,
  pendingTurnQuestion,
  routesToParent,
  type DecisionRoute,
  type PullRequestReference,
  type RespondApprovalInput,
} from '@nesvo/contracts';
import type { ReactNode } from 'react';
import { approvalKindLabels, type Session } from '@/entities/session';
import {
  InboxRuleDecisions,
  InboxRuleSummary,
  inboxItemKey,
  inboxRuleMeta,
  type HostedInboxItem,
  type InboxItemDecision,
} from '@/features/inbox-rules';
import { resultReason, reviewPreview, type Review } from '@/entities/review';
import {
  ReviewDecision,
  type ReviewDecisionProps,
} from '@/features/review-decision';
import { TurnQuestionReply } from '@/features/review-decision/turn-question-reply';
import { entityKey } from '@/shared/lib/host-key';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { SteeringDecisionActions } from '@/features/session-mode/steering-decision-actions';
import type { DecideChildSteering } from '@/features/session-mode/session-mode-host';
import { SectionLabel } from '@/shared/ui/section-label';
import { StatusMessage } from '@/shared/ui/status-message';
import {
  PlanDecision,
  QuestionAnswer,
  type StageActions,
} from '@/widgets/session-stages';
import { DecisionCard } from '@/entities/review/decision-card';
import { DecisionActions } from '@/entities/review/decision-actions';
import { Separator } from '@/shared/ui/separator';
import { Text } from '@/shared/ui/text';

export type ChildDecisionsProps = {
  parent: Session;
  sessions: Session[];
  items: HostedInboxItem[];
  routeOf: (session: Session) => DecisionRoute;
  reviews: Review[];
  reviewDecisions: ReviewDecisionProps;
  onOpenDiff: (review: Review) => void;
  onReply: (
    session: Session,
    runId: string,
    text: string,
    messageId: string,
  ) => Promise<void>;
  enabled: boolean;
  stages: StageActions;
  rulePending: Record<string, boolean>;
  ruleErrors: Record<string, string>;
  onRuleDecision: (item: HostedInboxItem, decision: InboxItemDecision) => void;
  approvalPending: Record<string, boolean>;
  onApproval: (input: RespondApprovalInput, hostId: string) => void;
  onSteeringDecision: DecideChildSteering;
  onOpen: (sessionKey: string) => void;
  onOpenChanges: (item: HostedInboxItem) => void;
  onOpenPullRequest: (
    item: HostedInboxItem,
    reference: PullRequestReference,
  ) => void;
};

const firstLine = (text: string) =>
  text.split(String.fromCharCode(10))[0] ?? '';

function DetailText({
  children,
  scroll = false,
}: {
  children: ReactNode;
  scroll?: boolean;
}) {
  return (
    <Text
      as="p"
      size="ui"
      tone="default"
      breakAnywhere
      className={
        scroll
          ? 'max-h-64 overflow-y-auto whitespace-pre-wrap'
          : 'whitespace-pre-wrap'
      }
    >
      {children}
    </Text>
  );
}

export function ChildDecisions({
  parent,
  sessions,
  items,
  routeOf,
  reviews,
  reviewDecisions,
  onOpenDiff,
  onReply,
  enabled,
  stages,
  rulePending,
  ruleErrors,
  onRuleDecision,
  approvalPending,
  onApproval,
  onSteeringDecision,
  onOpen,
  onOpenChanges,
  onOpenPullRequest,
}: ChildDecisionsProps) {
  const ruleItems = items.filter(
    item =>
      item.status === 'pending' &&
      item.parentId === parent.id &&
      item.hostId === parent.hostId &&
      routesToParent(item.route),
  );
  const heldChildren = new Set(
    ruleItems
      .filter(item => item.binding === 'provider')
      .map(item => item.sessionId),
  );
  const allChildren = sessions.filter(
    session =>
      session.parentId === parent.id && session.hostId === parent.hostId,
  );
  const children = allChildren.filter(session =>
    routesToParent(routeOf(session)),
  );
  const steering = allChildren.flatMap(child =>
    (child.steeringRequests ?? [])
      .filter(
        request =>
          child.status === 'running' &&
          child.runId === request.runId &&
          routesToParent(request.route),
      )
      .map(request => ({ child, request })),
  );
  const turnQuestions = allChildren.flatMap(child => {
    const question = pendingTurnQuestion(child);
    return question && routesToParent(question.route)
      ? [{ child, question }]
      : [];
  });
  const results = reviews.flatMap(review => {
    const child = allChildren.find(
      item => item.id === review.sessionId && item.hostId === review.hostId,
    );
    return child &&
      review.status === 'pending' &&
      review.route &&
      routesToParent(review.route)
      ? [{ child, review }]
      : [];
  });
  const approvals = children.flatMap(child =>
    child.status === 'running' && child.runId && !heldChildren.has(child.id)
      ? child.pendingApprovals.map(approval => ({ child, approval }))
      : [],
  );
  const plans = children.filter(child => child.plan?.status === 'plan-ready');
  const questions = allChildren
    .filter(child =>
      routesToParent(child.questionRouteOverride ?? routeOf(child)),
    )
    .flatMap(child => {
      const question = pendingStageQuestion(child);
      return question ? [{ child, question }] : [];
    });
  const count =
    ruleItems.length +
    approvals.length +
    plans.length +
    questions.length +
    turnQuestions.length +
    steering.length +
    results.length;
  if (!count) return null;
  return (
    <section aria-label="Decisions from child sessions" className="space-y-1.5">
      <Separator className="mb-2" />
      <SectionLabel inset as="h2">
        {count === 1
          ? 'A child session waits for you'
          : `${count} child decisions wait for you`}
      </SectionLabel>
      <ListGroup as="div">
        {steering.map(({ child, request }) => (
          <DecisionCard
            key={request.id}
            aria-label={`Approve feedback: ${child.title}`}
            typeLabel="Approve feedback"
            title={child.title}
            onOpen={() => onOpen(entityKey(child))}
            summary={firstLine(request.text)}
            fullSummary={request.text}
            details={<DetailText>{request.text}</DetailText>}
            detailsLabel="Feedback text"
          >
            <SteeringDecisionActions
              child={child}
              request={request}
              enabled={enabled}
              onDecide={onSteeringDecision}
            />
          </DecisionCard>
        ))}
        {turnQuestions.map(({ child, question }) => (
          <DecisionCard
            key={question.messageId}
            aria-label={`Question for you: ${child.title}`}
            typeLabel="Question for you"
            title={child.title}
            onOpen={() => onOpen(entityKey(child))}
          >
            <TurnQuestionReply
              questions={question.questions}
              enabled={enabled}
              onReply={(text, id) => onReply(child, question.runId, text, id)}
            />
          </DecisionCard>
        ))}
        {results.map(({ child, review }) => (
          <DecisionCard
            key={review.id}
            aria-label={`Result to review: ${child.title}`}
            kind="result"
            typeLabel={resultReason(review)}
            title={child.title}
            onOpen={() => onOpen(entityKey(child))}
            summary={reviewPreview(review)}
            meta={[
              review.diff.files.length > 0 && (
                <Button
                  size="inline"
                  variant="link"
                  onClick={() => onOpenDiff(review)}
                >
                  Open diff
                </Button>
              ),
            ]}
          >
            <ReviewDecision compact review={review} {...reviewDecisions} />
          </DecisionCard>
        ))}
        {ruleItems.map(item => {
          const key = inboxItemKey(item);
          return (
            <DecisionCard
              key={key}
              aria-label={`Child decision: ${item.sessionTitle}`}
              data-inbox-rule={item.rule?.name}
              typeLabel={
                item.binding === 'external'
                  ? `${item.sessionTitle} · ${inboxRuleMeta(item)}`
                  : inboxRuleMeta(item)
              }
              title={
                item.binding === 'external' ? item.subject : item.sessionTitle
              }
              onOpen={() =>
                item.sessionId &&
                onOpen(entityKey({ id: item.sessionId, hostId: item.hostId }))
              }
              details={
                <InboxRuleSummary
                  item={item}
                  onOpenChanges={() => onOpenChanges(item)}
                  onOpenPullRequest={reference =>
                    onOpenPullRequest(item, reference)
                  }
                />
              }
            >
              <InboxRuleDecisions
                item={item}
                via="parent"
                enabled={enabled}
                deciding={!!rulePending[key]}
                error={ruleErrors[key]}
                onDecide={decision => onRuleDecision(item, decision)}
              />
            </DecisionCard>
          );
        })}
        {approvals.map(({ child, approval }) => {
          const key = `${entityKey(child)}/${child.runId}/${approval.id}`;
          return (
            <DecisionCard
              key={key}
              aria-label={`Child approval: ${child.title}`}
              kind="operation"
              typeLabel={approvalKindLabels[approval.kind]}
              title={child.title}
              onOpen={() => onOpen(entityKey(child))}
              summary={approval.title}
              details={
                <CodeBlock
                  code={approval.detail.slice(0, 4000)}
                  wrap
                  maxHeightClassName="max-h-32"
                />
              }
            >
              <DecisionActions inline>
                {(['accept', 'decline'] as const).map(decision => (
                  <Button
                    key={decision}
                    variant={decision === 'accept' ? 'secondary' : 'ghost'}
                    disabled={!enabled || !!approvalPending[key]}
                    onClick={() =>
                      onApproval(
                        {
                          sessionId: child.id,
                          runId: child.runId!,
                          requestId: approval.id,
                          decision,
                          ...(approval.fingerprint
                            ? { fingerprint: approval.fingerprint }
                            : {}),
                        },
                        child.hostId,
                      )
                    }
                  >
                    {decision === 'accept' ? 'Allow once' : 'Deny'}
                  </Button>
                ))}
              </DecisionActions>
            </DecisionCard>
          );
        })}
        {plans.map(child => (
          <DecisionCard
            key={`${entityKey(child)}/plan`}
            aria-label={`Child plan: ${child.title}`}
            typeLabel="Plan ready"
            title={child.title}
            onOpen={() => onOpen(entityKey(child))}
            details={<DetailText scroll>{child.plan?.text}</DetailText>}
            detailsLabel="Read plan"
          >
            <PlanDecision session={child} actions={stages} compact />
          </DecisionCard>
        ))}
        {questions.map(({ child, question }) => (
          <DecisionCard
            key={`${entityKey(child)}/${question.id}`}
            aria-label={`Child question: ${child.title}`}
            typeLabel="Question"
            title={child.title}
            onOpen={() => onOpen(entityKey(child))}
            summary={question.question.question}
          >
            <QuestionAnswer
              session={child}
              record={question}
              actions={stages}
              compact
            />
          </DecisionCard>
        ))}
      </ListGroup>
      {!enabled && (
        <StatusMessage layout="compact">
          Reconnect to decide for child sessions.
        </StatusMessage>
      )}
    </section>
  );
}
