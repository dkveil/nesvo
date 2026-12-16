import type {
  Approval,
  Message,
  SessionMode,
  ToolStatus,
} from '@nesvo/contracts-next';
import { minutesAgo } from './time';

type MessageEntry = Pick<Message, 'kind'> & Partial<Message>;

export const messageDefaults = (index: number) => ({
  text: '',
  toolName: null,
  toolStatus: null,
  streaming: false,
  mode: null,
  approval: null,
  createdAt: minutesAgo(Math.max(0, 30 - index)),
});

export const conversation = (
  sessionId: string,
  entries: MessageEntry[],
): Message[] =>
  entries.map((entry, index) => ({
    ...messageDefaults(index),
    id: `${sessionId}-${index + 1}`,
    sessionId,
    seq: index + 1,
    ...entry,
  }));

export const operator = (
  text: string,
  mode: SessionMode = 'read-only',
): MessageEntry => ({ kind: 'operator', text, mode });

export const agent = (text: string, streaming = false): MessageEntry => ({
  kind: 'agent',
  text,
  streaming,
});

export const tool = (
  toolName: string,
  text: string,
  toolStatus: ToolStatus,
): MessageEntry => ({ kind: 'tool', toolName, text, toolStatus });

export const errorRow = (text: string): MessageEntry => ({
  kind: 'error',
  text,
});

export const notice = (text: string): MessageEntry => ({
  kind: 'notice',
  text,
});

export const approvalRow = (approval: Approval): MessageEntry => ({
  kind: 'approval',
  approval,
});

type ApprovalFixture = Pick<Approval, 'id' | 'title' | 'subject'> &
  Partial<Approval>;

export const createApproval = ({
  id,
  title,
  subject,
  ...overrides
}: ApprovalFixture): Approval => ({
  id,
  title,
  subject,
  turnId: 'turn-1',
  kind: 'command',
  detail: subject,
  reason: null,
  status: 'pending',
  decidedAt: null,
  ...overrides,
});

export const STOPPED_NOTICE = 'Stopped. Send a message to continue.';

export const HOST_SHUTDOWN_NOTICE =
  'The host stopped before this turn finished. Nothing was replayed. Send a message to continue in the same provider thread.';

export const MARKDOWN_REPLY = [
  '## What changed',
  '',
  'The status check now retries **once** before it reports the provider as unavailable. See the [Claude Code docs](https://docs.anthropic.com/en/docs/claude-code) for the CLI flags.',
  '',
  '### Steps',
  '',
  '1. Read `providers/claude/status.ts`.',
  '2. Wrapped the version probe in `withRetry`.',
  '3. Added a test for the second attempt.',
  '',
  '- Nothing else in the host changed.',
  '- The desktop shows the same status text.',
  '',
  '```ts',
  'export const withRetry = async <T>(run: () => Promise<T>) => {',
  '  try {',
  '    return await run();',
  '  } catch {',
  '    return run();',
  '  }',
  '};',
  '```',
  '',
  '| File | Lines | Result |',
  '| --- | ---: | --- |',
  '| status.ts | 12 | changed |',
  '| status.test.mjs | 34 | added |',
  '',
  '> The retry adds at most 1.5 s when the CLI is missing.',
  '',
  '![Provider status screenshot](https://example.com/status.png)',
].join('\n');
