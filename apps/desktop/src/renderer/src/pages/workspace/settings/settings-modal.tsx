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
import { desktopApi, type useSessions } from '../use-sessions';
import type { useScheduledJobs } from '../use-scheduled-jobs';
import type { SettingsAuthorityReview } from '@/features/configuration/authority-review';
import type { useProviderProfiles } from '../use-provider-profiles';
import type { Computer } from '@nesvo/contracts';
import {
  GeneralPage,
  AppearancePage,
  ShortcutsPage,
  NotificationsPage,
  SharingPage,
  DataPage,
  AboutPage,
} from './pages/general-pages';
import {
  DefaultsPage,
  AutonomyPage,
  PermissionsPage,
} from './pages/access-pages';
import {
  CodeReviewPage,
  WorktreeRecipesPage,
  RepositoriesPage,
  WorkflowsPage,
} from './pages/repository-pages';
import { ImportPage, SessionControlPage } from './pages/session-pages';
import {
  ComputersPage,
  PhonePage,
  DevicesPage,
  YourSetupPage,
  ChangeHistoryPage,
  InboxRulesPage,
  LessonsPage,
  McpPage,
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
  store: ReturnType<typeof useSessions>;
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
  automations: ReturnType<typeof useScheduledJobs>;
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
        {(page, onBusyChange) =>
          page === 'general' ? (
            <GeneralPage
              connection={connection}
              selectedComputer={selectedComputer}
              selectedHostId={selectedHostId}
              store={store}
            />
          ) : page === 'appearance' ? (
            <AppearancePage />
          ) : page === 'shortcuts' ? (
            <ShortcutsPage />
          ) : page === 'defaults' ? (
            <DefaultsPage
              settingsComputerSelect={settingsComputerSelect}
              store={store}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
              profilesFor={profilesFor}
              defaultFolders={defaultFolders}
            />
          ) : page === 'autonomy' ? (
            <AutonomyPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              computerAutonomy={computerAutonomy}
              settingsComputer={settingsComputer}
              store={store}
              automations={automations}
              setSettingsPage={setSettingsPage}
              sidebarProps={sidebarProps}
            />
          ) : page === 'permissions' ? (
            <PermissionsPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              supportsAutonomy={supportsAutonomy}
              selectedHostId={selectedHostId}
              autonomy={autonomy}
              store={store}
              settingsComputer={settingsComputer}
              setSettingsPage={setSettingsPage}
              profilesFor={profilesFor}
            />
          ) : page === 'notifications' ? (
            <NotificationsPage />
          ) : page === 'code-review' ? (
            <CodeReviewPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
              store={store}
            />
          ) : page === 'sharing' ? (
            <SharingPage />
          ) : page === 'import' ? (
            <ImportPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
            />
          ) : page === 'data' ? (
            <DataPage store={store} />
          ) : page === 'about' ? (
            <AboutPage
              store={store}
              setSettingsPage={setSettingsPage}
              guardEditor={guardEditor}
              onOpenOnboarding={onOpenOnboarding}
            />
          ) : page === 'computers' ? (
            <ComputersPage
              authoritySettings={authoritySettings}
              store={store}
              defaultFolders={defaultFolders}
              onBusyChange={onBusyChange}
            />
          ) : page === 'phone' ? (
            <PhonePage authoritySettings={authoritySettings} />
          ) : page === 'devices' ? (
            <DevicesPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
              authoritySettings={authoritySettings}
            />
          ) : page === 'your-setup' ? (
            <YourSetupPage
              settingsComputerSelect={settingsComputerSelect}
              settingsComputer={settingsComputer}
              settingsHostId={settingsHostId}
              editProfileRouting={editProfileRouting}
              store={store}
              setupReviewDirectory={setupReviewDirectory}
              setSettingsPage={setSettingsPage}
            />
          ) : page === 'change-history' ? (
            <ChangeHistoryPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
              setSettingsPage={setSettingsPage}
              select={select}
            />
          ) : page === 'worktree-recipes' ? (
            <WorktreeRecipesPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              store={store}
              settingsComputer={settingsComputer}
            />
          ) : page === 'repositories' ? (
            <RepositoriesPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
            />
          ) : page === 'inbox-rules' ? (
            <InboxRulesPage
              settingsComputerSelect={settingsComputerSelect}
              setSettingsPage={setSettingsPage}
              setEditProfileRouting={setEditProfileRouting}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
              store={store}
              defaultFolders={defaultFolders}
            />
          ) : page === 'session-control' ? (
            <SessionControlPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
              store={store}
            />
          ) : page === 'workflows' ? (
            <WorkflowsPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
            />
          ) : page === 'lessons' ? (
            <LessonsPage
              settingsComputerSelect={settingsComputerSelect}
              setSettingsPage={setSettingsPage}
              select={select}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
              store={store}
            />
          ) : page === 'mcp' ? (
            <McpPage
              settingsComputerSelect={settingsComputerSelect}
              settingsHostId={settingsHostId}
              settingsComputer={settingsComputer}
              profileCatalog={profileCatalog}
              setSettingsPage={setSettingsPage}
            />
          ) : page === 'features' ? (
            <FeaturesSettings />
          ) : page === 'components' ? (
            ComponentCatalog && (
              <Suspense fallback={null}>
                <ComponentCatalog />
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
          )
        }
      </Settings>
    )
  );
}

const ComponentCatalog = import.meta.env.DEV
  ? lazy(() => import('@/widgets/component-catalog'))
  : null;
