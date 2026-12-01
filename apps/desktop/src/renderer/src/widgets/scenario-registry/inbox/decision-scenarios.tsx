import type { InboxItem } from '@nesvo/contracts';
import { entityKey } from '@/shared/lib/host-key';
import {
  automationApproval,
  automationJob,
  automationNotice,
  changeRequest,
  changeTrigger,
  writable,
} from '../automations/fixtures';
import { commandApproval, fileChangeApproval } from '../fixtures/decisions';
import {
  createSessionFactory,
  type SessionFactory,
} from '../fixtures/sessions';
import {
  byLabel,
  byText,
  focusVisible,
  openMenu,
  press,
  query,
  waitFor,
} from '../scenario-play';
import type { Scenario, ScenarioPlay } from '../scenario';
import { InboxHarness, type InboxData } from './inbox-harness';
import {
  approvalSession,
  decidedReview,
  delegationSession,
  gateFixture,
  gateProposal,
  groupedApprovals,
  inboxItem,
  parsedChanges,
  planSession,
  questionSession,
  reviewFixture,
  steeringSessions,
  turnQuestionSession,
  waitingSessions,
} from './row-fixtures';
import { configChanges } from './secondary-fixtures';

const inbox = (
  id: string,
  name: string,
  data: (factory: SessionFactory) => InboxData = () => ({}),
  play?: ScenarioPlay,
): Scenario => ({
  id: `IN-${id}`,
  name,
  play,
  width: 'wide',
  render: ({ clock }) => {
    const factory = createSessionFactory(clock, 1680);
    return <InboxHarness factory={factory} data={data(factory)} />;
  },
});

const button = (label: string, scope: ParentNode, selector = 'button') =>
  waitFor(() => byText(scope, selector, label));
const click =
  (label: string, selector?: string): ScenarioPlay =>
  async root =>
    press(await button(label, root, selector));
const view =
  (value: string): ScenarioPlay =>
  async root =>
    press(
      await waitFor(() =>
        query(root, `[aria-label="Inbox view"] [data-value="${value}"]`),
      ),
    );
const itemMenu: ScenarioPlay = async root =>
  openMenu(await waitFor(() => byLabel(root, 'Inbox item actions')));
const openAssistant: ScenarioPlay = async root =>
  press(await waitFor(() => byLabel(root, 'Open Inbox assistant')));
const rowAssistant: ScenarioPlay = async root => {
  await itemMenu(root);
  press(
    await button('Change how this reaches me', document, '[role="menuitem"]'),
  );
};
const disclosure =
  (label: string): ScenarioPlay =>
  async root =>
    press(
      await waitFor(
        () => byLabel(root, label) ?? byText(root, 'button, summary', label),
      ),
    );
const history = view('history');

const mix = (factory: SessionFactory): InboxData => ({
  sessions: [
    approvalSession(factory),
    planSession(factory),
    delegationSession(factory),
    turnQuestionSession(factory, ['Standard', 'Express']),
  ],
  reviews: [reviewFixture(factory), decidedReview(factory)],
  automations: [
    automationJob(factory, {
      changeTrigger,
      pendingStart: changeRequest(factory),
    }),
  ],
  ruleItems: [inboxItem(factory, { binding: 'external' })],
});

const approval =
  (options?: Parameters<typeof approvalSession>[1]) =>
  (factory: SessionFactory) => ({
    sessions: [approvalSession(factory, options)],
  });
const group = (factory: SessionFactory) => ({
  sessions: [groupedApprovals(factory)],
});
const externalGroup = (factory: SessionFactory) =>
  ['Linux smoke checks', 'Windows smoke checks', 'macOS smoke checks'].map(
    subject =>
      inboxItem(factory, {
        binding: 'external',
        subject,
        presentation: { text: `${subject} need sign-off before the release.` },
      }),
  );
