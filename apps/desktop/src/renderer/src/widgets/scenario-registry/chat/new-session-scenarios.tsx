import { AttachWorktreePicker } from '@/features/new-thread/attach-worktree';
import { RepositoryReviewDialog } from '@/features/new-thread/repository-review-dialog';
import type { RenderedScenario } from '../scenario';
import { buildProviderStates } from '../fixtures/provider-states';
import {
  linkedCheckouts,
  repositoryNeedingTrust,
  repositoryRawReview,
} from '../fixtures/repository-review';
import {
  PROJECT_DIRECTORY,
  SECOND_PROJECT_DIRECTORY,
} from '../fixtures/sessions';
import { stubApi } from '../fixtures/stub-api';
import { press, waitFor } from '../scenario-play';
import { ScenarioPadding } from '../scenario-padding';
import { DialogHarness } from '../session-list/dialog-harness';
import { NewThreadHarness } from './new-thread-harness';

const noop = () => undefined;
const pending = () => new Promise<never>(() => undefined);

const buttonWithText = (root: HTMLElement, text: string) =>
  waitFor(() =>
    [...root.ownerDocument.querySelectorAll('button')].find(
      button => button.textContent?.trim() === text,
    ),
  );

const pressChips = (labels: string[]) => async (root: HTMLElement) => {
  for (const label of labels) press(await buttonWithText(root, label));
};

const repositoryDialog = (list: ReturnType<typeof repositoryNeedingTrust>) => (
  <DialogHarness
    render={close => (
      <RepositoryReviewDialog
        api={stubApi({
          trustRepositoryMcp: pending,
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

export const newSessionScreen: RenderedScenario = {
  id: 'S01',
  name: 'New session screen with pickers',
  width: 'chat',
  height: 640,
  render: context => <NewThreadHarness context={context} />,
};

export const newSessionOptions: RenderedScenario = {
  id: 'S03',
  name: 'New session options: worktree, plan first, browser, task fields',
  width: 'chat',
  height: 720,
  render: context => (
    <NewThreadHarness
      context={context}
      draft="Fix the login form validation and add tests."
    />
  ),
  play: pressChips(['Worktree', 'Plan first', 'Browser']),
};

export const rememberedSetup: RenderedScenario = {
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

export const repositoryTrustBeforeStart: RenderedScenario = {
  id: 'S05',
  name: 'Repository trust and MCP review before start',
  overlay: true,
  render: () => repositoryDialog(repositoryNeedingTrust()),
};

export const providerNotReady: RenderedScenario = {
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

export const repositoryRawDefinitions: RenderedScenario = {
  id: 'GA-15',
  name: 'Repository review: changed, new, raw definitions',
  overlay: true,
  render: () => repositoryDialog(repositoryRawReview()),
  play: async root => press(await buttonWithText(root, 'View raw definitions')),
};

export const attachExistingWorktree: RenderedScenario = {
  id: 'GA-35',
  name: 'Attach an existing worktree',
  overlay: true,
  render: () => (
    <ScenarioPadding>
      <AttachWorktreePicker
        api={stubApi({
          customWorktreeProviders: async () => ({
            action: 'attachments',
            rows: linkedCheckouts,
            externalReason: null,
          }),
        })}
        hostId="local"
        directory={PROJECT_DIRECTORY}
        onAdopt={noop}
        onView={noop}
      />
    </ScenarioPadding>
  ),
  play: async root =>
    press(await buttonWithText(root, 'Attach existing worktree')),
};
