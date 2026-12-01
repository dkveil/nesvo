import {
  gateRuleProposalSchema,
  inboxItemSchema,
  type GateRuleProposal,
  type InboxItem,
} from '@nesvo/contracts';
import type { HostedInboxItem } from '@/features/inbox-rules';
import type { Session } from '@/entities/session';
import {
  commandApproval,
  fileChangeApproval,
  stageQuestion,
  workerDelegation,
} from '../fixtures/decisions';
import { buildReview } from '../fixtures/reviews';
import { PROJECT_DIRECTORY, type SessionFactory } from '../fixtures/sessions';
import { buildStepRecord, buildWorkflowRun } from '../fixtures/workflow-runs';

export const approvalSession = (
  factory: SessionFactory,
  approvals = [commandApproval()],
  overrides: Partial<Session> = {},
) =>
  factory.session({
    title: 'Validate checkout changes',
    status: 'running',
    mode: 'supervised',
    runId: factory.runId(),
    pendingApprovals: approvals,
    ...overrides,
  });

export const groupedApprovals = (factory: SessionFactory) =>
  approvalSession(factory, [
    commandApproval(),
    commandApproval({
      id: 'approval-types',
      title: 'Check types',
      detail: 'bun run typecheck',
    }),
    commandApproval({
      id: 'approval-format',
      title: 'Check formatting',
      detail: 'bun run format:check',
    }),
  ]);

export const parsedChanges = () =>
  fileChangeApproval({
    allowPattern: undefined,
    detail: [
      '{"type":"add"} src/checkout.test.ts',
      '{"type":"update"} src/checkout.ts',
      '{"type":"update","move_path":"src/validation.ts"} src/validate.ts',
    ].join('\n'),
  });

export const delegationSession = (factory: SessionFactory) => {
  const runId = factory.runId();
  return approvalSession(factory, [], {
    runId,
    delegations: [workerDelegation(factory, runId)],
  });
};

export const planSession = (
  factory: SessionFactory,
  round = 0,
  text:
    | string
    | null = 'Validate the postal code before sending the checkout request.',
) => {
  const runId = factory.runId();
  const id = factory.id();
  return factory.session({
    title: 'Plan checkout validation',
    runId,
    plan: {
      id,
      round,
      text,
      runId,
      status: 'plan-ready',
      targetMode: 'supervised',
      readyAt: factory.clock.minutesAgo(2),
    },
    stageRecords: text
      ? [
          {
            id: factory.id(),
            kind: 'plan',
            at: factory.clock.minutesAgo(2),
            planId: id,
            runId,
            round,
            text,
          },
        ]
      : [],
  });
};

export const questionSession = (
  factory: SessionFactory,
  kind: 'product' | 'technical',
) => {
  const runId = factory.runId();
  return factory.session({
    title:
      kind === 'product'
        ? 'Confirm checkout behavior'
        : 'Confirm the validation boundary',
    runId,
    stageRecords: [stageQuestion(factory, runId, 'pending', kind)],
  });
};

export const turnQuestionSession = (
  factory: SessionFactory,
  options: string[],
) =>
  factory.session({
    title: options.length
      ? 'Choose the default delivery option'
      : 'Provide checkout copy',
    messages: [
      factory.agent('I need your input before continuing.', {
        outcome: {
          kind: 'question-for-you',
          route: 'inbox',
          questions: [
            {
              text: options.length
                ? 'Which delivery option should be preselected?'
                : 'What should the message say when a postal code is invalid?',
              options,
            },
          ],
        },
      }),
    ],
  });

export const steeringSessions = (factory: SessionFactory) => {
  const coordinator = factory.session({
    title: 'Coordinate checkout improvements',
    role: 'orchestrator',
  });
  const runId = factory.runId();
  const worker = factory.session({
    runId,
    title: 'Check address validation',
    parentId: coordinator.id,
    role: 'worker',
    status: 'running',
    steeringRequests: [
      {
        id: factory.id(),
        runId,
        coordinatorId: coordinator.id,
        route: 'inbox',
        text: 'Check the address form in Safari before sending the report.\nUse the saved sandbox checkout.',
        createdAt: factory.clock.minutesAgo(1),
      },
    ],
  });
  return [coordinator, worker];
};

export const waitingSessions = (factory: SessionFactory) => {
  const runId = factory.runId();
  const coordinator = factory.session({
    title: 'Coordinate the checkout audit',
    role: 'orchestrator',
    runId,
  });
  const child = factory.session({
    title: 'Audit address fields',
    role: 'worker',
    parentId: coordinator.id,
    parentRunId: runId,
    status: 'running',
    runId: factory.runId(),
  });
  return [
    {
      ...coordinator,
      coordinatorWait: {
        runId,
        cursor: 0,
        away: true,
        startedAt: factory.clock.minutesAgo(12),
        workers: [{ sessionId: child.id, runId: child.runId }],
      },
    },
    child,
  ];
};

export const reviewFixture = (
  factory: SessionFactory,
  overrides: Parameters<typeof buildReview>[2] = {},
) =>
  buildReview(
    factory,
    factory.session({ title: 'Validate checkout form' }),
    overrides,
  );