const launchGroup = (factory: SessionFactory) => {
  const sessionId = factory.id();
  return ['Audit checkout', 'Verify postal codes'].map(title =>
    inboxItem(factory, {
      binding: 'workflow-launch',
      sessionId,
      subject: `Start workflow checkout-health: ${title}`,
    }),
  );
};

const gate =
  (
    brief = 'Check the checkout results.\nVerify both desktop and mobile before continuing.',
    recommendation?: 'would-approve' | 'needs-approval',
  ) =>
  (factory: SessionFactory) => {
    const session = factory.session({ title: 'Validate checkout changes' });
    return {
      sessions: [session],
      ...gateFixture(factory, session.id, brief, recommendation),
    };
  };

const proposal =
  (overrides?: Parameters<typeof gateProposal>[1]) =>
  (factory: SessionFactory) => ({
    gateProposals: [gateProposal(factory, overrides)],
  });

const triggerValues = [
  'command',
  'pull-request',
  'mcp-tool',
  'plan-ready',
  'stage-report',
  'stage-question',
  'workflow-step',
  'session-finished',
  'ci-checks',
  'files-changed',
  'run-cost',
  'external',
  'decision-needed',
  'question-for-you',
  'result-to-review',
] as const satisfies readonly InboxItem['trigger'][];

const groupStatuses = [
  'approved',
  'declined',
  'answered',
  'dismissed',
  'interrupted',
] as const;
const suffix = (index: number) => String.fromCharCode(97 + index);

