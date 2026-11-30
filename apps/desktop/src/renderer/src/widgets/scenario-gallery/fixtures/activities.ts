import type { Session } from '@/entities/session';
import type { SessionFactory } from './sessions';

export type Activity = Session['activities'][number];

type ActivityOverrides = Partial<Activity>;

export const buildActivity = (
  factory: SessionFactory,
  runId: string,
  kind: Activity['kind'],
  overrides: ActivityOverrides = {},
): Activity => ({
  id: `activity-${factory.id()}`,
  runId,
  kind,
  title:
    kind === 'read'
      ? 'Read src/login/login-form.tsx'
      : kind === 'search'
        ? 'Search for "email-error"'
        : kind === 'command'
          ? 'bun test src/login'
          : kind === 'file-change'
            ? 'Edit 2 files'
            : kind === 'thinking'
              ? 'Thinking'
              : 'github.get_pull_request',
  status: 'completed',
  startedAt: factory.clock.minutesAgo(6),
  completedAt: factory.clock.minutesAgo(5),
  detail:
    kind === 'thinking'
      ? 'The error paragraph is hidden by default, so the blur handler must toggle it.'
      : null,
  output:
    kind === 'command'
      ? '$ bun test src/login\n✓ renders the email and password fields\n✓ shows the email error after blur\n\n 2 pass\n 0 fail'
      : '',
  paths:
    kind === 'file-change'
      ? ['src/login/login-form.tsx', 'src/login/login-form.test.tsx']
      : [],
  truncated: false,
  ...overrides,
});

export const typicalActivities = (
  factory: SessionFactory,
  runId: string,
): Activity[] => [
  buildActivity(factory, runId, 'thinking'),
  buildActivity(factory, runId, 'read'),
  buildActivity(factory, runId, 'read', {
    title: 'Read src/login/use-login.ts',
  }),
  buildActivity(factory, runId, 'search'),
  buildActivity(factory, runId, 'file-change'),
  buildActivity(factory, runId, 'command'),
];
