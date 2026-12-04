import type { DesktopApi } from '@nesvo/contracts';
import { RepositoryReviewDialog } from '@/features/new-thread/repository-review-dialog';
import type { Scenario } from '../scenario';
import { buildProviderStates } from '../fixtures/provider-states';
import {
  linkedCheckouts,
  repositoryFirstTrust,
  repositoryLongList,
  repositoryManagedReview,
  repositoryNeedingTrust,
  repositoryRawReview,
  repositoryRiskFlags,
  repositoryUnavailable,
} from '../fixtures/repository-review';
import {
  PROJECT_DIRECTORY,
  SECOND_PROJECT_DIRECTORY,
} from '../fixtures/sessions';
import { localComputer, sshComputer } from '../fixtures/computers';
import { stubApi } from '../fixtures/stub-api';
import { byLabel, press, waitFor } from '../scenario-play';
import { DialogHarness } from '../session-list/dialog-harness';
import { NewThreadHarness } from './new-thread-harness';

const pending = () => new Promise<never>(() => undefined);

const buttonWithText = (root: HTMLElement, text: string) =>
  waitFor(() =>
    [...root.ownerDocument.querySelectorAll('button')].find(
      button => button.textContent?.trim() === text,
    ),
  );

const pressLabel = (label: string) => async (root: HTMLElement) =>
  press(await waitFor(() => byLabel(root.ownerDocument, label)));

const pressAfterFolder = (text: string) => async (root: HTMLElement) => {
  await pressLabel('Folder')(root);
  press(await buttonWithText(root, text));
};

const cycleModeWithShiftTab = async (root: HTMLElement) => {
  const editor = await waitFor(() => root.querySelector('[role="textbox"]'));
  editor?.focus();
  editor?.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
};

const customWorktreeApi = (): Partial<DesktopApi> => ({
  customWorktreeProviders: async input =>
    input.action === 'attachments'
      ? { action: 'attachments', rows: linkedCheckouts, externalReason: null }
      : {
          action: 'effective',
          provider: {
            providerId: '5ce0aaaa-0000-4000-8000-000000000001',
            name: 'Team branches',
            kind: 'external',
            scope: { kind: 'computer' },
            fingerprint: 'a'.repeat(64),
          },
          branch: 'fix/TASK-123-login-validation',
          reason: null,
        },
});

const trustFailure = async () => {
  throw new Error(
    'Repository definitions changed. Review the current configuration.',
  );
};

const repositoryDialog = (
  list: ReturnType<typeof repositoryNeedingTrust>,
  trustRepositoryMcp: DesktopApi['trustRepositoryMcp'] = pending,
) => (
  <DialogHarness
    render={close => (
      <RepositoryReviewDialog
        api={stubApi({
          trustRepositoryMcp,
          listMcpServers: async () => list,
        })}
        hostId="local"
        target={{ provider: 'Claude Code', directory: PROJECT_DIRECTORY }}
        list={list}
        onOpenChange={open => {
          if (!open) close();
        }}
        onContinue={async () => undefined}
      />
    )}
  />
);

export const newSessionScreen: Scenario = {
  id: 'S01',
  name: 'New session screen on the only connected computer',
  width: 'chat',
  height: 640,
  render: context => <NewThreadHarness context={context} />,
};

export const newSessionModeMenu: Scenario = {
  id: 'S01a',
  name: 'New session mode menu',
  width: 'chat',
  height: 640,
  render: context => <NewThreadHarness context={context} />,
  play: pressLabel('Mode'),
};

export const newSessionModeCycled: Scenario = {
  id: 'S01b',
  name: 'Shift+Tab cycles the new session mode to Plan',
  width: 'chat',
  height: 640,
  render: context => (
    <NewThreadHarness
      context={context}
      setup={{ provider: 'Claude Code', model: 'sonnet', mode: 'accept-edits' }}
      draft="Fix the login form validation and add tests."
    />
  ),
  play: cycleModeWithShiftTab,
};

export const newSessionFolderPicker: Scenario = {
  id: 'S01c',
  name: 'Folder and worktree picker',
  width: 'chat',
  height: 720,
  render: context => <NewThreadHarness context={context} />,
  play: pressLabel('Folder'),
};

export const newSessionIsolatedFolder: Scenario = {
  id: 'S01e',
  name: 'Isolated folder chosen in the folder picker',
  width: 'chat',
  height: 640,
  render: context => <NewThreadHarness context={context} />,
  play: pressAfterFolder('Isolated'),
};

export const newSessionFolderDefault: Scenario = {
  id: 'S01g',
  name: 'Folder picker offering the default folder',
  width: 'chat',
  height: 640,
  render: context => (
    <NewThreadHarness
      context={context}
      setup={{ directory: PROJECT_DIRECTORY }}
      defaultFolders={{ local: SECOND_PROJECT_DIRECTORY }}
    />
  ),
  play: pressLabel('Folder'),
};

