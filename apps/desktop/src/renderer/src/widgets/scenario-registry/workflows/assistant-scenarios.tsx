import type {
  DefinitionCatalog,
  DesktopApi,
  WorkflowAssistantChange,
} from '@nesvo/contracts';
import { toFileText, fromCatalog } from '@/entities/workflow-graph';
import { WorkflowGateHostContext } from '@/features/workflow-gate-decision/workflow-gate-host';
import type { Scenario, ScenarioContext } from '../scenario';
import { FIXTURE_HASH, fixtureId } from '../fixtures/fixture-id';
import { buildProviderStates } from '../fixtures/provider-states';
import { createSessionFactory, PROJECT_DIRECTORY } from '../fixtures/sessions';
import {
  byLabel,
  pressKey,
  query,
  settle,
  typeInto,
  waitFor,
} from '../scenario-play';
import {
  assistantChange,
  assistantRefusal,
  assistantSession,
  listContext,
  proposalEvent,
  type AssistantTurnInput,
} from './assistant-fixtures';
import {
  AssistantHarness,
  ProposalHarness,
  type AssistantHarnessProps,
} from './assistant-harness';
import { pressButton } from './editor-play';
import { autonomyView, gateHost, trustView } from './gate-fixtures';
import type { PreloadOverrides } from './preload-scope';
import { buildCatalog, standardWorkflow } from './workflow-catalog';

const ASSISTANT_HEIGHT = 720;
const NAMESPACE = 8950;

const sessionId = (index: number) => fixtureId(NAMESPACE, index);
const messageId = (index: number) => fixtureId(NAMESPACE + 1, index);
const folder = (id: string) => `${PROJECT_DIRECTORY}/scenarios/${id}`;

const ASK = 'Add a lint check that runs before the tests';
const REPLY =
  'I added **lint** before **unit-tests** in `standard`. It runs `bun run lint` and sends failures back for a fix.';

type Build = (
  context: ScenarioContext,
  id: string,
) => Omit<AssistantHarnessProps, 'statuses' | 'directory' | 'context'> &
  Partial<Pick<AssistantHarnessProps, 'context' | 'directory'>>;

const assistant = (
  id: string,
  name: string,
  build: Build,
  play?: Scenario['play'],
): Scenario => ({
  id,
  name,
  width: 'chat',
  height: ASSISTANT_HEIGHT,
  render: context => (
    <AssistantHarness
      statuses={buildProviderStates(context.clock)}
      context={listContext}
      directory={folder(id)}
      {...build(context, id)}
    />
  ),
  ...(play ? { play } : {}),
});

const conversation =
  (
    turns: AssistantTurnInput[],
    extra: (
      context: ScenarioContext,
    ) => Partial<Omit<AssistantHarnessProps, 'statuses'>> = () => ({}),
    sessionOverrides: Parameters<typeof assistantSession>[3] = {},
  ): Build =>
  context => {
    const factory = createSessionFactory(context.clock, NAMESPACE + 2);
    return {
      seed: {
        sessionId: sessionId(1),
        turns: turns.map(({ messageId: id, text }) => ({
          messageId: id,
          text,
        })),
      },
      sessions: [
        assistantSession(factory, sessionId(1), turns, sessionOverrides),
      ],
      ...extra(context),
    };
  };

const turn = (
  index: number,
  reply?: AssistantTurnInput['reply'],
  text = ASK,
): AssistantTurnInput => ({ messageId: messageId(index), text, reply });

const sendMessage = async () => {
  const input = await waitFor(() =>
    query(document, '#workflow-assistant-input'),
  );
  typeInto(input, ASK);
  await settle();
  pressKey(input, 'Enter');
  await settle();
  await settle();
};

const lintChange = (
  name: string,
  document: string,
  basedOnHash: string | null = FIXTURE_HASH,
): WorkflowAssistantChange => ({
  kind: 'step',
  scope: 'project',
  name,
  basedOnHash,
  document,
  summary: `Adds ${name} before the tests.`,
});

