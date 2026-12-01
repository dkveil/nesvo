import type { ReactNode } from 'react';
import {
  CalendarClock,
  ChartNoAxesColumn,
  GitPullRequest,
  Inbox,
  Monitor,
  Settings,
  Workflow,
} from 'lucide-react';
import type { FeatureVisibility } from '@/features/feature-visibility/use-feature-visibility';
import { shortcutKeys } from '@/shared/lib/keyboard-shortcuts';

export type NavigationDestination = {
  id:
    | 'inbox'
    | 'automations'
    | 'workflows'
    | 'pull-requests'
    | 'costs'
    | 'settings'
    | 'computers';
  label: string;
  icon: ReactNode;
  placement: 'primary' | 'footer';
  selected: boolean;
  count?: number;
  countLabel?: string;
  shortcut?: string;
  hint?: string;
  detail?: string;
  onSelect: () => void;
};

type NavigationInput = {
  isVisible: FeatureVisibility;
  current:
    'inbox' | 'automations' | 'workflows' | 'pull-requests' | 'costs' | null;
  pendingActions: number;
  hostName: string;
  multipleComputers: boolean;
  onInbox: () => void;
  onWorkflows: () => void;
  onSettings: () => void;
  onComputers: () => void;
  onAutomations?: () => void;
  onPullRequests?: () => void;
  onCosts?: () => void;
};

export const navigationDestinations = ({
  isVisible,
  current,
  pendingActions,
  hostName,
  multipleComputers,
  onInbox,
  onWorkflows,
  onSettings,
  onComputers,
  onAutomations,
  onPullRequests,
  onCosts,
}: NavigationInput): NavigationDestination[] => {
  const destinations: (NavigationDestination | false | undefined)[] = [
    {
      id: 'inbox',
      label: 'Inbox',
      icon: <Inbox />,
      placement: 'primary',
      selected: current === 'inbox',
      count: pendingActions,
      countLabel: `${pendingActions} pending items`,
      onSelect: onInbox,
    },
    !!onAutomations &&
      isVisible('automations') && {
        id: 'automations',
        label: 'Automations',
        icon: <CalendarClock />,
        placement: 'primary',
        selected: current === 'automations',
        onSelect: onAutomations,
      },
    isVisible('workflows') && {
      id: 'workflows',
      label: 'Workflows',
      icon: <Workflow />,
      placement: 'primary',
      selected: current === 'workflows',
      onSelect: onWorkflows,
    },
    !!onPullRequests &&
      isVisible('pull-requests') && {
        id: 'pull-requests',
        label: 'Pull requests',
        icon: <GitPullRequest />,
        placement: 'primary',
        selected: current === 'pull-requests',
        onSelect: onPullRequests,
      },
    !!onCosts &&
      isVisible('costs') && {
        id: 'costs',
        label: 'Costs',
        icon: <ChartNoAxesColumn />,
        placement: 'primary',
        selected: current === 'costs',
        onSelect: onCosts,
      },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings />,
      placement: 'footer',
      selected: false,
      shortcut: shortcutKeys('settings'),
      onSelect: onSettings,
    },
    (multipleComputers || isVisible('computers')) && {
      id: 'computers',
      label: 'Computers',
      icon: <Monitor />,
      placement: 'footer',
      selected: false,
      hint: `Computers · ${hostName}`,
      detail: hostName,
      onSelect: onComputers,
    },
  ];
  return destinations.filter(
    (destination): destination is NavigationDestination => !!destination,
  );
};
