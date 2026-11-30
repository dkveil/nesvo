import { CodeCommentForm } from '@/features/diff-viewer/code-comment-form';
import { PullRequestCard } from '@/features/session-pull-request/pull-request-card';
import { SessionPullRequest } from '@/features/session-pull-request';
import ReviewDiff from '@/widgets/review-diff';
import SessionChangesPanel from '@/widgets/session-changes';
import WorkspaceFiles from '@/widgets/workspace-files';
import { blocked, type Scenario, type ScenarioContext } from '../scenario';
import { buildReview } from '../fixtures/reviews';
import { stubApi, type StubBehaviour } from '../fixtures/stub-api';
import { waitFor, query } from '../scenario-play';
import {
  chatFactory,
  completedConversation,
  LOGIN_PROMPT,
} from './chat-sessions';
import { conversationScenario } from './conversation-scenario';
import { CodeCommentHarness } from './code-comment-harness';
import { ReviewsHarness } from './reviews-harness';

const noop = () => undefined;

const agentComments = {
  title: 'Fix login form validation',
  blockedReason: '',
  preferred: true,
  add: () => true,
};

const reviewOf = (
  context: ScenarioContext,
  namespace: number,
  diff?: Parameters<typeof buildReview>[2],
) => {
  const factory = chatFactory(context, namespace);
  return buildReview(factory, completedConversation(factory), diff);
};

const changesPanel = (namespace: number, behaviour: StubBehaviour) => ({
  render: (context: ScenarioContext) => (
    <SessionChangesPanel
      session={completedConversation(chatFactory(context, namespace))}
      api={stubApi({}, behaviour)}
      agentComments={agentComments}
      onClose={noop}
    />
  ),
});

const filesPanel = (namespace: number, behaviour: StubBehaviour) => ({
  render: (context: ScenarioContext) => (
    <WorkspaceFiles
      session={completedConversation(chatFactory(context, namespace))}
      api={stubApi({}, behaviour)}
      onSavedDiff={noop}
      onClose={noop}
    />
  ),
});

const pullRequest = { repository: 'atlas/atlas-web', number: 482 };

export const reviewScenarios: Scenario[] = [
  {
    id: 'RV1',
    name: 'Saved results: pending, corrections, rejected, superseded',
    width: 'chat',
    render: context => <ReviewsHarness context={context} variant="versions" />,
  },
  {
    id: 'RV2',
    name: 'Saved diff unavailable or not applicable',
    width: 'chat',
    render: context => (
      <ReviewsHarness context={context} variant="diff-states" />
    ),
  },
  {
    id: 'RV3a',
    name: 'Saved diff panel with files',
    width: 'wide',
    render: context => (
      <ReviewDiff
        review={reviewOf(context, 1001)}
        onSelectPath={noop}
        onClose={noop}
        onFiles={noop}
        agentComments={agentComments}
      />
    ),
  },
  {
    id: 'RV3b',
    name: 'Saved diff panel without a complete diff',
    width: 'wide',
    render: context => (
      <ReviewDiff
        review={reviewOf(context, 1002, {
          diff: {
            status: 'unavailable',
            detail: 'The worktree was removed before the diff was saved.',
            patch: '',
            files: [{ path: 'src/login/login-form.tsx', kind: 'modified' }],
            fingerprint: null,
          },
        })}
        onSelectPath={noop}
        onClose={noop}
        onFiles={noop}
        agentComments={agentComments}
      />
    ),
  },
  {
    id: 'RV4a',
    name: 'Live changes panel loading',
    width: 'wide',
    ...changesPanel(1003, 'pending'),
  },
  {
    id: 'RV4b',
    name: 'Live changes panel error',
    width: 'wide',
    ...changesPanel(1004, 'reject'),
  },
  {
    id: 'RV5a',
    name: 'File explorer loading',
    width: 'wide',
    ...filesPanel(1005, 'pending'),
  },
  {
    id: 'RV5b',
    name: 'File explorer error',
    width: 'wide',
    ...filesPanel(1006, 'reject'),
  },
  {
    id: 'RV6a',
    name: 'Pull request chip in the session header',
    width: 'chat',
    height: 200,
    render: context => {
      const session = completedConversation(chatFactory(context, 1007), {
        pullRequest,
      });
      return (
        <div className="flex p-4">
          <SessionPullRequest
            session={session}
            unavailableReason=""
            api={stubApi()}
            triggerSize={32}
            onOpen={noop}
            onLinked={noop}
          />
        </div>
      );
    },
  },
  {
    id: 'RV6b',
    name: 'Pull request card loading and unavailable',
    width: 'panel',
    height: 360,
    render: () => (
      <div className="space-y-4 p-4">
        <PullRequestCard
          hostId="local"
          reference={pullRequest}
          api={stubApi()}
          unavailableReason=""
          onReview={noop}
          onOpen={noop}
        />
        <PullRequestCard
          hostId="local"
          reference={pullRequest}
          api={null}
          unavailableReason="Sign in to GitHub on this computer to read pull requests."
          onReview={noop}
          onOpen={noop}
        />
      </div>
    ),
  },
  {
    id: 'CC1',
    name: 'Comment draft on a diff line',
    width: 'chat',
    height: 280,
    render: () => (
      <div className="p-4">
        <CodeCommentForm
          location="login-form.tsx:41–42"
          value="Use the shared Field component here."
          targets={[
            { value: 'agent', label: 'Agent', blockedReason: '' },
            { value: 'review', label: 'Review', blockedReason: '' },
          ]}
          target="agent"
          onChange={noop}
          onTargetChange={noop}
          onSubmit={noop}
          onCancel={noop}
        />
      </div>
    ),
  },
  {
    id: 'CC2',
    name: 'Code comment tokens in the composer',
    width: 'chat',
    render: context => <CodeCommentHarness context={context} />,
  },
  {
    id: 'CC3',
    name: 'Comment destination: agent or review, review blocked',
    width: 'chat',
    height: 280,
    render: () => (
      <div className="p-4">
        <CodeCommentForm
          location="use-login.ts:12"
          value=""
          targets={[
            { value: 'agent', label: 'Agent', blockedReason: '' },
            {
              value: 'review',
              label: 'Review',
              blockedReason: 'Open a pull request to comment on its review.',
            },
          ]}
          target="review"
          onChange={noop}
          onTargetChange={noop}
          onSubmit={noop}
          onCancel={noop}
        />
      </div>
    ),
  },
];

