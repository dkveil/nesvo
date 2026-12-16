import type { Meta, StoryObj } from '@storybook/react-vite';
import { App } from '@/app';
import { withScenario } from '../fake-preload';
import { PROVIDER_STATUSES, providerStatus } from '../fixtures/providers';
import { STATUS_SESSIONS } from '../fixtures/sessions';
import { chooseOption, clickButton, typeInto, waitForText } from '../play';

const meta = {
  title: 'New session',
  component: App,
  parameters: withScenario({ sessions: STATUS_SESSIONS }),
} satisfies Meta<typeof App>;

export default meta;

type Story = StoryObj<typeof meta>;

const modeStory = (
  name: string,
  provider: 'Claude Code' | 'Codex',
  mode: string,
): Story => ({
  name,
  play: async ({ canvasElement }) => {
    if (provider === 'Codex')
      await chooseOption(canvasElement, 'Provider', provider);
    await chooseOption(canvasElement, 'Mode', mode);
  },
});

export const DefaultClaude: Story = {
  name: 'Default: Claude Code (Plan)',
};

export const CodexSelected: Story = {
  name: 'Codex selected',
  play: async ({ canvasElement }) => {
    await chooseOption(canvasElement, 'Provider', 'Codex');
  },
};

export const NotInstalled: Story = {
  name: 'Provider not installed',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    providers: [
      providerStatus('claude', {
        state: 'not-installed',
        installed: false,
        version: null,
        signedIn: null,
        detail:
          'Install the Claude Code CLI, then sign in with claude auth login. Restart Nesvo Next if PATH changed.',
      }),
      providerStatus('codex'),
    ],
  }),
};

export const SignedOut: Story = {
  name: 'Provider signed out',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    providers: [
      providerStatus('claude', {
        state: 'signed-out',
        signedIn: false,
        detail:
          'Sign in with claude auth login, then refresh the provider status.',
      }),
      providerStatus('codex'),
    ],
  }),
};

export const CatalogError: Story = {
  name: 'Catalog error',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    providers: PROVIDER_STATUSES,
    catalogs: {
      claude: {
        code: 'provider_unavailable',
        message:
          'Claude Code did not report its models. Update the CLI and try again.',
      },
    },
  }),
};

export const ModelsLoading: Story = {
  name: 'Models loading',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    providers: 'pending',
  }),
};

export const InvalidFolder: Story = {
  name: 'Invalid folder after submit',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    failures: {
      'sessions.create': {
        code: 'invalid_folder',
        message:
          'The folder does not exist or cannot be read. Enter the absolute path of a readable folder.',
      },
    },
  }),
  play: async ({ canvasElement }) => {
    await typeInto(canvasElement, 'Message', 'Add a retry to the status check');
    await typeInto(canvasElement, 'Folder', 'C:\\dev\\missing-folder');
    await clickButton(canvasElement, 'Send message');
    await waitForText(
      canvasElement,
      'The folder does not exist or cannot be read. Enter the absolute path of a readable folder.',
    );
  },
};

export const FullAccessWarning: Story = {
  name: 'Full access selected with warning',
  parameters: withScenario({
    sessions: STATUS_SESSIONS,
    fullAccessEnabled: true,
  }),
  play: async ({ canvasElement }) => {
    await chooseOption(canvasElement, 'Mode', 'Full access');
    await clickButton(canvasElement, 'Use Full access');
  },
};

export const ClaudeSupervised = modeStory(
  'Mode description: Claude Code Supervised',
  'Claude Code',
  'Supervised',
);

export const ClaudeAcceptEdits = modeStory(
  'Mode description: Claude Code Accept edits',
  'Claude Code',
  'Accept edits',
);

export const ClaudeAuto = modeStory(
  'Mode description: Claude Code Auto',
  'Claude Code',
  'Auto',
);

export const CodexWorkspaceEdits = modeStory(
  'Mode description: Codex Workspace edits',
  'Codex',
  'Workspace edits',
);
