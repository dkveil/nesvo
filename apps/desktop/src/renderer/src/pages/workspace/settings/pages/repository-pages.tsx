import { WorktreeRecipesSettings } from '@/widgets/worktree-recipes-settings';
import { WorktreeProviderSettings } from '@/widgets/settings/worktree-provider-settings';
import { CodeReviewSettings } from '@/widgets/code-review-settings';
import { TrackedRepositoriesSettings } from '@/widgets/tracked-repositories-settings';
import { GateRuleSettings } from '@/features/gate-rules/gate-rule-settings';
import { ProjectBrowserSetting } from '@/features/configuration/project-browser-setting';
import { desktopApi } from '../../use-sessions';
import type { ReactElement } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';
import type { Computer } from '@nesvo/contracts';

type CodeReviewPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  store: WorkspaceStore;
};

export function CodeReviewPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  store,
}: CodeReviewPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <CodeReviewSettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        statuses={store.providerStates(settingsHostId)}
        onRefreshProvider={provider =>
          void store.refreshProvider(provider, settingsHostId)
        }
        api={desktopApi(settingsHostId)}
      />
    </div>
  );
}

type WorktreeRecipesPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  store: WorkspaceStore;
  settingsComputer: Computer | undefined;
};

export function WorktreeRecipesPage({
  settingsComputerSelect,
  settingsHostId,
  store,
  settingsComputer,
}: WorktreeRecipesPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <WorktreeProviderSettings
        key={'worktree-provider:' + settingsHostId}
        hostId={settingsHostId}
        ready={
          store.hostReady(settingsHostId) &&
          !!settingsComputer?.capabilities.includes('custom-worktree-providers')
        }
      />
      <WorktreeRecipesSettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        api={desktopApi(settingsHostId)}
      />
    </div>
  );
}

type RepositoriesPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
};

export function RepositoriesPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
}: RepositoriesPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <TrackedRepositoriesSettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
        api={desktopApi(settingsHostId)}
      />
    </div>
  );
}

type WorkflowsPageProps = {
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
};

export function WorkflowsPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
}: WorkflowsPageProps) {
  return (
    <div className="space-y-4">
      {settingsComputerSelect}
      <GateRuleSettings
        key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
      />
      <ProjectBrowserSetting
        key={`browser:${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
        computer={settingsComputer}
      />
    </div>
  );
}
