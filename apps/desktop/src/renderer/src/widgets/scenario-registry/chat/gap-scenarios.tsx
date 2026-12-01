import { mcpConnectionListSchema, type McpServer } from '@nesvo/contracts';
import { BranchChip } from '@/features/git-branch/branch-chip';
import {
  McpConnectionFeedback,
  McpConnectionRows,
} from '@/features/session-mcp/mcp-connection-rows';
import type { McpConnections } from '@/features/session-mcp/use-mcp-connections';
import { LocationPicker } from '@/features/new-thread/location-picker';
import { ReasoningColumn } from '@/features/new-thread/reasoning-column';
import { WorktreeDefaultRow } from '@/features/new-thread/worktree-default-row';
import { RunningAppsSection } from '@/features/running-apps/running-apps-chip';
import { PermissionRules } from '@/features/session-mode/permission-rules';
import { ForkWorktreeDialog } from '@/features/session-worktree/fork-worktree';
import { OrphanedWorktrees } from '@/features/session-worktree/orphaned-worktrees';
import { WorktreeSetup } from '@/features/session-worktree/worktree-setup';
import ReviewDiff from '@/widgets/review-diff';
import { blocked, type Scenario, type ScenarioContext } from '../scenario';
import { localComputer, sshComputer } from '../fixtures/computers';
import { FIXTURE_COMMIT } from '../fixtures/fixture-id';
import { buildProviderStates } from '../fixtures/provider-states';
import { buildReview } from '../fixtures/reviews';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import { press, pressKey, query, waitFor } from '../scenario-play';
import { ScenarioPadding } from '../scenario-padding';
import { DialogHarness } from '../session-list/dialog-harness';
import { dialogScenarios } from '../session-list/dialog-scenarios';
import { activityScenarios } from './activity-scenarios';
import { approvalScenarios } from './approval-scenarios';
import { chatFactory, completedConversation } from './chat-sessions';
import { composerScenarios } from './composer-scenarios';
import { conversationScenario } from './conversation-scenario';
import { ConversationActionsMenu } from './conversation-actions-menu';
import { failureScenarios } from './failure-scenarios';
import { messageScenarios } from './message-scenarios';
import { emptyScenarios, reviewScenarios } from './review-scenarios';
import { workerScenarios } from './worker-scenarios';
import { workflowChipScenarios } from './workflow-chip-scenarios';
import { gateInputScenario } from './gate-input-scenarios';
import {
  attachExistingWorktree,
  repositoryRawDefinitions,
} from './new-session-scenarios';
import { checkObservationScenario } from './step-result-scenarios';

const noop = () => undefined;

const openSessionActions = (root: HTMLElement) =>
  pressKey(query(root, '[aria-label="Session actions"]'), 'Enter');

const all = [
  ...messageScenarios,
  ...activityScenarios,
  ...approvalScenarios,
  ...composerScenarios,
  ...failureScenarios,
  ...workerScenarios,
  ...reviewScenarios,
  ...emptyScenarios,
  ...dialogScenarios,
];

const alias = (
  sourceId: string,
  id: string,
  name: string,
  play?: Scenario['play'],
): Scenario => {
  const source = all.find(scenario => scenario.id === sourceId);
  if (!source) return blocked(id, name, `Missing source scenario ${sourceId}.`);
  return { ...source, id, name, ...(play ? { play } : {}) };
};

const app = (port: number, sessionId: string, match: 'process' | 'folder') => ({
  port,
  address: '127.0.0.1',
  pid: 7000 + port,
  name: port === 5432 ? 'postgres' : 'node',
  sessionId,
  match,
  web: port !== 5432,
});

const rawFallbackReview = (context: ScenarioContext) => {
  const factory = chatFactory(context, 1201);
  return buildReview(factory, completedConversation(factory), {
    diff: {
      status: 'complete',
      detail: null,
      patch:
        'Binary files a/assets/logo.png and b/assets/logo.png differ\nnot a unified diff',
      files: [{ path: 'assets/logo.png', kind: 'binary' }],
      fingerprint: null,
    },
  });
};

