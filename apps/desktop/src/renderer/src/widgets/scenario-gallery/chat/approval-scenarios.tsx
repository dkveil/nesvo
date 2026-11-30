import type { Session } from '@/entities/session';
import type { Scenario } from '../scenario';
import {
  APPROVAL_FINGERPRINT,
  commandApproval,
  fileChangeApproval,
  ownerActor,
  planRecord,
  stageQuestion,
  toolApproval,
} from '../fixtures/decisions';
import { buildReview } from '../fixtures/reviews';
import type { SessionFactory } from '../fixtures/sessions';
import { press, queryAll, settle, waitFor } from '../scenario-play';
import { ChildDecisionsHarness } from './child-decisions-harness';
import {
  completedConversation,
  LOGIN_PROMPT,
  runningConversation,
} from './chat-sessions';
import { conversationScenario } from './conversation-scenario';
import { ReviewsHarness } from './reviews-harness';

const clickButton = (label: string) => async (root: HTMLElement) => {
  const button = await waitFor(() =>
    queryAll(root, 'button').find(item => item.textContent?.trim() === label),
  );
  press(button ?? null);
  await settle();
};

const openAlways = async (root: HTMLElement) => {
  const trigger = await waitFor(() =>
    queryAll(root, 'button').find(item =>
      item.textContent?.trim().startsWith('Always allow'),
    ),
  );
  trigger?.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
  );
};

const approvalSession = (
  factory: SessionFactory,
  approvals: Session['pendingApprovals'],
  overrides: Partial<Session> = {},
) =>
  runningConversation(factory, { pendingApprovals: approvals, ...overrides });

const planSession = (
  factory: SessionFactory,
  round: number,
  overrides: Partial<Session> = {},
) => {
  const runId = factory.runId();
  const planId = factory.id();
  return completedConversation(
    factory,
    {
      runId,
      plan: {
        id: planId,
        status: 'plan-ready',
        round,
        targetMode: 'supervised',
        text: 'Show the error on blur.',
        runId,
        readyAt: factory.clock.minutesAgo(2),
      },
      stageRecords: Array.from({ length: round + 1 }, (_, index) =>
        planRecord(factory, planId, runId, index),
      ),
      ...overrides,
    },
    [
      factory.operator(LOGIN_PROMPT, { runId }),
      factory.agent('Here is my plan.', { runId }),
    ],
  );
};

const childFamily = (
  factory: SessionFactory,
  child: (parent: Session) => Session,
) => {
  const parent = completedConversation(factory, {
    role: 'orchestrator',
    title: 'Coordinate login fixes',
  });
  return { parent, child: child(parent) };
};

