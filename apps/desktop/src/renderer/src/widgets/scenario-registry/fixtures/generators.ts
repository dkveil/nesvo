import type { Session } from '@/entities/session';
import type { SessionGroup } from '@nesvo/contracts';
import { buildGroup } from './housekeeping';
import type { SessionFactory, SessionMessage } from './sessions';

const TITLES = [
  'Fix login validation',
  'Refactor auth hooks',
  'Explain the build script',
  'Migrate settings store',
  'Add password tests',
  'Draft release notes',
  'Update dependencies',
  'Investigate flaky test',
] as const;

const STATUSES: Session['status'][] = [
  'completed',
  'completed',
  'completed',
  'running',
  'failed',
  'stopped',
  'interrupted',
  'ready',
];

type ManySessionsOptions = {
  count: number;
  groups?: SessionGroup[];
  childrenEvery?: number;
};

export const manySessions = (
  factory: SessionFactory,
  { count, groups = [], childrenEvery = 0 }: ManySessionsOptions,
): Session[] => {
  const sessions: Session[] = [];
  for (let index = 0; index < count; index += 1) {
    const status = STATUSES[index % STATUSES.length] ?? 'completed';
    const parent =
      childrenEvery > 0 && index % childrenEvery !== 0
        ? sessions[index - (index % childrenEvery)]
        : undefined;
    sessions.push(
      factory.session({
        title: `${TITLES[index % TITLES.length]} #${index + 1}`,
        status,
        error: status === 'failed' ? 'Process exited with code 1.' : null,
        createdAt: factory.clock.minutesAgo(index * 7 + 30),
        updatedAt: factory.clock.minutesAgo(index * 7),
        groupId: parent
          ? null
          : (groups[index % (groups.length + 1)]?.id ?? null),
        parentId: parent?.id ?? null,
        role: parent ? 'worker' : 'standalone',
      }),
    );
  }
  return sessions;
};

export const manyGroups = (
  factory: SessionFactory,
  count: number,
): SessionGroup[] =>
  Array.from({ length: count }, (_, index) =>
    buildGroup({
      clock: factory.clock,
      id: factory.id(),
      name: `Project area ${index + 1}`,
      order: index,
    }),
  );

const REPLIES = [
  'I read the form component and the validation hook. The email error is rendered with `hidden`, so it never shows after blur.',
  '```ts\nconst showError = touched && !valid;\n```\nThis keeps the message hidden until the field loses focus.',
  'Tests pass locally:\n\n- renders the email and password fields\n- shows a validation message next to the email field',
  '| File | Change |\n| --- | --- |\n| login-form.tsx | blur handler |\n| login-form.test.tsx | two tests |',
] as const;

export const longConversation = (
  factory: SessionFactory,
  turns: number,
): SessionMessage[] =>
  Array.from({ length: turns }, (_, index) =>
    factory.exchange(
      `Step ${index + 1}: continue with the next part of the login fix.`,
      REPLIES[index % REPLIES.length] ?? '',
      { minutesAgo: (turns - index) * 3 + 2 },
    ),
  ).flat();
