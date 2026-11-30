import type { Computer, FeatureAreaId, SessionGroup } from '@nesvo/contracts';
import {
  Archive,
  BookOpen,
  CalendarClock,
  ChartNoAxesColumn,
  Compass,
  FileCode2,
  FolderOpen,
  GitPullRequest,
  Hand,
  History,
  Inbox,
  Keyboard,
  PanelLeft,
  Play,
  Settings,
  SquarePen,
  SquareTerminal,
  Undo2,
  Workflow,
} from 'lucide-react';
import {
  sessionProjectLabel,
  sessionFilterLabels,
  sessionStatusLabel,
  type Session,
  type SessionFilterKeys,
} from '@/entities/session';
import type {
  PaletteCommand,
  PaletteSession,
} from '@/features/command-palette';
import type { FeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import { entityKey } from '@/shared/lib/host-key';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';

type Action = (() => void) | undefined;

export type WorkspaceCommandActions = {
  newSession: () => void;
  inbox: () => void;
  workflows: () => void;
  flows: () => void;
  automations: Action;
  pullRequests: Action;
  costs: Action;
  settings: () => void;
  detectSetup: () => void;
  shortcuts: () => void;
  gettingStarted: () => void;
  toggleSidebar: Action;
  files: Action;
  diff: Action;
  skills: Action;
  reviewPullRequest: Action;
  searchHistory: () => void;
  cleanUp: Action;
  resumeSessions: Action;
  openInTerminal: Action;
  nextNeedsMe: () => void;
  needsMeCount: number;
  lastSession: Action;
  conversation: PaletteCommand[];
};

type CommandSpec = Omit<PaletteCommand, 'run'> & { run: Action };

const commandAreas: Record<string, FeatureAreaId> = {
  workflows: 'workflows',
  flows: 'workflows',
  automations: 'automations',
  'pull-requests': 'pull-requests',
  'review-pull-request': 'pull-requests',
  costs: 'costs-usage',
  'detect-setup': 'agent-configuration',
  'open-in-terminal': 'session-terminal',
  'session-mcp': 'mcp-integrations',
  'enable-coordinator-wake': 'subsessions',
};

export const visibleCommands = (
  commands: PaletteCommand[],
  isVisible: FeatureVisibility,
) => commands.filter(command => isVisible(commandAreas[command.id]));

const available = (command: CommandSpec): command is PaletteCommand =>
  !!command.run;

export function workspaceCommands(
  actions: WorkspaceCommandActions,
): PaletteCommand[] {
  const specs: CommandSpec[] = [
    {
      id: 'next-needs-me',
      label: 'Jump to next session that needs me',
      icon: <Hand />,
      shortcut: shortcutKeys('nextNeedsMe'),
      keywords: 'attention approval review decision waiting',
      description:
        actions.needsMeCount > 0
          ? `${actions.needsMeCount} waiting for you`
          : 'Nothing is waiting for you',
      disabled: actions.needsMeCount === 0,
      run: actions.nextNeedsMe,
    },
    {
      id: 'new-session',
      label: 'New session',
      icon: <SquarePen />,
      shortcut: shortcutKeys('newSession'),
      keywords: 'create thread start',
      run: actions.newSession,
    },
    {
      id: 'last-session',
      label: 'Back to the previous session',
      icon: <Undo2 />,
      shortcut: shortcutKeys('lastSession'),
      keywords: 'toggle recent last',
      run: actions.lastSession,
    },
    {
      id: 'inbox',
      label: 'Open Inbox',
      icon: <Inbox />,
      keywords: 'actions approvals reviews',
      run: actions.inbox,
    },
    {
      id: 'workflows',
      label: 'Open Workflows',
      icon: <Workflow />,
      keywords: 'steps graph',
      run: actions.workflows,
    },
    {
      id: 'flows',
      label: 'Open Flows',
      icon: <Workflow />,
      keywords:
        'live workflows step sessions graph orchestration coordinator children',
      run: actions.flows,
    },
    {
      id: 'automations',
      label: 'Open Automations',
      icon: <CalendarClock />,
      keywords: 'schedule scheduled jobs',
      run: actions.automations,
    },
    {
      id: 'pull-requests',
      label: 'Open Pull requests',
      icon: <GitPullRequest />,
      keywords: 'github pr review',
      run: actions.pullRequests,
    },
    {
      id: 'costs',
      label: 'Open Costs',
      icon: <ChartNoAxesColumn />,
      keywords: 'budget spend usage',
      run: actions.costs,
    },
    {
      id: 'files',
      label: 'Open files panel',
      icon: <FolderOpen />,
      shortcut: shortcutKeys('files'),
      keywords: 'explorer tree current session',
      run: actions.files,
    },
    {
      id: 'diff',
      label: 'Open saved diff panel',
      icon: <FileCode2 />,
      keywords: 'changes review result current session',
      run: actions.diff,
    },
    {
      id: 'skills',
      label: 'Open skills panel',
      icon: <BookOpen />,
      keywords: 'shared library current session',
      run: actions.skills,
    },
    {
      id: 'review-pull-request',
      label: 'Review pull request',
      icon: <GitPullRequest />,
      shortcut: shortcutKeys('reviewPullRequest'),
      keywords: 'github pr code threads approve current session',
      run: actions.reviewPullRequest,
    },
    ...actions.conversation,
    {
      id: 'search-history',
      label: 'Search all history',
      icon: <History />,
      shortcut: shortcutKeys('searchHistory'),
      keywords: 'messages find full text',
      run: actions.searchHistory,
    },
    {
      id: 'clean-up-sessions',
      label: 'Clean up sessions…',
      icon: <Archive />,
      keywords: 'archive inactive old stale housekeeping tidy',
      run: actions.cleanUp,
    },
    {
      id: 'resume-sessions',
      label: 'Resume sessions…',
      icon: <Play />,
      keywords: 'continue failed interrupted stopped retry bulk selected',
      run: actions.resumeSessions,
    },
    {
      id: 'open-in-terminal',
      label: 'Open current session in terminal',
      icon: <SquareTerminal />,
      keywords: 'resume cli shell console external',
      run: actions.openInTerminal,
    },
    {
      id: 'toggle-sidebar',
      label: 'Toggle sidebar',
      icon: <PanelLeft />,
      shortcut: shortcutKeys('toggleSidebar'),
      keywords: 'hide show collapse expand',
      run: actions.toggleSidebar,
    },
    {
      id: 'detect-setup',
      label: 'Detect setup',
      icon: <Compass />,
      keywords: 'profile computer tools setup configuration',
      run: actions.detectSetup,
    },
    {
      id: 'settings',
      label: 'Open Settings',
      icon: <Settings />,
      shortcut: shortcutKeys('settings'),
      keywords: 'preferences configuration',
      run: actions.settings,
    },
    {
      id: 'getting-started',
      label: 'Getting started',
      icon: <Compass />,
      keywords: 'onboarding welcome guide setup tour introduction',
      run: actions.gettingStarted,
    },
    {
      id: 'keyboard-shortcuts',
      label: 'Show keyboard shortcuts',
      icon: <Keyboard />,
      keywords: 'keys bindings hotkeys help',
      run: actions.shortcuts,
    },
  ];
  return specs.filter(available);
}

function groupLabel(groupId: string | null, groups: SessionGroup[]) {
  const names: string[] = [];
  let current = groupId ? groups.find(group => group.id === groupId) : null;
  while (current) {
    names.unshift(current.name);
    const parentId = current.parentId;
    current = parentId ? groups.find(group => group.id === parentId) : null;
  }
  return names.join(' / ');
}

function paletteStatus(session: Session, keys: SessionFilterKeys) {
  const key = entityKey(session);
  if (keys['needs-me'].has(key)) return sessionFilterLabels['needs-me'];
  if (keys.running.has(key) || keys.failed.has(key))
    return sessionStatusLabel(session);
  return '';
}

export function paletteSessions(
  sessions: Session[],
  computers: Computer[],
  groupsOf: (hostId: string) => SessionGroup[],
  keys: SessionFilterKeys,
): PaletteSession[] {
  return sessions
    .filter(session => !session.archivedAt)
    .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .map(session => ({
      key: entityKey(session),
      title: session.title,
      folder: sessionProjectLabel(session),
      group: groupLabel(session.groupId ?? null, groupsOf(session.hostId)),
      computer:
        computers.length > 1
          ? (computers.find(computer => computer.id === session.hostId)?.name ??
            session.hostId)
          : '',
      provider: session.provider,
      status: paletteStatus(session, keys),
    }));
}