export const approvalScenarios: Scenario[] = [
  conversationScenario(
    'P01',
    'Command approval with details',
    601,
    factory => ({ session: approvalSession(factory, [commandApproval()]) }),
  ),
  conversationScenario(
    'P02',
    'File change approval with allow pattern',
    602,
    factory => ({
      session: approvalSession(factory, [fileChangeApproval()], {
        provider: 'Claude Code',
        model: 'sonnet',
        mode: 'accept-edits',
      }),
    }),
  ),
  conversationScenario('P03', 'Tool and MCP approval', 603, factory => ({
    session: approvalSession(factory, [toolApproval()], {
      provider: 'Claude Code',
      model: 'sonnet',
      mode: 'accept-edits',
    }),
  })),
  conversationScenario(
    'P04',
    'Always allow menu: session or project rule',
    604,
    factory => ({
      session: approvalSession(factory, [fileChangeApproval()], {
        provider: 'Claude Code',
        model: 'sonnet',
        mode: 'accept-edits',
      }),
    }),
    { play: openAlways },
  ),
  conversationScenario(
    'P05',
    'Deny with a message',
    605,
    factory => ({ session: approvalSession(factory, [commandApproval()]) }),
    { play: clickButton('Deny') },
  ),
  conversationScenario(
    'P06',
    'Automation approval with refusal text',
    606,
    factory => ({
      session: approvalSession(
        factory,
        [
          commandApproval({
            title: 'Run git push origin HEAD',
            fingerprint: APPROVAL_FINGERPRINT,
            detail: 'git push origin HEAD',
            automation: {
              scheduledJobId: factory.id(),
              allowedBy: 'Nightly triage',
              settings: ['pushBranches'],
              rule: { tool: 'Bash', pattern: 'git push:*' },
            },
          }),
        ],
        { scheduledJobId: factory.id() },
      ),
    }),
  ),
  conversationScenario('P07a', 'Sending the decision', 607, factory => ({
    session: approvalSession(factory, [commandApproval()]),
    approvalPending: { 'approval-command-1': true },
  })),
  conversationScenario(
    'P07b',
    'Approval inactive while disconnected',
    608,
    factory => ({
      session: approvalSession(factory, [commandApproval()]),
      approvalsEnabled: false,
    }),
  ),
  conversationScenario(
    'P08',
    'Child approval shown in the parent',
    609,
    factory => {
      const { parent, child } = childFamily(factory, root =>
        runningConversation(factory, {
          title: 'Audit form accessibility',
          role: 'worker',
          parentId: root.id,
          pendingApprovals: [commandApproval()],
        }),
      );
      return {
        session: parent,
        workers: [child],
        preparation: (
          <ChildDecisionsHarness parent={parent} sessions={[parent, child]} />
        ),
      };
    },
  ),
  conversationScenario(
    'P09',
    'Question for you from a child turn',
    610,
    factory => {
      const { parent, child } = childFamily(factory, root => {
        const runId = factory.runId();
        return completedConversation(
          factory,
          {
            title: 'Audit form accessibility',
            role: 'worker',
            parentId: root.id,
            runId,
          },
          [
            factory.operator('Audit the form.', { runId }),
            factory.agent('Which browsers should I check?', {
              runId,
              outcome: {
                kind: 'question-for-you',
                route: 'parent',
                questions: [
                  {
                    text: 'Which browsers should I check?',
                    options: ['Chrome only', 'Chrome and Safari'],
                  },
                ],
              },
            }),
          ],
        );
      });
      return {
        session: parent,
        workers: [child],
        preparation: (
          <ChildDecisionsHarness parent={parent} sessions={[parent, child]} />
        ),
      };
    },
  ),
  conversationScenario(
    'P10a',
    'Stage question waiting for an answer',
    611,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(
          factory,
          { runId, stageRecords: [stageQuestion(factory, runId)] },
          [
            factory.operator(LOGIN_PROMPT, { runId }),
            factory.agent('I need one decision first.', { runId }),
          ],
        ),
      };
    },
  ),
  conversationScenario(
    'P10b',
    'Stage question answered, technical',
    612,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(
          factory,
          {
            runId,
            stageRecords: [
              stageQuestion(factory, runId, 'answered', 'technical'),
            ],
          },
          [
            factory.operator(LOGIN_PROMPT, { runId }),
            factory.agent('Implemented on blur.', { runId }),
          ],
        ),
      };
    },
  ),
  conversationScenario(
    'P11',
    'Question left unanswered after Stop',
    613,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(
          factory,
          {
            status: 'stopped',
            runId,
            stageRecords: [stageQuestion(factory, runId)],
          },
          [factory.operator(LOGIN_PROMPT, { runId, state: 'stopped' })],
        ),
      };
    },
  ),
  conversationScenario(
    'P12',
    'Plan with Approve, Correct and Reject',
    614,
    factory => ({ session: planSession(factory, 0) }),
  ),
  conversationScenario(
    'P13',
    'Revised plan at the correction limit',
    615,
    factory => ({ session: planSession(factory, 5) }),
    { height: 760 },
  ),
  conversationScenario(
    'P14',
    'Plan decision dividers',
    616,
    factory => {
      const runId = factory.runId();
      const planId = factory.id();
      return {
        session: completedConversation(
          factory,
          {
            runId,
            stageRecords: [
              planRecord(factory, planId, runId, 0),
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(5),
                kind: 'plan-decision',
                planId,
                decision: 'correct',
                by: ownerActor,
                mode: null,
                text: 'Also keep the typed password.',
                messageId: null,
              },
              planRecord(factory, planId, runId, 1),
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(3),
                kind: 'plan-decision',
                planId,
                decision: 'accept',
                by: { kind: 'coordinator', via: 'parent', sessionId: null },
                mode: 'supervised',
                text: null,
                messageId: null,
              },
            ],
          },
          [
            factory.operator(LOGIN_PROMPT, { runId }),
            factory.agent('Implemented the accepted plan.', { runId }),
          ],
        ),
      };
    },
    { height: 760 },
  ),
  conversationScenario(
    'P15',
    'Report cards: OK and Failed with notes',
    617,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(
          factory,
          {
            runId,
            stageRecords: [
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(3),
                kind: 'report',
                runId,
                source: 'tool',
                report: {
                  status: 'ok',
                  summary: 'The email error now appears after blur.',
                  links: [
                    {
                      url: 'https://github.com/atlas/atlas-web/pull/482',
                      title: 'Pull request #482',
                    },
                  ],
                  notes: {
                    deadEnds: ['Tried CSS :invalid, but it fires too early.'],
                    assumptions: ['Signup keeps its own validation.'],
                    later: ['Share the Field component with signup.'],
                    systemRemarks: [],
                  },
                },
              },
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(2),
                kind: 'report',
                runId,
                source: 'answer',
                report: {
                  status: 'fail',
                  summary: 'The Safari test still fails.',
                  links: [],
                  notes: {
                    deadEnds: [],
                    assumptions: [],
                    later: [],
                    systemRemarks: ['Playwright WebKit is not installed.'],
                  },
                },
              },
            ],
          },
          [
            factory.operator(LOGIN_PROMPT, { runId }),
            factory.agent('Report attached.', { runId }),
          ],
        ),
      };
    },
    { height: 760 },
  ),
  conversationScenario(
    'P16',
    'Invalid report and progress line',
    618,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(
          factory,
          {
            runId,
            stageRecords: [
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(4),
                kind: 'progress',
                runId,
                text: 'Tests written, running them now.',
              },
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(2),
                kind: 'report-invalid',
                runId,
                source: 'answer',
                error: 'notes.later: Expected array, received string',
              },
            ],
          },
          [
            factory.operator(LOGIN_PROMPT, { runId }),
            factory.agent('Report attached.', { runId }),
          ],
        ),
      };
    },
  ),
  conversationScenario(
    'P17',
    'Decision needed and decided dividers',
    619,
    factory => {
      const runId = factory.runId();
      const childId = factory.id();
      return {
        session: completedConversation(
          factory,
          {
            role: 'orchestrator',
            runId,
            stageRecords: [
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(5),
                kind: 'decision',
                subject: 'rule',
                itemId: 'rule-review-before-push',
                childId,
                childTitle: 'Audit form accessibility',
                title: 'Review before push',
                route: 'parent',
                status: 'needed',
                outcome: null,
                by: null,
              },
              {
                id: factory.id(),
                at: factory.clock.minutesAgo(3),
                kind: 'decision',
                subject: 'approval',
                itemId: 'approval-command-1',
                childId,
                childTitle: 'Audit form accessibility',
                title: 'Run bun test',
                route: 'both',
                status: 'decided',
                outcome: 'Allowed once',
                by: ownerActor,
              },
            ],
          },
          [
            factory.operator('Coordinate the audit.', { runId }),
            factory.agent('Both decisions are recorded.', { runId }),
          ],
        ),
      };
    },
  ),
  conversationScenario(
    'P18',
    'Steering approval from a child',
    620,
    factory => {
      const { parent, child } = childFamily(factory, root => {
        const session = runningConversation(factory, {
          title: 'Audit form accessibility',
          role: 'worker',
          parentId: root.id,
        });
        return {
          ...session,
          steeringRequests: [
            {
              id: factory.id(),
              runId: session.runId ?? '',
              coordinatorId: root.id,
              text: 'Check Safari too before you report.',
              createdAt: factory.clock.minutesAgo(1),
              route: 'parent',
            },
          ],
        };
      });
      return {
        session: parent,
        workers: [child],
        preparation: (
          <ChildDecisionsHarness parent={parent} sessions={[parent, child]} />
        ),
      };
    },
  ),
  {
    id: 'P19',
    name: 'Accept or request changes for a saved result',
    frame: 'chat',
    height: 760,
    render: context => <ReviewsHarness context={context} variant="pending" />,
  },
  conversationScenario(
    'W11',
    'Child decisions: plan, question, result, approval',
    621,
    factory => {
      const parent = completedConversation(factory, {
        role: 'orchestrator',
        title: 'Coordinate login fixes',
      });
      const planChild = planSession(factory, 1, {
        title: 'Plan the signup change',
        role: 'worker',
        parentId: parent.id,
      });
      const questionRun = factory.runId();
      const questionChild = completedConversation(factory, {
        title: 'Pick the validation timing',
        role: 'worker',
        parentId: parent.id,
        runId: questionRun,
        stageRecords: [stageQuestion(factory, questionRun)],
      });
      const resultChild = completedConversation(factory, {
        title: 'Fix the password field',
        role: 'worker',
        parentId: parent.id,
      });
      const approvalChild = runningConversation(factory, {
        title: 'Run the audit',
        role: 'worker',
        parentId: parent.id,
        pendingApprovals: [commandApproval()],
      });
      const children = [planChild, questionChild, resultChild, approvalChild];
      return {
        session: parent,
        workers: children,
        preparation: (
          <ChildDecisionsHarness
            parent={parent}
            sessions={[parent, ...children]}
            reviews={[buildReview(factory, resultChild, { route: 'parent' })]}
          />
        ),
      };
    },
    { height: 900 },
  ),
];
