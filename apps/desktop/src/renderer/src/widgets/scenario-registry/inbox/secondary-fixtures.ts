import {
  autonomyResolutionSchema,
  configurationChangeSchema,
  defaultLessonSettings,
  lessonOverviewSchema,
  type ConfigurationChange,
} from '@nesvo/contracts';
import type { SessionFactory } from '../fixtures/sessions';
import { FIXTURE_HASH } from '../fixtures/fixture-id';

export const configChanges = ({ clock, id }: SessionFactory) => {
  const sessionId = id();
  return (
    [
      'pending',
      'conflicted',
      'applied',
      'dismissed',
      'undone',
      'inspection-required',
    ] as const
  ).map((status, index) =>
    configurationChangeSchema.parse({
      id: id(),
      revision: index + 1,
      target: {
        area: 'settings',
        key: index % 2 ? 'notifications' : 'inbox-routing',
      },
      label: [
        'Send review requests to the parent',
        'Enable desktop notifications',
        'Route worker requests to the Inbox',
        'Mute routine notifications',
        'Restore the previous route',
        'Inspect notification configuration',
      ][index],
      operation: 'update',
      baseVersion: { type: 'hash', hash: FIXTURE_HASH },
      resultingVersion:
        status === 'applied' ? { type: 'revision', revision: 3 } : null,
      source: { kind: 'assistant', sessionId },
      status,
      classification: 'review',
      diff: {
        text:
          index % 2
            ? '- notifications: false\n+ notifications: true'
            : '- route: inbox\n+ route: parent',
        truncated: index === 1,
      },
      createdAt: clock.minutesAgo(20),
      updatedAt: clock.minutesAgo(index + 1),
      decidedBy: status === 'applied' ? 'owner' : null,
    } satisfies ConfigurationChange),
  );
};

export const automaticRows = (
  { id, clock }: SessionFactory,
  sessionId: string,
) =>
  [sessionId, null, id()].map((sessionId, index) => ({
    ...autonomyResolutionSchema.parse({
      id: id(),
      key: `fixture-operation-${index}`,
      category: 'operation-approval',
      level: 'auto',
      scope: { kind: 'computer' },
      answer: 'Allow once',
      summary: [
        'Allowed checkout smoke tests',
        'Applied the updated Inbox route',
        'Could not deliver a decision',
      ][index],
      sessionId,
      status: index === 2 ? 'failed' : 'resolved',
      detail:
        index === 2
          ? 'The session finished before the decision was delivered.'
          : null,
      more:
        index === 0
          ? 'The command only reads the checkout and executes its checks.'
          : null,
      undo: index === 0 ? 'Settings › Permissions' : null,
      createdAt: clock.minutesAgo(index + 2),
    }),
    hostId: 'local',
  }));

export const lessonOverview = (
  { id, clock }: SessionFactory,
  sessionId: string,
) =>
  lessonOverviewSchema.parse({
    settings: defaultLessonSettings,
    proposal: {
      status: 'idle',
      proposalId: null,
      sessionId: null,
      startedAt: null,
      finishedAt: null,
      proposed: 0,
      error: null,
    },
    nextProposalAt: null,
    issues: [],
    incidents: [],
    pendingIncidents: 0,
    lessons: [
      { key: 'lesson-0101', state: 'proposed', review: null },
      {
        key: 'lesson-0102',
        state: 'active',
        review: clock.daysAgo(1).slice(0, 10),
      },
    ].map(({ key, state, review }) => ({
      key,
      id: key,
      state,
      description:
        state === 'proposed'
          ? 'Applies when editing postal code validation'
          : 'Applies when changing checkout fields',
      kind: 'instruction',
      scope: { paths: ['src/checkout/**'] },
      enforcedBy: 'none',
      review,
      provenance: { source: 'manual', date: clock.daysAgo(14).slice(0, 10) },
      body: {
        rule: 'Check keyboard submission.',
        why: 'Keyboard users rely on the same error feedback.',
        check: 'Run the checkout smoke check.',
      },
      project: null,
      version: FIXTURE_HASH,
      location: null,
      evidence: [
        {
          incidentId: id(),
          kind: 'plan-corrected',
          at: clock.daysAgo(2),
          sessionId,
          runId: null,
          workflowRunId: null,
          summary:
            'A checkout field submitted without validating its error state.',
        },
      ],
      metrics: null,
      createdAt: clock.daysAgo(12),
    })),
  });
