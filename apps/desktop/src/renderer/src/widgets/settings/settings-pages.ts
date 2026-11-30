import type { FeatureAreaId } from '@nesvo/contracts';
import {
  Bell,
  Blocks,
  Database,
  FlaskConical,
  GalleryVerticalEnd,
  KeyRound,
  FolderGit2,
  GitFork,
  History,
  Import,
  Inbox,
  Info,
  Keyboard,
  Lightbulb,
  Monitor,
  Network,
  Palette,
  Plug,
  ScanSearch,
  Settings2,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  UserRound,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export type SettingsPage =
  | 'general'
  | 'appearance'
  | 'shortcuts'
  | 'defaults'
  | 'autonomy'
  | 'permissions'
  | 'worktree-recipes'
  | 'notifications'
  | 'code-review'
  | 'session-control'
  | 'lessons'
  | 'inbox-rules'
  | 'workflows'
  | 'computers'
  | 'devices'
  | 'change-history'
  | 'your-setup'
  | 'phone'
  | 'repositories'
  | 'sharing'
  | 'account'
  | 'mcp'
  | 'data'
  | 'import'
  | 'about'
  | 'features'
  | 'components'
  | 'scenarios';

type SettingsPageEntry = {
  id: SettingsPage;
  area: FeatureAreaId;
  label: string;
  icon: LucideIcon;
  group: string;
  keywords: string;
  wide?: boolean;
};

export const settingsPages: SettingsPageEntry[] = [
  {
    id: 'general',
    area: 'basic-settings',
    label: 'General',
    icon: Settings2,
    group: '',
    keywords:
      'connection host providers claude codex status sign in refresh running apps ports',
  },
  {
    id: 'appearance',
    area: 'basic-settings',
    label: 'Appearance',
    icon: Palette,
    group: '',
    keywords: 'color scheme theme light dark system',
  },
  {
    id: 'shortcuts',
    area: 'basic-settings',
    label: 'Keyboard shortcuts',
    icon: Keyboard,
    group: '',
    keywords: 'keys hotkeys bindings palette navigation',
  },
  {
    id: 'defaults',
    area: 'basic-settings',
    label: 'Defaults',
    icon: SlidersHorizontal,
    group: '',
    keywords: 'new session provider model permission mode folder worktree',
  },
  {
    id: 'autonomy',
    area: 'autonomy-permissions',
    label: 'Autonomy',
    icon: Zap,
    group: '',
    keywords:
      'autonomy level ask auto full approvals decisions automatic override category inbox',
  },
  {
    id: 'permissions',
    area: 'autonomy-permissions',
    label: 'Permissions',
    icon: ShieldCheck,
    group: '',
    keywords: 'allow rules Claude Codex full access session project',
  },
  {
    id: 'worktree-recipes',
    area: 'worktree-providers',
    label: 'Worktrees',
    icon: GitFork,
    group: '',
    keywords:
      'worktree recipe setup command copy files env ports tag temporary cleanup repository',
  },
  {
    id: 'notifications',
    area: 'basic-settings',
    label: 'Notifications',
    icon: Bell,
    group: '',
    keywords: 'desktop alerts approvals finished runs test',
  },
  {
    id: 'mcp',
    area: 'mcp-integrations',
    label: 'MCP',
    icon: Plug,
    group: '',
    keywords:
      'servers tools provider profile authorize login OAuth reconnect sign out',
  },
  {
    id: 'code-review',
    area: 'pull-requests',
    label: 'Code review',
    icon: ScanSearch,
    group: '',
    keywords:
      'pull request reviewer agent profiles conventions rules findings github',
  },
  {
    id: 'session-control',
    area: 'subsessions',
    label: 'Session control',
    icon: Network,
    group: '',
    keywords:
      'coordinator orchestrator agents child sessions tools policy plans worktrees modes',
  },
  {
    id: 'workflows',
    area: 'workflows',
    label: 'Workflows',
    icon: Blocks,
    group: '',
    keywords:
      'gate rules learning propose fix reject verification browser project repository',
  },
  {
    id: 'lessons',
    area: 'lessons-gate-rules',
    label: 'Lessons',
    icon: Lightbulb,
    group: '',
    keywords:
      'learning incidents insights rules review date proposals daily cost norm retire',
  },
  {
    id: 'inbox-rules',
    area: 'external-messages',
    label: 'Inbox rules',
    icon: Inbox,
    group: '',
    keywords:
      'inbox rules hold notify ask before push merge approval gate route parent decisions presets',
  },
  {
    id: 'computers',
    area: 'computers',
    label: 'Computers',
    icon: Monitor,
    group: 'Connections',
    keywords: 'ssh remote vps host machine add connect',
  },
  {
    id: 'your-setup',
    area: 'agent-configuration',
    label: 'Your setup',
    icon: ScanSearch,
    group: '',
    keywords: 'profile yaml detection configuration sources review',
    wide: true,
  },
  {
    id: 'change-history',
    area: 'agent-configuration',
    label: 'Change history',
    icon: History,
    group: '',
    keywords: 'configuration proposals devices undo review history',
  },
  {
    id: 'devices',
    area: 'basic-settings',
    label: 'Devices',
    icon: KeyRound,
    group: 'Connections',
    keywords: 'external inbox cli mcp token revoke install',
  },
  {
    id: 'phone',
    area: 'phone-access',
    label: 'Phone access',
    icon: Smartphone,
    group: 'Connections',
    keywords: 'mobile pair device revoke',
  },
  {
    id: 'repositories',
    area: 'pull-requests',
    label: 'Tracked repositories',
    icon: FolderGit2,
    group: 'Connections',
    keywords: 'github pull requests repository track owner name checkout',
  },
  {
    id: 'sharing',
    area: 'privacy-sharing',
    label: 'Sharing',
    icon: Share2,
    group: 'Connections',
    keywords: 'share workflow link import revoke expiry site origin nesvo.dev',
  },
  {
    id: 'account',
    area: 'onboarding-providers',
    label: 'Account and limits',
    icon: UserRound,
    group: 'Account',
    keywords: 'usage quota limits reset weekly',
  },
  {
    id: 'import',
    area: 'conversation-import',
    label: 'Import',
    icon: Import,
    group: 'System',
    keywords: 'move conversations projects groups sessions T3 Code Agent Deck',
  },
  {
    id: 'data',
    area: 'basic-settings',
    label: 'Data',
    icon: Database,
    group: 'System',
    keywords: 'backup database export markdown sqlite',
  },
  {
    id: 'features',
    area: 'basic-settings',
    label: 'Features',
    icon: FlaskConical,
    group: 'System',
    keywords:
      'experimental maturity verified core hidden show feature areas preview',
  },
  {
    id: 'about',
    area: 'basic-settings',
    label: 'About',
    icon: Info,
    group: 'System',
    keywords:
      'version electron node chrome platform data folder logs licenses diagnostics',
  },
  ...(import.meta.env.DEV
    ? [
        {
          id: 'components' as const,
          area: 'component-catalog' as const,
          label: 'Components',
          icon: Blocks,
          group: 'Development',
          keywords: 'design system catalog library ui primitives',
          wide: true,
        },
        {
          id: 'scenarios' as const,
          area: 'component-catalog' as const,
          label: 'Scenarios',
          icon: GalleryVerticalEnd,
          group: 'Development',
          keywords: 'gallery fixtures situations session list chat',
          wide: true,
        },
      ]
    : []),
];

export const matchesSettingsPage = (entry: SettingsPageEntry, query: string) =>
  `${entry.label} ${entry.keywords}`
    .toLocaleLowerCase()
    .includes(query.trim().toLocaleLowerCase());