export const emptyScenarios: Scenario[] = [
  blocked(
    'S01',
    'New session screen with pickers',
    'NewThread calls window.nesvo while it renders: custom worktree providers (features/new-thread/index.tsx:586), MCP servers (:635), the workspace file search (:410) and repository trust (:289). Split a NewThreadForm that takes these as props.',
  ),
  conversationScenario(
    'S02',
    'Existing session with no messages',
    1101,
    factory => ({
      session: factory.session({
        title: 'New session',
        status: 'ready',
        messages: [],
        messageCount: 0,
        runId: null,
        providerInitialized: false,
        providerSessionId: null,
      }),
    }),
  ),
  blocked(
    'S03',
    'New session options: worktree, plan first, browser, task fields',
    'Rendered by NewThread (features/new-thread/index.tsx:150), blocked by the same host calls as S01 (:289, :586, :635).',
  ),
  blocked(
    'S04',
    'Remembered folder, provider and model',
    'Rendered by NewThread (features/new-thread/index.tsx:150), blocked by the same host calls as S01 (:289, :586, :635); the remembered values come from localStorage in the Workspace page.',
  ),
  blocked(
    'S05',
    'Repository trust and MCP review before start',
    'RepositoryReviewDialog calls window.nesvo.trustRepositoryMcp and listMcpServers (features/new-thread/repository-review-dialog.tsx:42, :54, :87). Inject them as callbacks.',
  ),
  blocked(
    'S06',
    'Startup error when the provider is not ready',
    'Rendered by NewThread (features/new-thread/index.tsx:150), blocked by the same host calls as S01 (:289, :586, :635).',
  ),
  conversationScenario(
    'S07',
    'Claude Code will fork on the next message',
    1102,
    factory => ({
      session: factory.session({
        title: 'Fork of Fix login form validation',
        provider: 'Claude Code',
        model: 'sonnet',
        status: 'ready',
        messages: [],
        messageCount: 0,
        runId: null,
        pendingClaudeFork: factory.id(),
      }),
    }),
  ),
  conversationScenario(
    'S08',
    'Local commands: /clear, /model, /compact',
    1103,
    factory => ({
      session: completedConversation(factory, {
        provider: 'Claude Code',
        model: 'sonnet',
      }),
      draft: '/c',
      nativeCommands: true,
    }),
    {
      play: async root => {
        (await waitFor(() => query(root, '[role="textbox"]')))?.focus();
      },
    },
  ),
  conversationScenario('S09', 'Imported conversation', 1104, factory => {
    const runId = factory.runId();
    return {
      session: completedConversation(factory, {}, [
        factory.operator(LOGIN_PROMPT, { runId, origin: 'imported' }),
        factory.agent('Fixed in the imported thread.', {
          runId,
          origin: 'imported',
        }),
        ...factory.exchange('Add a test.', 'Added.', { minutesAgo: 2 }),
      ]),
    };
  }),
];
