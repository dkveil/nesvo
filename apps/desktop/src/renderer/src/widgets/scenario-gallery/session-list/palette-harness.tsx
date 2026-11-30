import { Pencil } from 'lucide-react';
import { CommandPalette } from '@/features/command-palette';
import {
  paletteSessions,
  workspaceCommands,
  type WorkspaceCommandActions,
} from '@/pages/workspace/shell/workspace-commands';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { DialogHarness } from './dialog-harness';
import { groupedSidebar } from './grouped-sidebar';

const noop = () => undefined;

const commandActions = (needsMeCount: number): WorkspaceCommandActions => ({
  newSession: noop,
  inbox: noop,
  workflows: noop,
  flows: noop,
  automations: noop,
  pullRequests: noop,
  costs: noop,
  settings: noop,
  detectSetup: noop,
  shortcuts: noop,
  gettingStarted: noop,
  toggleSidebar: noop,
  files: noop,
  diff: noop,
  skills: noop,
  reviewPullRequest: noop,
  searchHistory: noop,
  cleanUp: noop,
  resumeSessions: noop,
  openInTerminal: noop,
  nextNeedsMe: noop,
  needsMeCount,
  lastSession: noop,
  conversation: [],
});

export const PaletteHarness = ({
  context,
  mode,
  needsMeCount = 2,
}: {
  context: ScenarioContext;
  mode: 'all' | 'sessions';
  needsMeCount?: number;
}) => {
  const { sessions, housekeeping } = groupedSidebar(context, 345);
  return (
    <DialogHarness
      render={close => (
        <CommandPalette
          initialMode={mode}
          commands={workspaceCommands(commandActions(needsMeCount))}
          sessions={paletteSessions(
            sessions,
            [localComputer()],
            housekeeping.groups,
            { 'needs-me': new Set(), running: new Set(), failed: new Set() },
          )}
          sessionActions={() => [
            {
              id: 'rename',
              label: 'Rename session',
              icon: <Pencil />,
              run: noop,
            },
          ]}
          onOpenSession={noop}
          onClose={close}
          returnFocus={null}
        />
      )}
    />
  );
};