const changeFor = (
  context: ScenarioContext,
  directory: string,
  index: number,
  status: 'applied' | 'undone' = 'applied',
) => [
  assistantChange({
    clock: context.clock,
    conversationId: sessionId(1),
    messageId: messageId(1),
    index,
    kind: 'step',
    name: 'lint',
    op: 'create',
    summary: 'Added the lint step: bun run lint, fix on failure.',
    status,
    directory,
  }),
  assistantChange({
    clock: context.clock,
    conversationId: sessionId(1),
    messageId: messageId(1),
    index: index + 1,
    kind: 'workflow',
    name: 'standard',
    op: 'update',
    summary: 'Connected lint before unit-tests in standard.',
    status,
    directory,
  }),
];

const STEP_TEXT =
  '---\nname: lint\ntype: command\nphase: pre-done\n---\n\nbun run lint\n';
const workflowText = () =>
  toFileText(fromCatalog(standardWorkflow, buildCatalog()));

type ProposalInput = {
  change: WorkflowAssistantChange;
  preload: PreloadOverrides;
  issues?: Parameters<typeof ProposalHarness>[0]['issues'];
  decision?: 'applied' | 'discarded';
};

const proposal = (
  id: string,
  name: string,
  build: () => ProposalInput,
  play?: Scenario['play'],
): Scenario => ({
  id,
  name,
  width: 'panel',
  height: 560,
  render: () => (
    <ProposalHarness
      directory={folder(id)}
      sessionId={sessionId(9)}
      {...build()}
    />
  ),
  ...(play ? { play } : {}),
});

const workflowChange = (
  document: string,
  basedOnHash: string | null = FIXTURE_HASH,
): WorkflowAssistantChange => ({
  kind: 'workflow',
  scope: 'project',
  name: 'standard',
  basedOnHash,
  document,
  summary: 'Adds lint before unit-tests.',
});

const reads = (
  text: string | null,
  catalog: () => Promise<DefinitionCatalog> = async () => buildCatalog(),
  save?: DesktopApi['workflows']['saveDefinition'],
): PreloadOverrides => ({
  readWorkspaceFile: async input => {
    if (text === null) throw new Error('The file could not be read.');
    return {
      sessionId: input.sessionId,
      path: input.path,
      status: 'text',
      text,
      size: text.length,
      truncated: false,
      detail: null,
    };
  },
  workflows: {
    listDefinitions: catalog,
    ...(save ? { saveDefinition: save } : {}),
  },
});

const editedWorkflow = () =>
  workflowText().replace(
    'description: Plan review',
    'description: Lint, plan review',
  );

const waitForText = async (text: string) => {
  for (let waited = 0; waited < 6000; waited += 100) {
    if (document.body.textContent?.includes(text)) return;
    await new Promise(resolve => window.setTimeout(resolve, 100));
  }
};

const applyProposal = async (root: HTMLElement) => {
  await waitFor(() =>
    query(root, '[data-proposal-change] table, [data-proposal-change] pre'),
  );
  await settle();
  await pressButton(root, 'Apply');
  await settle();
};

