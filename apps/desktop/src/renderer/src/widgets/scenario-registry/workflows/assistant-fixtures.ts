import {
  assistantChangeRefusalSchema,
  assistantChangeSchema,
  type AssistantChange,
  type AssistantChangeRefusal,
  type DesktopSession,
  type WorkflowAssistantChange,
} from '@nesvo/contracts';
import type { AssistantProposal } from '@/widgets/workflow-assistant';
import {
  assistantArea,
  type AssistantContext,
} from '@/widgets/workflow-assistant/assistant-context';
import { conversationScope } from '@/widgets/workflow-assistant/assistant-storage';
import { FIXTURE_HASH, fixtureId } from '../fixtures/fixture-id';
import type { FixtureClock } from '../fixtures/fixture-clock';
import type { SessionFactory } from '../fixtures/sessions';

const STORAGE_KEY = 'nesvo.workflow-assistant.v2';

export const listContext: AssistantContext = {
  view: 'workflows',
  workflowName: null,
  document: null,
  selection: [],
};

export type SeedTurn = { messageId: string; text: string };

export type AssistantSeed = {
  sessionId: string | null;
  turns?: SeedTurn[];
  conversations?: { sessionId: string; title: string; at: string }[];
};

type StoredAssistant = {
  sessions?: Record<string, string>;
  turns?: Record<string, SeedTurn[]>;
  conversations?: Record<string, AssistantSeed['conversations']>;
};

const readStored = (): StoredAssistant => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
};

export const seedAssistant = (
  hostId: string,
  directory: string,
  context: AssistantContext,
  seed: AssistantSeed,
) => {
  const scope = conversationScope(
    hostId,
    directory,
    context.workflowName,
    assistantArea(context),
  );
  const stored = readStored();
  const sessions = { ...stored.sessions };
  const turns = { ...stored.turns };
  const conversations = { ...stored.conversations };
  delete sessions[scope];
  if (seed.sessionId) {
    sessions[scope] = seed.sessionId;
    turns[seed.sessionId] = seed.turns ?? [];
  }
  conversations[scope] = seed.conversations ?? [];
  for (const [index, conversation] of (seed.conversations ?? []).entries())
    if (conversation.sessionId !== seed.sessionId)
      turns[conversation.sessionId] = [
        { messageId: fixtureId(8952, index + 1), text: conversation.title },
      ];
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...stored, sessions, turns, conversations }),
    );
  } catch {
    return;
  }
};

type Reply = {
  body: string;
  state: DesktopSession['messages'][number]['state'];
};

export type AssistantTurnInput = {
  messageId: string;
  text: string;
  reply?: Reply;
};

export const assistantSession = (
  factory: SessionFactory,
  id: string,
  turns: AssistantTurnInput[],
  overrides: Partial<DesktopSession> = {},
) =>
  factory.session({
    id,
    title: 'Workflow assistant',
    provider: 'Claude Code',
    model: 'sonnet',
    effort: null,
    messages: turns.flatMap(turn => {
      const runId = factory.runId();
      return [
        factory.operator(turn.text, { id: turn.messageId, runId }),
        ...(turn.reply
          ? [
              factory.agent(turn.reply.body, {
                runId,
                state: turn.reply.state,
                completedAt:
                  turn.reply.state === 'running'
                    ? null
                    : factory.clock.minutesAgo(1),
              }),
            ]
          : []),
      ];
    }),
    ...overrides,
  });

type ChangeInput = {
  clock: FixtureClock;
  conversationId: string;
  messageId: string;
  index: number;
  kind: 'workflow' | 'step';
  name: string;
  op: 'create' | 'update';
  summary: string;
  status?: 'applied' | 'undone';
  directory: string;
};

export const assistantChange = ({
  clock,
  conversationId,
  messageId,
  index,
  kind,
  name,
  op,
  summary,
  status = 'applied',
  directory,
}: ChangeInput): AssistantChange =>
  assistantChangeSchema.parse({
    conversationId,
    messageId,
    changeId: fixtureId(8901, index),
    sequence: index,
    directory,
    kind,
    op,
    target: {
      type: 'definition',
      root: 'project',
      path: `${kind}s/${name}.md`,
      name,
    },
    before: op === 'create' ? null : { type: 'hash', hash: FIXTURE_HASH },
    after: { type: 'hash', hash: 'b'.repeat(64) },
    summary,
    createdBy: 'assistant',
    at: clock.minutesAgo(1),
    status,
    undoneAt: status === 'undone' ? clock.minutesAgo(0) : null,
  });

export const assistantRefusal = (
  clock: FixtureClock,
  conversationId: string,
  messageId: string,
  reason: AssistantChangeRefusal['reason'],
  summary: string,
  message: string,
): AssistantChangeRefusal =>
  assistantChangeRefusalSchema.parse({
    conversationId,
    messageId,
    kind: 'step',
    op: 'create',
    target: null,
    summary,
    reason,
    issues: [{ severity: 'error', path: '', line: null, message }],
    at: clock.minutesAgo(1),
  });

export const proposalEvent = (
  sessionId: string,
  messageId: string,
  changes: WorkflowAssistantChange[],
  status: 'ok' | 'invalid' = 'ok',
): AssistantProposal => ({
  type: 'workflow-assistant-proposal',
  hostId: 'local',
  sessionId,
  messageId,
  status,
  proposal:
    status === 'ok'
      ? { message: 'Here is the lint step before the tests.', changes }
      : null,
  issues: [],
});
