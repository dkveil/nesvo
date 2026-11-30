import {
  lazy,
  Suspense,
  type Dispatch,
  type SetStateAction,
  type RefObject,
  type ReactElement,
  type ComponentProps,
} from 'react';
import type { useDefaultSessionFolders } from '@/features/default-session-folder';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import type { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import type { SessionSidebar } from '@/widgets/session-sidebar';
import { ProviderProfileSettings } from '@/widgets/provider-rail/provider-profile-settings';
import {
  FeaturesSettings,
  Settings,
  type SettingsPage,
} from '@/widgets/settings';
import { desktopApi } from '../model/use-sessions';
import type { SettingsAuthorityReview } from '@/features/configuration/authority-review';
import type { useProviderProfiles } from '../model/use-provider-profiles';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';
import type { Computer } from '@nesvo/contracts';
import type { SettingsPageInputs } from '@/pages/workspace/settings/settings-page-inputs';
import {
  renderGeneralPage,
  renderAppearancePage,
  renderShortcutsPage,
  renderNotificationsPage,
  renderSharingPage,
  renderDataPage,
  renderAboutPage,
} from './pages/general-pages';
import {
  renderDefaultsPage,
  renderAutonomyPage,
  renderPermissionsPage,
} from './pages/access-pages';
import {
  renderCodeReviewPage,
  renderWorktreeRecipesPage,
  renderRepositoriesPage,
  renderWorkflowsPage,
} from './pages/repository-pages';
import {
  renderImportPage,
  renderSessionControlPage,
} from './pages/session-pages';
import {
  renderComputersPage,
  renderPhonePage,
  renderDevicesPage,
  renderYourSetupPage,
  renderChangeHistoryPage,
  renderInboxRulesPage,
  renderLessonsPage,
  renderMcpPage,
} from './pages/integration-pages';

type SettingsModalProps = {
  settingsPage: SettingsPage | null;
  setAuthoritySettings: Dispatch<
    SetStateAction<SettingsAuthorityReview | null>
  >;
  setEditProfileRouting: Dispatch<SetStateAction<boolean>>;
  setSetupReviewDirectory: Dispatch<SetStateAction<string | undefined>>;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  navigationToggle: RefObject<HTMLButtonElement | null>;
  connection: 'connecting' | 'ready' | 'unavailable';
  selectedComputer: Computer | undefined;
  selectedHostId: string;
  store: WorkspaceStore;
  settingsComputerSelect: ReactElement;
  settingsHostId: string;
  settingsComputer: Computer | undefined;
  profilesFor: (hostId: string) => {
    provider: 'Claude Code' | 'Codex';
    label: string;
    configDirectory: string;
    id: string;
  }[];
  defaultFolders: ReturnType<typeof useDefaultSessionFolders>;
  computerAutonomy: ReturnType<typeof useComputerAutonomy>;
  automations: WorkspaceAutomations;
  sidebarProps: Pick<ComponentProps<typeof SessionSidebar>, 'onInbox'>;
  supportsAutonomy: (hostId: string) => boolean;
  autonomy: ReturnType<typeof useClaudeAutonomy>;
  guardEditor: (proceed: () => void) => void;
  onOpenOnboarding: () => void;
  authoritySettings: SettingsAuthorityReview | null;
  editProfileRouting: boolean;
  setupReviewDirectory: string | undefined;
  select: (id: string, targetId?: string) => void;
  profileCatalog: ReturnType<typeof useProviderProfiles>;
};

export function SettingsModal({
  settingsPage,
  setAuthoritySettings,
  setEditProfileRouting,
  setSetupReviewDirectory,
  setSettingsPage,
  navigationToggle,
  connection,
  selectedComputer,
  selectedHostId,
  store,
  settingsComputerSelect,
  settingsHostId,
  settingsComputer,
  profilesFor,
  defaultFolders,
  computerAutonomy,
  automations,
  sidebarProps,
  supportsAutonomy,
  autonomy,
  guardEditor,
  onOpenOnboarding,
  authoritySettings,
  editProfileRouting,
  setupReviewDirectory,
  select,
  profileCatalog,
}: SettingsModalProps) {
  return (
    settingsPage && (
      <Settings
        page={settingsPage}
        onPageChange={page => {
          setAuthoritySettings(null);
          setEditProfileRouting(false);
          setSetupReviewDirectory(undefined);
          setSettingsPage(page);
        }}
        fallbackFocus={navigationToggle}
        multipleComputers={store.computers.length > 1}
        onOpenChange={open => {
          if (!open) {
            setAuthoritySettings(null);
            setEditProfileRouting(false);
            setSetupReviewDirectory(undefined);
            setSettingsPage(null);
          }
        }}
      >
        {(page, onBusyChange) => {
          const pageInputs: SettingsPageInputs = {
            connection,
            selectedComputer,
            selectedHostId,
            store,
            setSettingsPage,
            guardEditor,
            onOpenOnboarding,
            settingsComputerSelect,
            settingsHostId,
            settingsComputer,
            profilesFor,
            defaultFolders,
            computerAutonomy,
            automations,
            sidebarProps,
            supportsAutonomy,
            autonomy,
            authoritySettings,
            editProfileRouting,
            setupReviewDirectory,
            select,
            setEditProfileRouting,
            profileCatalog,
            onBusyChange,
          };
          return page === 'general' ? (
            renderGeneralPage(pageInputs)
          ) : page === 'appearance' ? (
            renderAppearancePage()
          ) : page === 'shortcuts' ? (
            renderShortcutsPage()
          ) : page === 'defaults' ? (
            renderDefaultsPage(pageInputs)
          ) : page === 'autonomy' ? (
            renderAutonomyPage(pageInputs)
          ) : page === 'permissions' ? (
            renderPermissionsPage(pageInputs)
          ) : page === 'notifications' ? (
            renderNotificationsPage()
          ) : page === 'code-review' ? (
            renderCodeReviewPage(pageInputs)
          ) : page === 'sharing' ? (
            renderSharingPage()
          ) : page === 'import' ? (
            renderImportPage(pageInputs)
          ) : page === 'data' ? (
            renderDataPage(pageInputs)
          ) : page === 'about' ? (
            renderAboutPage(pageInputs)
          ) : page === 'computers' ? (
            renderComputersPage(pageInputs)
          ) : page === 'phone' ? (
            renderPhonePage(pageInputs)
          ) : page === 'devices' ? (
            renderDevicesPage(pageInputs)
          ) : page === 'your-setup' ? (
            renderYourSetupPage(pageInputs)
          ) : page === 'change-history' ? (
            renderChangeHistoryPage(pageInputs)
          ) : page === 'worktree-recipes' ? (
            renderWorktreeRecipesPage(pageInputs)
          ) : page === 'repositories' ? (
            renderRepositoriesPage(pageInputs)
          ) : page === 'inbox-rules' ? (
            renderInboxRulesPage(pageInputs)
          ) : page === 'session-control' ? (
            renderSessionControlPage(pageInputs)
          ) : page === 'workflows' ? (
            renderWorkflowsPage(pageInputs)
          ) : page === 'lessons' ? (
            renderLessonsPage(pageInputs)
          ) : page === 'mcp' ? (
            renderMcpPage(pageInputs)
          ) : page === 'features' ? (
            <FeaturesSettings />
          ) : page === 'components' ? (
            ComponentCatalog && (
              <Suspense fallback={null}>
                <ComponentCatalog />
              </Suspense>
            )
          ) : page === 'scenarios' ? (
            ScenarioGallery && (
              <Suspense fallback={null}>
                <ScenarioGallery />
              </Suspense>
            )
          ) : (
            <div className="space-y-4">
              {settingsComputerSelect}
              <ProviderProfileSettings
                key={`${settingsHostId}:${settingsComputer?.instanceId ?? ''}`}
                computer={settingsComputer}
                profiles={profileCatalog.catalogs[settingsHostId]?.profiles}
                catalogError={profileCatalog.catalogs[settingsHostId]?.error}
                api={desktopApi(settingsHostId)}
                onChange={profiles =>
                  profileCatalog.update(settingsHostId, profiles)
                }
              />
            </div>
          );
        }}
      </Settings>
    )
  );
}

const ComponentCatalog = import.meta.env.DEV
  ? lazy(() => import('@/widgets/component-catalog'))
  : null;

const ScenarioGallery = import.meta.env.DEV
  ? lazy(() => import('@/widgets/scenario-gallery'))
  : null;