export const assistantScenarios: Scenario[] = [
  assistant('WF-138', 'Assistant: empty with suggested prompts', () => ({
    seed: { sessionId: null },
  })),
  assistant(
    'WF-139',
    'Assistant: sending',
    () => ({
      seed: { sessionId: null },
      preload: {
        workflows: { assistantSend: () => new Promise(() => undefined) },
      },
    }),
    sendMessage,
  ),
  assistant(
    'WF-140a',
    'Assistant: working',
    conversation([turn(1)], undefined, { status: 'running' }),
  ),
  assistant(
    'WF-140b',
    'Assistant: still working with a partial reply',
    conversation(
      [
        turn(1, {
          body: 'I am reading the standard workflow and its steps…',
          state: 'running',
        }),
      ],
      undefined,
      { status: 'running' },
    ),
  ),
  assistant(
    'WF-140c',
    'Assistant: checking the answer',
    context => {
      const factory = createSessionFactory(context.clock, NAMESPACE + 3);
      return {
        seed: { sessionId: null },
        sessions: [
          assistantSession(factory, sessionId(2), [
            turn(2, { body: REPLY, state: 'completed' }),
          ]),
        ],
        preload: {
          workflows: {
            assistantSend: async () => ({
              sessionId: sessionId(2),
              messageId: messageId(2),
            }),
          },
        },
      };
    },
    sendMessage,
  ),
  assistant(
    'WF-141',
    'Assistant: replied',
    conversation([turn(1, { body: REPLY, state: 'completed' })]),
  ),
  assistant(
    'WF-142',
    'Assistant: replied with refusals',
    conversation([turn(1, { body: REPLY, state: 'completed' })], context => ({
      refusals: [
        assistantRefusal(
          context.clock,
          sessionId(1),
          messageId(1),
          'unsafe',
          'Add deploy-preview after the tests',
          'Step "deploy-preview" has an external effect and can start without a human gate upstream.',
        ),
        assistantRefusal(
          context.clock,
          sessionId(1),
          messageId(1),
          'conflict',
          'Update unit-tests',
          'unit-tests.md changed on disk after the assistant read it.',
        ),
      ],
    })),
  ),
  assistant('WF-143', 'Assistant: unavailable conversation', () => ({
    seed: {
      sessionId: sessionId(4),
      turns: [{ messageId: messageId(4), text: ASK }],
    },
  })),
  assistant(
    'WF-144',
    'Assistant: stopped',
    conversation([
      turn(1, {
        body: 'I started adding the lint step, then',
        state: 'stopped',
      }),
    ]),
  ),
  assistant(
    'WF-145',
    'Assistant: failed',
    conversation([
      turn(1, { body: 'Claude Code exited with code 1.', state: 'failed' }),
    ]),
  ),
  assistant(
    'WF-146',
    'Assistant: invalid reply',
    conversation(
      [
        turn(1, {
          body: 'Done, the workflow now lints first.',
          state: 'completed',
        }),
      ],
      () => ({
        proposals: {
          [messageId(1)]: proposalEvent(
            sessionId(1),
            messageId(1),
            [],
            'invalid',
          ),
        },
      }),
    ),
  ),
  assistant(
    'WF-147',
    'Assistant: changes with Undo and open',
    conversation([turn(1, { body: REPLY, state: 'completed' })], context => ({
      changes: changeFor(context, folder('WF-147'), 1),
    })),
  ),
  assistant(
    'WF-148',
    'Assistant: change already undone',
    conversation([turn(1, { body: REPLY, state: 'completed' })], context => ({
      changes: changeFor(context, folder('WF-148'), 3, 'undone'),
    })),
  ),
  proposal('WF-149', 'Proposal card: reading the current file', () => ({
    change: lintChange('lint', STEP_TEXT),
    preload: reads(STEP_TEXT, () => new Promise(() => undefined)),
  })),
  proposal(
    'WF-150',
    'Proposal card: base read error',
    () => ({
      change: lintChange('lint', STEP_TEXT),
      preload: reads(STEP_TEXT, async () => {
        throw new Error('Studio Mac stopped responding.');
      }),
    }),
    () => waitForText('Could not read the current definitions'),
  ),
  proposal('WF-151', 'Proposal card: diff', () => ({
    change: workflowChange(editedWorkflow()),
    preload: reads(workflowText()),
  })),
  proposal('WF-152', 'Proposal card: unchanged', () => ({
    change: workflowChange(workflowText()),
    preload: reads(workflowText()),
  })),
  proposal('WF-153', 'Proposal card: validation issues', () => ({
    change: workflowChange(editedWorkflow()),
    preload: reads(workflowText()),
    issues: [
      {
        severity: 'error',
        path: '.agents/workflows/standard.md',
        line: 6,
        message: 'Step "lint" is not in the catalog. Add the step first.',
      },
      {
        severity: 'warning',
        path: '.agents/workflows/standard.md',
        line: 9,
        message: 'Steps "code-review" and "qa-review" run one after the other.',
      },
    ],
  })),
  proposal(
    'WF-154',
    'Proposal card: conflict',
    () => ({
      change: workflowChange(editedWorkflow()),
      preload: reads(workflowText(), undefined, async (_hostId, input) => ({
        type: 'workflow-definition-conflict',
        scope: input.scope,
        kind: input.kind,
        name: input.name,
        path: `${PROJECT_DIRECTORY}/.agents/workflows/standard.md`,
        currentHash: 'c'.repeat(64),
        document: null,
      })),
    }),
    applyProposal,
  ),
  proposal(
    'WF-155',
    'Proposal card: refused',
    () => ({
      change: workflowChange(editedWorkflow()),
      preload: reads(workflowText(), undefined, async () => ({
        type: 'workflow-definition-refused',
        issues: [
          {
            severity: 'error',
            path: `${PROJECT_DIRECTORY}/.agents/workflows/standard.md`,
            line: 4,
            message:
              'Workflow "standard" names step "lint", which is not in the catalog.',
          },
        ],
      })),
    }),
    applyProposal,
  ),
  proposal(
    'WF-156',
    'Proposal card: outcome error',
    () => ({
      change: workflowChange(editedWorkflow()),
      preload: reads(workflowText(), undefined, async () => {
        throw new Error('The host closed the connection.');
      }),
    }),
    applyProposal,
  ),
  proposal('WF-157', 'Proposal card: applied', () => ({
    change: workflowChange(editedWorkflow()),
    preload: reads(workflowText()),
    decision: 'applied',
  })),
  proposal('WF-158', 'Proposal card: discarded', () => ({
    change: workflowChange(editedWorkflow()),
    preload: reads(workflowText()),
    decision: 'discarded',
  })),
  proposal('WF-159a', 'Proposal card: the file no longer exists', () => ({
    change: lintChange('lint', STEP_TEXT),
    preload: reads(null),
  })),
  proposal('WF-159b', 'Proposal card: the file could not be read', () => ({
    change: workflowChange(editedWorkflow()),
    preload: reads(null),
  })),
  proposal(
    'WF-159c',
    'Proposal card: the file changed since it was read',
    () => ({
      change: workflowChange(editedWorkflow(), 'f'.repeat(64)),
      preload: reads(workflowText()),
    }),
  ),
  assistant(
    'WF-160',
    'Assistant: conversation history',
    conversation([turn(1, { body: REPLY, state: 'completed' })], context => ({
      seed: {
        sessionId: sessionId(1),
        turns: [{ messageId: messageId(1), text: ASK }],
        conversations: [
          {
            sessionId: sessionId(1),
            title: ASK,
            at: context.clock.minutesAgo(5),
          },
          {
            sessionId: sessionId(5),
            title:
              'Which workflows have no human gate before an external action?',
            at: context.clock.hoursAgo(3),
          },
          {
            sessionId: sessionId(6),
            title:
              'Create a release workflow with typecheck and tests in parallel',
            at: context.clock.daysAgo(2),
          },
        ],
      },
    })),
    async () => {
      const button = await waitFor(() =>
        byLabel(document.body, 'Conversation history'),
      );
      button?.click();
      await settle();
    },
  ),
  assistant(
    'WF-161',
    'Assistant: running with the unseen indicator on the launcher',
    conversation(
      [turn(1, { body: 'Adding the lint step…', state: 'running' })],
      context => ({
        open: false,
        lateChanges: changeFor(context, folder('WF-161'), 5),
      }),
      { status: 'running' },
    ),
    () => new Promise(resolve => window.setTimeout(resolve, 300)),
  ),
  assistant(
    'WF-162',
    'Assistant: composer error',
    () => ({
      seed: { sessionId: null },
      preload: {
        workflows: {
          assistantSend: async () => {
            throw new Error('Claude Code is signed out on Studio Mac.');
          },
        },
      },
    }),
    sendMessage,
  ),
  assistant(
    'WF-163',
    'Assistant: model pick starts a new conversation',
    conversation([turn(1, { body: REPLY, state: 'completed' })], undefined, {
      model: 'opus',
    }),
  ),
  {
    ...assistant('WF-164', 'Assistant: human gate context', () => ({
      seed: { sessionId: null },
    })),
    render: context => (
      <WorkflowGateHostContext.Provider
        value={gateHost({
          trust: trustView({ clock: context.clock, proposal: true }),
          autonomy: autonomyView({ observations: 12, agreements: 11 }),
        })}
      >
        <AssistantHarness
          statuses={buildProviderStates(context.clock)}
          directory={folder('WF-164')}
          context={{
            view: 'editor',
            workflowName: 'standard',
            document: null,
            selection: ['owner-approval'],
            humanGate: 'owner-approval',
          }}
          seed={{ sessionId: null }}
        />
      </WorkflowGateHostContext.Provider>
    ),
  },
  assistant('WF-165', 'Assistant: folder required to ask', () => ({
    seed: { sessionId: null },
    directory: '',
  })),
];