export const newSessionComputerPicker: Scenario = {
  id: 'S01d',
  name: 'Computer picker with two computers and the default browser state',
  width: 'chat',
  height: 640,
  render: context => (
    <NewThreadHarness
      context={context}
      computers={[localComputer(), sshComputer()]}
      setup={{ provider: 'Claude Code', model: 'sonnet' }}
    />
  ),
  play: pressLabel('Run on'),
};

export const newSessionOptions: Scenario = {
  id: 'S03',
  name: 'New session options: Plan, new worktree and branch name',
  width: 'chat',
  height: 820,
  render: context => (
    <NewThreadHarness
      context={context}
      setup={{
        provider: 'Claude Code',
        model: 'sonnet',
        mode: 'read-only',
        planFirst: true,
      }}
      draft="Fix the login form validation and add tests."
      hostApi={customWorktreeApi()}
    />
  ),
  play: pressAfterFolder('New worktree'),
};

export const rememberedSetup: Scenario = {
  id: 'S04',
  name: 'Remembered folder, provider and model',
  width: 'chat',
  height: 640,
  render: context => (
    <NewThreadHarness
      context={context}
      setup={{
        provider: 'Claude Code',
        model: 'opus',
        effort: 'high',
        mode: 'accept-edits',
        directory: SECOND_PROJECT_DIRECTORY,
      }}
      defaultFolders={{ local: SECOND_PROJECT_DIRECTORY }}
    />
  ),
};

const pressText = (text: string) => async (root: HTMLElement) =>
  press(await buttonWithText(root, text));

const closeRawDefinitions = async (root: HTMLElement) => {
  const sources = await waitFor(() =>
    byLabel(root.ownerDocument, 'Source files'),
  );
  press(
    sources
      ?.closest('[role="dialog"]')
      ?.querySelector('[data-slot="dialog-close"]') ?? null,
  );
};

export const repositoryTrustBeforeStart: Scenario = {
  id: 'S05',
  name: 'Repository review: changed definitions before start',
  overlay: true,
  render: () => repositoryDialog(repositoryNeedingTrust()),
};

export const repositoryReviewScenarios: Scenario[] = [
  {
    id: 'S05a',
    name: 'Repository review: first trust',
    overlay: true,
    render: () => repositoryDialog(repositoryFirstTrust()),
  },
  {
    id: 'S05b',
    name: 'Repository review: risk flags wait for the raw definition',
    overlay: true,
    render: () => repositoryDialog(repositoryRiskFlags()),
  },
  {
    id: 'S05c',
    name: 'Repository review: raw definition reviewed',
    overlay: true,
    render: () => repositoryDialog(repositoryRawReview()),
    play: async root => {
      await pressText('Review the raw definition')(root);
      await closeRawDefinitions(root);
    },
  },
  {
    id: 'S05d',
    name: 'Repository review: long list of definitions',
    overlay: true,
    render: () => repositoryDialog(repositoryLongList()),
  },
  {
    id: 'S05e',
    name: 'Repository review: narrow window',
    overlay: true,
    viewport: 'narrow',
    render: () => repositoryDialog(repositoryRiskFlags()),
  },
  {
    id: 'S05f',
    name: 'Repository review: verified remote, approvals and an issue',
    overlay: true,
    render: () => repositoryDialog(repositoryManagedReview()),
  },
  {
    id: 'S05g',
    name: 'Repository review: configuration paused',
    overlay: true,
    render: () => repositoryDialog(repositoryUnavailable()),
  },
  {
    id: 'S05h',
    name: 'Repository review: trust in progress',
    overlay: true,
    render: () => repositoryDialog(repositoryNeedingTrust()),
    play: pressText('Trust this repository'),
  },
  {
    id: 'S05i',
    name: 'Repository review: trust failed',
    overlay: true,
    render: () => repositoryDialog(repositoryNeedingTrust(), trustFailure),
    play: pressText('Trust this repository'),
  },
];

export const providerNotReady: Scenario = {
  id: 'S06',
  name: 'Startup error when the provider is not ready',
  width: 'chat',
  height: 640,
  render: context => (
    <NewThreadHarness
      context={context}
      draft="Summarise the open pull requests."
      statuses={buildProviderStates(context.clock, {
        Codex: {
          loading: false,
          error: 'codex exited with code 1: Not logged in.',
          status: null,
        },
      })}
    />
  ),
};

export const repositoryRawDefinitions: Scenario = {
  id: 'GA-15',
  name: 'Repository review: raw definitions',
  overlay: true,
  render: () => repositoryDialog(repositoryRawReview()),
  play: async root => press(await buttonWithText(root, 'View raw definitions')),
};

export const attachExistingWorktree: Scenario = {
  id: 'GA-35',
  name: 'Existing worktree in the folder picker',
  width: 'chat',
  height: 820,
  render: context => (
    <NewThreadHarness context={context} hostApi={customWorktreeApi()} />
  ),
  play: pressAfterFolder('Existing worktree'),
};