export const decisionScenarios: Scenario[] = [
  inbox('01', 'Pending Inbox with mixed requests', mix),
  ...(['pending', 'history', 'all'] as const).map((filter, index) =>
    inbox(`02${suffix(index)}`, `Header count: ${filter}`, mix, view(filter)),
  ),
  inbox('03', 'Pending, History and All view switch', mix),
  inbox('04', 'You are all caught up'),
  inbox('05', 'No past decisions', undefined, history),
  inbox('06', 'Loading results', () => ({ loading: true })),
  inbox('07', 'Result load error', () => ({
    error: 'Could not load saved results from Studio Mac.',
  })),
  inbox('08', 'Several Inbox list errors', () => ({
    error: 'Could not load saved results from Studio Mac.',
    gateErrors: [
      'Studio Mac: Could not read gate rule proposals.',
      'build-vps: The gate rule list is unavailable.',
    ],
  })),
  inbox('09', 'Reconnect to respond to pending requests', factory => ({
    ...approval()(factory),
    offline: true,
  })),
  inbox('10', 'Review is blocked', factory => ({
    reviews: [reviewFixture(factory)],
    blockedReason: 'Reconnect to the computer that saved this result.',
  })),
  inbox('11', 'Notice for hidden experimental row features', factory => ({
    ...mix(factory),
    ...gate()(factory),
    hiddenFeatures: true,
    sessions: [delegationSession(factory)],
    gateProposals: [gateProposal(factory)],
  })),
  inbox('12a', 'Inbox assistant launcher'),
  inbox('12b', 'Inbox assistant open', undefined, openAssistant),
  inbox(
    '13a',
    'Inbox assistant awaiting provider models',
    () => ({ assistant: 'pending' }),
    async root => {
      await openAssistant(root);
      press(await waitFor(() => byLabel(root, 'Choose model')));
    },
  ),
  inbox(
    '13b',
    'Assistant explains parent conversation delivery',
    factory => ({ ...approval()(factory), assistant: 'parent' }),
    rowAssistant,
  ),
  inbox(
    '13c',
    'Assistant explains Inbox and parent delivery',
    factory => ({ ...approval()(factory), assistant: 'both' }),
    rowAssistant,
  ),
  inbox('14a', 'Operation approval for a command', approval()),
  inbox(
    '14b',
    'File approval with Write, Edit and Move preview',
    approval([parsedChanges()]),
  ),
  inbox(
    '14c',
    'File approval with fallback patch preview',
    approval([fileChangeApproval({ allowPattern: undefined })]),
  ),
  inbox(
    '15',
    'Approval with full working directory',
    approval(),
    disclosure('Details'),
  ),
  inbox('16', 'Automation operation outside its rules', factory => {
    const job = automationJob(factory);
    return approval([
      commandApproval({
        title: 'Run checkout smoke tests',
        automation: {
          scheduledJobId: job.id,
          allowedBy: 'The automation only allows read-only Git commands.',
          settings: [],
        },
      }),
    ])(factory);
  }),
  inbox(
    '17',
    'Approval with suggested allow rule',
    approval([fileChangeApproval()]),
    async root => {
      openMenu(await button('Always allow', root));
      press(
        await button(
          'Save a rule for this session',
          document,
          '[role="menuitem"]',
        ),
      );
    },
  ),
  inbox(
    '18',
    'Operation approvals nested under their group',
    group,
    disclosure('Show all 3'),
  ),
  inbox('19', 'Grouped approvals with bulk actions', group),
  inbox(
    '20',
    'Sending grouped approvals',
    factory => ({ ...group(factory), groupResponse: 'pending' }),
    click('Allow all once'),
  ),
  inbox(
    '21',
    'One item in a group could not be sent',
    factory => ({
      ruleItems: externalGroup(factory),
      groupResponse: 'partial',
    }),
    click('Approve all'),
  ),
  inbox('22a', 'Sending one operation decision', factory => {
    const session = approvalSession(factory);
    return {
      sessions: [session],
      approvalPending: {
        [`${entityKey(session)}/${session.runId}/approval-command-1`]: true,
      },
    };
  }),
  inbox('22b', 'Operation decision failed', factory => {
    const session = approvalSession(factory);
    return {
      sessions: [session],
      operationErrors: {
        [entityKey(session)]: 'The provider could not receive the decision.',
      },
    };
  }),
  inbox('23', 'Worker delegation approval', factory => ({
    sessions: [delegationSession(factory)],
  })),
  inbox('24', 'First plan approval', factory => ({
    sessions: [planSession(factory)],
  })),
  inbox('25', 'Revised plan approval', factory => ({
    sessions: [planSession(factory, 1)],
  })),
  inbox('26', 'Empty plan', factory => ({
    sessions: [planSession(factory, 0, null)],
  })),
  inbox(
    '27a',
    'Product question with recommendation',
    factory => ({ sessions: [questionSession(factory, 'product')] }),
    disclosure('Recommendation'),
  ),
  inbox(
    '27b',
    'Technical question with recommendation',
    factory => ({ sessions: [questionSession(factory, 'technical')] }),
    disclosure('Recommendation'),
  ),
  inbox('28a', 'Turn question with choices', factory => ({
    sessions: [turnQuestionSession(factory, ['Standard', 'Express'])],
  })),
  inbox('28b', 'Turn question with free reply', factory => ({
    sessions: [turnQuestionSession(factory, [])],
  })),
  inbox('29', 'Join a coordinator', factory => {
    const parent = factory.session({
      title: 'Coordinate checkout improvements',
      role: 'orchestrator',
    });
    return {
      sessions: [
        parent,
        factory.session({
          title: 'Update the postal code field',
          parentRequest: {
            id: factory.id(),
            parentId: parent.id,
            parentTitle: parent.title,
            requestedAt: factory.clock.minutesAgo(2),
          },
        }),
      ],
    };
  }),
  inbox(
    '30',
    'Steering request excluded from the Inbox assistant',
    factory => ({ sessions: steeringSessions(factory) }),
  ),
  inbox(
    '31',
    'Approve feedback for a worker',
    factory => ({ sessions: steeringSessions(factory) }),
    disclosure('Full text'),
  ),
  inbox('32', 'Saved result awaiting a decision', factory => ({
    reviews: [reviewFixture(factory)],
  })),
  inbox('33', 'Versioned saved result from an automation', factory => ({
    reviews: [reviewFixture(factory, { version: 3 })],
    originLabel: () => 'Automation · Checkout health report',
  })),
  inbox('34', 'Saved result diff unavailable', factory => ({
    reviews: [
      reviewFixture(factory, {
        diff: {
          status: 'unavailable',
          files: [],
          patch: '',
          fingerprint: null,
          detail: 'The checkout snapshot is unavailable.',
        },
      }),
    ],
  })),
  inbox('35', 'Result waits for the workflow gate', factory => {
    const review = reviewFixture(factory);
    return {
      reviews: [review],
      ...gateFixture(
        factory,
        review.sessionId,
        'Review the checkout smoke test.',
      ),
    };
  }),
  inbox(
    '36',
    'Decided result with correction feedback',
    factory => ({ reviews: [decidedReview(factory)] }),
    async root => {
      await history(root);
      await disclosure('Feedback')(root);
    },
  ),
  inbox('37', 'Saved result decision error', factory => {
    const review = reviewFixture(factory);
    return {
      reviews: [review],
      decisionErrors: {
        [entityKey(review)]:
          'This version changed before the decision was saved.',
      },
    };
  }),
  inbox(
    '38',
    'Workflow gate brief and linked session',
    gate(),
    disclosure('Full step'),
  ),
  inbox(
    '39a',
    'Workflow gate recommends approval',
    gate(undefined, 'would-approve'),
    disclosure('Preparation'),
  ),
  inbox(
    '39b',
    'Workflow gate recommends review',
    gate(undefined, 'needs-approval'),
  ),
  inbox('40', 'Workflow gate default brief', gate('')),
  inbox('41', 'Automation approval required', factory => ({
    automations: [
      automationJob(factory, {
        ...writable,
        approval: automationApproval(factory, 'owner', false),
      }),
    ],
  })),
  inbox('42', 'Automation notice in the Inbox', factory => ({
    automations: [
      automationJob(factory, { notice: automationNotice(factory) }),
    ],
  })),
  inbox('43', 'Automation pending start request', factory => ({
    automations: [
      automationJob(factory, {
        changeTrigger,
        pendingStart: changeRequest(factory),
      }),
    ],
  })),
  inbox('44a', 'Gate rule proposal decisions', proposal()),
  inbox('44b', 'Editing a gate rule proposal', proposal(), click('Edit')),
  ...([undefined, 'precedent', 'mapping', 'route'] as const).map(
    (origin, index) =>
      inbox(
        `45${suffix(index)}`,
        [
          'Gate rule proposal',
          'Decision precedent',
          'Project command mapping and recorded evidence',
          'Workflow route proposal',
        ][index]!,
        proposal({ origin }),
      ),
  ),
  inbox('46a', 'Instruction proposal', proposal()),
  inbox('46b', 'Check suggestion', factory => {
    const item = gateProposal(factory);
    return {
      gateProposals: [
        { ...item, proposal: { ...item.proposal, kind: 'check' } },
      ],
    };
  }),
  inbox('47a', 'Gate rule saved with Undo', proposal(), click('Accept')),
  inbox('47b', 'Gate rule dismissed', proposal(), click('Dismiss')),
  inbox('47c', 'Gate rule change undone', proposal(), async root => {
    await click('Accept')(root);
    await click('Undo')(root);
  }),
  inbox(
    '48',
    'Stale proposal after another decision',
    proposal({
      status: 'stale',
      error: 'The rule changed after this proposal was prepared.',
    }),
  ),
  inbox('49', 'Inbox rule notice with its name', factory => ({
    ruleItems: [inboxItem(factory, { action: 'notify' })],
  })),
  inbox('50', 'External request in the Inbox', factory => ({
    ruleItems: [inboxItem(factory, { binding: 'external' })],
  })),
  inbox('51', 'Workflow launch request', factory => ({
    ruleItems: [inboxItem(factory, { binding: 'workflow-launch' })],
  })),
  inbox('52', 'Workflow step hold', factory => ({
    ruleItems: [
      inboxItem(factory, {
        binding: 'workflow-step',
        trigger: 'workflow-step',
      }),
    ],
  })),
  inbox('53', 'Operation held by a rule', factory => ({
    ruleItems: [inboxItem(factory, { binding: 'provider' })],
  })),
  ...triggerValues.map((trigger, index) =>
    inbox(
      `54${suffix(index)}`,
      `Inbox item trigger: ${trigger}`,
      factory => ({
        ruleItems: [
          inboxItem(factory, {
            trigger,
            status: 'answered',
            binding: trigger === 'external' ? 'external' : 'session',
          }),
        ],
      }),
      history,
    ),
  ),
  inbox('55a', 'Inbox item waiting for you', factory => ({
    ruleItems: [inboxItem(factory)],
  })),
  ...groupStatuses.map((status, index) =>
    inbox(
      `55${suffix(index + 1)}`,
      `Inbox item status: ${status}`,
      factory => ({
        ruleItems: [inboxItem(factory, { status })],
      }),
      history,
    ),
  ),
  inbox(
    '55g',
    'Withdrawn external request',
    factory => ({
      ruleItems: [
        inboxItem(factory, { binding: 'external', status: 'cancelled' }),
      ],
    }),
    history,
  ),
  inbox(
    '56',
    'Reading the diff for a held item',
    factory => ({
      ruleItems: [
        inboxItem(factory, { presentation: { show: ['diff'], diff: null } }),
      ],
    }),
    disclosure('Details'),
  ),
  inbox(
    '57',
    'Workflow launch prompt expanded',
    factory => ({
      ruleItems: [inboxItem(factory, { binding: 'workflow-launch' })],
    }),
    disclosure('Details'),
  ),
  inbox('58a', 'Grouped workflow launch requests', factory => ({
    ruleItems: launchGroup(factory),
  })),
  inbox('58b', 'Grouped external requests', factory => ({
    ruleItems: externalGroup(factory),
  })),
  inbox(
    '59',
    'Coordinator waiting for a worker',
    factory => ({ sessions: waitingSessions(factory) }),
    async root => focusVisible(await button('Continue coordinator', root)),
  ),
  inbox(
    '60a',
    'Pending and conflicted configuration changes in the Inbox',
    factory => ({ configurationChanges: configChanges(factory) }),
    async root => {
      await disclosure('Review diff for Send review requests to the parent')(
        root,
      );
      await disclosure('Review diff for Enable desktop notifications')(root);
    },
  ),
  inbox(
    '60b',
    'Configuration changes in Inbox history and pending',
    factory => ({ configurationChanges: configChanges(factory) }),
    view('all'),
  ),
  inbox('61', 'Automatic decisions summary', factory => ({
    automatic: true,
    sessions: [factory.session()],
  })),
  inbox(
    '62',
    'Automatic decisions, undo hint and undelivered decision',
    factory => ({ automatic: true, sessions: [factory.session()] }),
    async root => {
      await history(root);
      for (const label of [
        'Fix login form validation',
        'This computer',
        'Removed session',
        'Allowed checkout smoke tests',
      ])
        await click(label)(root);
    },
  ),
  inbox('63', 'Proposed lesson and lesson due for review', factory => ({
    lessons: 'ready',
    sessions: [factory.session()],
  })),
  inbox('64', 'Lesson inbox load error', () => ({ lessons: 'error' })),
  inbox(
    '65',
    'Only decided results and requests in History',
    factory => ({
      ...mix(factory),
      ruleItems: [
        inboxItem(factory, { binding: 'external', status: 'answered' }),
        inboxItem(factory, { status: 'declined' }),
      ],
    }),
    history,
  ),
  inbox(
    '66',
    'Inbox item actions menu',
    approval([fileChangeApproval()]),
    itemMenu,
  ),
];
