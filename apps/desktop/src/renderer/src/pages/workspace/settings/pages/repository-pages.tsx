import { WorktreeRecipesSettings } from '@/widgets/worktree-recipes-settings';
import { WorktreeProviderSettings } from '@/widgets/settings/worktree-provider-settings';
import { CodeReviewSettings } from '@/widgets/code-review-settings';
import { TrackedRepositoriesSettings } from '@/widgets/tracked-repositories-settings';
import { GateRuleSettings } from '@/features/gate-rules/gate-rule-settings';
import { ProjectBrowserSetting } from '@/features/configuration/project-browser-setting';
import { desktopApi } from '../../model/use-sessions';
import type { SettingsPageInputs } from '@/pages/workspace/settings/settings-page-inputs';

export function renderCodeReviewPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  store,
}: SettingsPageInputs) {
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

export function renderWorktreeRecipesPage({
  settingsComputerSelect,
  settingsHostId,
  store,
  settingsComputer,
}: SettingsPageInputs) {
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

export function renderRepositoriesPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
}: SettingsPageInputs) {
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

export function renderWorkflowsPage({
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
}: SettingsPageInputs) {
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