export const gapScenarios: Scenario[] = [
  alias('GA-11a', 'RC3a', 'Resume dialog for one session'),
  alias('GA-10a', 'RC3b', 'Resume dialog for several sessions'),
  alias('AT1', 'GA-01', 'Attachment tray with mixed items'),
  alias(
    'U09',
    'GA-02',
    'Sent attachments: image opens the lightbox',
    async root => {
      press(
        await waitFor(() =>
          query(root, 'article button[aria-label*="login-error.png"]'),
        ),
      );
    },
  ),
  alias('U10', 'GA-03', 'Inline attachments inside message text'),
  conversationScenario(
    'GA-04',
    'Draft tokens: attachment, failed file, file reference',
    1202,
    factory => ({
      session: completedConversation(factory),
      draft: 'Compare  with the log  and check  please.',
      attachmentItems: [
        {
          localId: 'local-before',
          name: 'before.png',
          size: 52_000,
          kind: 'image',
          previewUrl: null,
          status: 'ready',
          error: '',
          attachment: null,
          offset: 8,
        },
        {
          localId: 'local-log',
          name: 'server.log',
          size: 9_000_000,
          kind: 'file',
          previewUrl: null,
          status: 'failed',
          error: 'Not attached',
          attachment: null,
          offset: 22,
        },
      ],
      referenceItems: [
        {
          id: '5ce09997-0000-4000-8000-000000000001',
          path: 'src/login/login-form.tsx',
          offset: 33,
        },
      ],
    }),
  ),
  alias('U12', 'GA-05', 'Sent code comment cards'),
  {
    id: 'GA-06a',
    name: 'Conversation action menu: Resume, Compact, Restart',
    width: 'chat',
    height: 320,
    render: context => <ConversationActionsMenu context={context} />,
    play: openSessionActions,
  },
  {
    id: 'GA-06b',
    name: 'Conversation action menu while busy',
    width: 'chat',
    height: 320,
    render: context => <ConversationActionsMenu context={context} busy />,
    play: openSessionActions,
  },
  alias('RV3a', 'GA-07', 'Commentable diff lines in the saved diff'),
  {
    id: 'GA-08',
    name: 'Diff falls back to the raw patch',
    width: 'wide',
    render: context => (
      <ReviewDiff
        review={rawFallbackReview(context)}
        onSelectPath={noop}
        onClose={noop}
        onFiles={noop}
        agentComments={{
          title: 'Fix login form validation',
          blockedReason: '',
          preferred: true,
          add: () => true,
        }}
      />
    ),
  },
  {
    id: 'GA-09',
    name: 'Location popover with default folder',
    width: 'chat',
    height: 420,
    render: () => (
      <ScenarioPadding>
        <LocationPicker
          directory={PROJECT_DIRECTORY}
          defaultDirectory="C:/Users/dev/projects"
          computerName="Studio Mac"
          open
          onOpenChange={noop}
          onChange={noop}
        />
      </ScenarioPadding>
    ),
  },
  {
    id: 'GA-12',
    name: 'Running apps: servers, other ports, local and remote',
    width: 'panel',
    height: 420,
    render: () => (
      <ScenarioPadding>
        <RunningAppsSection
          apps={[
            app(5173, 'session-1', 'process'),
            app(3000, 'session-2', 'folder'),
            app(5432, 'session-1', 'process'),
          ]}
          local
          onOpen={noop}
          owner={sessionId =>
            sessionId === 'session-2' ? 'Refactor auth hooks' : ''
          }
        />
        <RunningAppsSection
          apps={[app(8080, 'session-1', 'process')]}
          local={false}
          onOpen={noop}
          owner={() => ''}
        />
      </ScenarioPadding>
    ),
  },
  {
    id: 'GA-14',
    name: 'MCP connection list with statuses and actions',
    width: 'panel',
    render: () => {
      const servers = [
        {
          key: 'user:github',
          name: 'github',
          scope: 'user',
          transport: 'http',
          summary: 'https://api.githubcopilot.com/mcp',
          fingerprint: null,
          problem: null,
        },
        {
          key: 'project:linear',
          name: 'linear',
          scope: 'project',
          transport: 'sse',
          summary: 'https://mcp.linear.app/sse',
          fingerprint: null,
          problem: null,
        },
        {
          key: 'local:postgres',
          name: 'postgres',
          scope: 'local',
          transport: 'stdio',
          summary: 'npx @modelcontextprotocol/server-postgres',
          fingerprint: null,
          problem: null,
        },
      ] satisfies McpServer[];
      const list = mcpConnectionListSchema.parse({
        provider: 'Claude Code',
        servers: [
          { ...servers[0], status: 'connected', actions: ['logout'] },
          {
            ...servers[1],
            status: 'needs-authorization',
            actions: ['authorize'],
          },
          { ...servers[2], status: 'failed', actions: ['reconnect'] },
        ],
        notice: 'Connection states come from Claude Code on this computer.',
      });
      const connections: McpConnections = {
        key: 'local:fixture',
        list,
        enabled: true,
        refresh: async () => undefined,
        act: async () => undefined,
      };
      return (
        <ScenarioPadding>
          <McpConnectionFeedback connections={connections} />
          <McpConnectionRows servers={servers} connections={connections} />
        </ScenarioPadding>
      );
    },
  },
  repositoryRawDefinitions,
  alias('RV6b', 'GA-16', 'Pull request card: loading and unavailable'),
  ...workflowChipScenarios,
  {
    id: 'GA-18',
    name: 'Worktree cleanup per computer',
    width: 'chat',
    render: () => (
      <div className="overflow-y-auto p-4">
        <OrphanedWorktrees
          api={stubApi()}
          computers={[localComputer(), sshComputer({ status: 'disconnected' })]}
        />
      </div>
    ),
  },
  conversationScenario(
    'GA-22',
    'Stage records before the first message',
    1203,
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
                at: factory.clock.minutesAgo(700),
                kind: 'progress',
                runId,
                text: 'Workspace prepared before the first message.',
              },
            ],
          },
          [
            factory.operator('Continue the task.', { runId }),
            factory.agent('Continuing.', { runId }),
          ],
        ),
      };
    },
  ),
  alias(
    'A05',
    'GA-23',
    'Message links: file, GitHub, preview and session chips',
  ),
  alias('RC5', 'GA-24', 'Workers section: interrupted workers with Continue'),
  alias('RV3b', 'GA-25', 'Saved diff panel: incomplete diff warning'),
  alias('RV4b', 'GA-26', 'Session changes panel: error'),
  alias('RV1', 'GA-27', 'Saved results popover: every decision state'),
  alias('MN4b', 'GA-29', 'Skills panel: error'),
  checkObservationScenario,
  alias('RV5b', 'GA-31', 'Workspace file preview: error'),
  {
    id: 'GA-32',
    name: 'Branch chips: branch, detached, worktree',
    width: 'chat',
    height: 200,
    render: () => (
      <ScenarioPadding>
        <BranchChip
          branch={{ kind: 'branch', name: 'feature/login-validation' }}
        />
        <BranchChip branch={{ kind: 'detached', sha: '3f9c2e1' }} />
        <BranchChip
          branch={null}
          worktree={{
            projectDirectory: PROJECT_DIRECTORY,
            branch: 'nesvo/login-fixes',
            base: FIXTURE_COMMIT,
            state: 'active',
          }}
        />
        <BranchChip branch={{ kind: 'none' }} />
      </ScenarioPadding>
    ),
  },
  gateInputScenario,
  alias('AU3', 'GA-34', 'Autonomy override dialog: new override'),
  attachExistingWorktree,
  {
    id: 'GA-36',
    name: 'Reasoning column: efforts, default badge, unsupported',
    width: 'chat',
    height: 420,
    render: context => {
      const states = buildProviderStates(context.clock);
      return (
        <div className="grid grid-cols-2 gap-6 p-4">
          <ReasoningColumn
            provider="Codex"
            claudeEffort={false}
            state={states.Codex}
            model="gpt-5.5"
            modelLabel="GPT-5.5"
            selected="high"
            onChoose={noop}
          />
          <ReasoningColumn
            provider="Codex"
            claudeEffort={false}
            state={states.Codex}
            model="gpt-5.5-mini"
            modelLabel="GPT-5.5 mini"
            selected=""
            onChoose={noop}
          />
          <ReasoningColumn
            provider="Claude Code"
            claudeEffort
            state={states['Claude Code']}
            model="sonnet"
            modelLabel="Sonnet"
            selected="medium"
            onChoose={noop}
          />
          <ReasoningColumn
            provider="Claude Code"
            claudeEffort={false}
            state={{ loading: false, error: '', status: null }}
            model="sonnet"
            modelLabel="Sonnet"
            selected=""
            onChoose={noop}
          />
        </div>
      );
    },
  },
  {
    id: 'GA-37',
    name: 'Fork session dialog',
    overlay: true,
    render: () => (
      <DialogHarness
        render={close => (
          <ForkWorktreeDialog
            title="Fix login form validation"
            onFork={async () => undefined}
            onClose={close}
          />
        )}
      />
    ),
  },
  {
    id: 'GA-38',
    name: 'Worktree setup script: loading and error',
    width: 'chat',
    height: 320,
    render: () => (
      <ScenarioPadding>
        <WorktreeSetup
          api={stubApi()}
          sessionId="5ce09996-0000-4000-8000-000000000001"
          disabled={false}
          onRun={noop}
        />
        <WorktreeSetup
          api={stubApi({}, 'reject')}
          sessionId="5ce09996-0000-4000-8000-000000000002"
          disabled={false}
          onRun={noop}
        />
      </ScenarioPadding>
    ),
  },
  {
    id: 'GA-39',
    name: 'Permission rules: session and project scopes',
    width: 'chat',
    height: 360,
    render: context => (
      <ScenarioPadding>
        <PermissionRules
          rules={[
            {
              id: '5ce09995-0000-4000-8000-000000000001',
              sessionId: '5ce09995-0000-4000-8000-000000000011',
              scope: 'session',
              directory: PROJECT_DIRECTORY,
              tool: 'Bash',
              pattern: 'bun test:*',
              createdAt: context.clock.hoursAgo(2),
            },
            {
              id: '5ce09995-0000-4000-8000-000000000002',
              sessionId: '5ce09995-0000-4000-8000-000000000012',
              scope: 'project',
              directory:
                'C:/Users/dev/projects/customer-portal-frontend-with-a-long-folder-name',
              tool: 'Edit',
              pattern: 'src/login/**',
              createdAt: context.clock.daysAgo(3),
            },
          ]}
          onRemove={async () => undefined}
        />
        <PermissionRules rules={[]} onRemove={async () => undefined} />
      </ScenarioPadding>
    ),
  },
  {
    id: 'GA-40',
    name: 'Worktree default switch row',
    width: 'chat',
    height: 200,
    render: () => (
      <ScenarioPadding>
        <WorktreeDefaultRow id="scenario-worktree-on" checked onChange={noop} />
        <WorktreeDefaultRow
          id="scenario-worktree-off"
          checked={false}
          onChange={noop}
        />
      </ScenarioPadding>
    ),
  },
  alias('GA-11a', 'GA-41', 'Prompt textarea with a selected skill'),
];
