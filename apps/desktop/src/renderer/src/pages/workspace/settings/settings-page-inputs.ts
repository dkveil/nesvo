import type { useDefaultSessionFolders } from '@/features/default-session-folder';
import type { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import type { useClaudeAutonomy } from '@/features/session-mode/use-claude-autonomy';
import type { SessionSidebar } from '@/widgets/session-sidebar';
import type { SettingsPage } from '@/widgets/settings';
import type { SettingsAuthorityReview } from '@/features/configuration/authority-review';
import type { useProviderProfiles } from '../model/use-provider-profiles';
import type {
  Dispatch,
  SetStateAction,
  ReactElement,
  ComponentProps,
} from 'react';
import type {
  WorkspaceStore,
  WorkspaceAutomations,
} from '@/pages/workspace/model/types';
import type { Computer } from '@nesvo/contracts';

export type SettingsPageInputs = {
  connection: 'connecting' | 'ready' | 'unavailable';
  selectedComputer: Computer | undefined;
  selectedHostId: string;
  store: WorkspaceStore;
  setSettingsPage: Dispatch<SetStateAction<SettingsPage | null>>;
  guardEditor: (proceed: () => void) => void;
  onOpenOnboarding: () => void;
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
  authoritySettings: SettingsAuthorityReview | null;
  onBusyChange: (busy: boolean) => void;
  editProfileRouting: boolean;
  setupReviewDirectory: string | undefined;
  select: (id: string, targetId?: string) => void;
  setEditProfileRouting: Dispatch<SetStateAction<boolean>>;
  profileCatalog: ReturnType<typeof useProviderProfiles>;
};
