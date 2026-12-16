import type { Session } from '@nesvo/contracts-next';
import { minutesAgo } from './time';

export const PROJECT_FOLDER = 'C:\\dev\\pocket-sessions';

type SessionFixture = Pick<Session, 'id' | 'title'> & Partial<Session>;

export const createSession = ({
  id,
  title,
  ...overrides
}: SessionFixture): Session => ({
  id,
  title,
  provider: 'claude',
  model: 'default',
  effort: 'high',
  folder: PROJECT_FOLDER,
  status: 'completed',
  mode: 'read-only',
  awaitingApproval: false,
  createdAt: minutesAgo(90),
  lastActivityAt: minutesAgo(5),
  ...overrides,
});

export const STATUS_SESSIONS: Session[] = [
  createSession({
    id: 'working',
    title: 'Add retry to the provider status check',
    status: 'running',
    mode: 'accept-edits',
    lastActivityAt: minutesAgo(1),
  }),
  createSession({
    id: 'stopping',
    title: 'Rename the session store columns',
    status: 'stopping',
    provider: 'codex',
    model: 'gpt-5.2-codex',
    effort: 'medium',
    mode: 'supervised',
    lastActivityAt: minutesAgo(3),
  }),
  createSession({
    id: 'done',
    title: 'Explain how approvals are stored',
    status: 'completed',
    lastActivityAt: minutesAgo(12),
  }),
  createSession({
    id: 'stopped',
    title: 'Draft the release notes',
    status: 'stopped',
    folder: 'C:\\dev\\nesvo-docs',
    lastActivityAt: minutesAgo(40),
  }),
  createSession({
    id: 'failed',
    title: 'Upgrade Electron to 45',
    status: 'failed',
    provider: 'codex',
    model: 'gpt-5.2-codex',
    effort: 'medium',
    lastActivityAt: minutesAgo(75),
  }),
  createSession({
    id: 'interrupted',
    title: 'Profile the conversation feed',
    status: 'interrupted',
    lastActivityAt: minutesAgo(180),
  }),
];

export const NEEDS_YOU_SESSION = createSession({
  id: 'needs-you',
  title: 'Run the smoke test after the build',
  status: 'running',
  mode: 'supervised',
  awaitingApproval: true,
  lastActivityAt: minutesAgo(0),
});

export const FULL_ACCESS_SESSION = createSession({
  id: 'full-access',
  title: 'Clean up the release folder',
  status: 'running',
  mode: 'full-access',
  lastActivityAt: minutesAgo(2),
});

export const LONG_TITLE_SESSION = createSession({
  id: 'long-title',
  title:
    'Investigate why the Codex app-server sometimes reports a different sandbox policy after thread resume on Windows',
  folder:
    'C:\\Users\\operator\\dev\\a-very-long-folder-name-for-the-client-project\\packages\\backend-service',
  lastActivityAt: minutesAgo(4),
});

const MANY_TITLES = [
  'Fix the flaky host restart test',
  'Write the onboarding copy',
  'Review the mode picker labels',
  'Port the markdown renderer',
  'Check the CSP after the font change',
  'Measure startup time',
  'Explain the approval lifecycle',
  'Tidy the smoke script',
];

export const MANY_SESSIONS: Session[] = Array.from({ length: 40 }, (_, index) =>
  createSession({
    id: `many-${index + 1}`,
    title: `${MANY_TITLES[index % MANY_TITLES.length]} #${index + 1}`,
    status: index % 7 === 0 ? 'failed' : 'completed',
    provider: index % 3 === 0 ? 'codex' : 'claude',
    lastActivityAt: minutesAgo(index * 15),
  }),
);
