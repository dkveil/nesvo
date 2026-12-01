import type { Review } from '@/entities/review';
import type { Session } from '@/entities/session';
import { ChildDecisions } from '@/widgets/child-decisions';
import {
  scenarioReviewDecisions,
  scenarioStageActions,
} from './decision-actions';

type ChildDecisionsHarnessProps = {
  parent: Session;
  sessions: Session[];
  reviews?: Review[];
  enabled?: boolean;
  approvalPending?: Record<string, boolean>;
};

const noop = () => undefined;

export const ChildDecisionsHarness = ({
  parent,
  sessions,
  reviews = [],
  enabled = true,
  approvalPending = {},
}: ChildDecisionsHarnessProps) => (
  <ChildDecisions
    parent={parent}
    sessions={sessions}
    items={[]}
    routeOf={() => 'parent'}
    reviews={reviews}
    reviewDecisions={scenarioReviewDecisions()}
    onOpenDiff={noop}
    onReply={async () => undefined}
    enabled={enabled}
    stages={scenarioStageActions()}
    rulePending={{}}
    ruleErrors={{}}
    onRuleDecision={noop}
    approvalPending={approvalPending}
    onApproval={noop}
    onSteeringDecision={async () => undefined}
    onOpen={noop}
    onOpenChanges={noop}
    onOpenPullRequest={noop}
  />
);