export const decidedReview = (factory: SessionFactory) =>
  reviewFixture(factory, {
    version: 2,
    status: 'changes-requested',
    decision: {
      id: factory.id(),
      decision: 'request-changes',
      feedback: 'Keep the typed address after a validation error.',
      at: factory.clock.minutesAgo(2),
    },
  });

export const gateFixture = (
  factory: SessionFactory,
  sessionId: string,
  brief: string,
  recommendation?: 'would-approve' | 'needs-approval',
) => {
  const base = buildWorkflowRun({
    clock: factory.clock,
    id: factory.id(),
    sessionId,
    status: 'awaiting-human',
  });
  const built = buildStepRecord({
    clock: factory.clock,
    id: factory.id(),
    run: base,
    state: 'awaiting-human',
  });
  return {
    workflowRuns: [
      {
        ...base,
        workflow: {
          ...base.workflow,
          steps: brief
            ? [
                {
                  ...base.workflow.steps[0]!,
                  type: 'human' as const,
                  name: built.name,
                  body: brief,
                  required: true,
                },
              ]
            : base.workflow.steps,
        },
      },
    ],
    workflowSteps: [
      {
        ...built,
        recommendation: recommendation && {
          outcome: recommendation,
          reason:
            recommendation === 'would-approve'
              ? 'All required checkout checks passed.'
              : 'The mobile check did not run.',
          report: {
            recommendation:
              recommendation === 'would-approve'
                ? ('approve' as const)
                : ('escalate' as const),
            reason: 'Saved check results',
            summary:
              'The preparation session reviewed the saved diff and check results.',
            evidence: 'Desktop checkout smoke test passed.',
            references: ['checkout-smoke'],
          },
        },
      },
    ],
  };
};

export const gateProposal = (
  factory: SessionFactory,
  overrides: Partial<GateRuleProposal> = {},
) =>
  gateRuleProposalSchema.parse({
    id: factory.id(),
    runId: factory.runId(),
    sessionId: factory.id(),
    taskSessionId: null,
    workflow: 'checkout-health',
    revision: 1,
    createdAt: factory.clock.minutesAgo(4),
    status: 'pending',
    proposal: {
      description: 'Applies when checkout validation changes',
      kind: 'instruction',
      steps: ['owner-approval'],
      body: {
        rule: 'Confirm address validation in the saved result.',
        why: 'Incorrect addresses cause delivery returns.',
        check: 'Read the checkout smoke test report.',
      },
      update: null,
      quote: 'Check address validation before approval.',
      justification: 'The operator requested verification after the last run.',
    },
    scope: 'project',
    decisionKind: 'fix',
    current: null,
    changeId: null,
    ruleId: null,
    error: null,
    ...overrides,
  });

type ItemOptions = {
  status?: HostedInboxItem['status'];
  binding?: InboxItem['binding'];
  trigger?: InboxItem['trigger'];
  action?: InboxItem['action'];
  sessionId?: string;
  subject?: string;
  source?: string;
  presentation?: Partial<InboxItem['presentation']>;
};

export const inboxItem = (
  factory: SessionFactory,
  options: ItemOptions = {},
): HostedInboxItem => {
  const binding = options.binding ?? 'session';
  const status = options.status ?? 'pending';
  const external = binding === 'external';
  const launch = binding === 'workflow-launch';
  const subject =
    options.subject ??
    (launch
      ? 'Start workflow checkout-health: Run checkout checks'
      : 'Verify checkout regression');
  const rule = {
    name: 'checkout-review',
    scope: 'project',
    description: 'Keep checkout decisions available for the owner.',
  };
  return {
    ...inboxItemSchema.parse({
      id: factory.id(),
      binding,
      action: external ? 'ask' : (options.action ?? 'hold'),
      trigger: external
        ? 'external'
        : (options.trigger ?? (launch ? 'decision-needed' : 'command')),
      subject,
      sessionId: options.sessionId ?? (external ? null : factory.id()),
      sessionTitle: external ? '' : 'Validate checkout changes',
      parentId: null,
      route: 'inbox',
      status,
      options: external ? ['Approve', 'Decline', 'Needs clarification'] : [],
      presentation: {
        text: launch
          ? `Codex · GPT-5.5 · read-only · Git worktree\nFolder · ${PROJECT_DIRECTORY}\nRun the checkout smoke checks and summarize failures.`
          : 'Review the checkout smoke results before release.',
        show: [],
        command: external || launch ? null : 'bun test checkout',
        diff: null,
        pullRequest: null,
        plan: null,
        report: null,
        ...options.presentation,
      },
      note: null,
      answer: status === 'answered' ? 'Approve' : null,
      outcome: null,
      decidedVia: status === 'pending' ? null : 'desktop',
      createdAt: factory.clock.minutesAgo(6),
      decidedAt: status === 'pending' ? null : factory.clock.minutesAgo(3),
      rule: external ? null : rule,
      ...(external
        ? { source: options.source ?? 'Release CI', deviceName: 'CI runner' }
        : {}),
    }),
    hostId: 'local',
  };
};
