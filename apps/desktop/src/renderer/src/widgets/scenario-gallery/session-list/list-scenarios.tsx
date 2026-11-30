import { entityKey } from '@/shared/lib/host-key';
import type { Session } from '@/entities/session';
import { ProviderUsage } from '@/widgets/provider-rail';
import type { Scenario, ScenarioContext } from '../scenario';
import { localComputer, sshComputer } from '../fixtures/computers';
import { manyGroups, manySessions } from '../fixtures/generators';
import { buildHousekeeping } from '../fixtures/housekeeping';
import { usageStates } from '../fixtures/usage';
import { groupedSidebar } from './grouped-sidebar';
import { SidebarHarness } from './sidebar-harness';
import { clickLabel, search } from './sidebar-play';
import {
  finishedSession,
  runningSession,
  sessionWithStatus,
  sidebarFactory,
} from './sidebar-sessions';
import { focusVisible, query } from '../scenario-play';
import { RailHarness } from './rail-harness';
import { ResizerHarness } from './resizer-harness';
import { UsageGrid } from './usage-grid';

const noop = () => undefined;

const LONG_TITLE =
  'Investigate why the login form keeps the stale validation message after the user corrects the email address on mobile Safari';

const filterKeysOf = (sessions: Session[]) => ({
  'needs-me': new Set(
    sessions.filter(item => item.status === 'completed').map(entityKey),
  ),
  running: new Set(
    sessions.filter(item => item.status === 'running').map(entityKey),
  ),
  failed: new Set(
    sessions
      .filter(item => item.status === 'failed' || item.status === 'interrupted')
      .map(entityKey),
  ),
});

const statusMix = (context: ScenarioContext, namespace: number) => {
  const factory = sidebarFactory(context, namespace);
  return [
    runningSession(factory, 'Add password tests'),
    sessionWithStatus(factory, 'Update dependencies', 'failed', {
      error: 'Process exited with code 1.',
    }),
    finishedSession(factory, 'Explain the build script'),
    finishedSession(factory, 'Refactor auth hooks'),
  ];
};

export const listScenarios: Scenario[] = [
  {
    id: 'SL-30',
    name: 'Empty list',
    frame: 'sidebar',
    render: () => <SidebarHarness sessions={[]} />,
  },
  {
    id: 'SL-31',
    name: 'First load skeleton',
    frame: 'sidebar',
    render: () => <SidebarHarness sessions={[]} loading />,
  },
  {
    id: 'SL-32',
    name: 'Search with results, children expanded',
    frame: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 232);
      const parent = finishedSession(factory, 'Coordinate login fixes', {
        role: 'orchestrator',
      });
      return (
        <SidebarHarness
          sessions={[
            parent,
            finishedSession(factory, 'Login focus audit', {
              role: 'worker',
              parentId: parent.id,
            }),
            finishedSession(factory, 'Billing webhooks'),
          ]}
        />
      );
    },
    play: search('login'),
  },
  {
    id: 'SL-33',
    name: 'Search without results and Search all history',
    frame: 'sidebar',
    render: context => <SidebarHarness sessions={statusMix(context, 233)} />,
    play: search('kubernetes'),
  },
  {
    id: 'SL-34a',
    name: 'Filter with counts',
    frame: 'sidebar',
    render: context => {
      const sessions = statusMix(context, 234);
      return (
        <SidebarHarness
          sessions={sessions}
          filter="failed"
          filterKeys={filterKeysOf(sessions)}
        />
      );
    },
  },
  {
    id: 'SL-34b',
    name: 'No sessions match the filter',
    frame: 'sidebar',
    render: context => {
      const sessions = statusMix(context, 235);
      return (
        <SidebarHarness
          sessions={sessions}
          filter="needs-me"
          filterKeys={{ ...filterKeysOf(sessions), 'needs-me': new Set() }}
        />
      );
    },
  },
  {
    id: 'SL-35',
    name: 'Resume sessions row with count',
    frame: 'sidebar',
    render: context => {
      const sessions = statusMix(context, 236);
      return (
        <SidebarHarness
          sessions={sessions}
          filter="failed"
          filterKeys={filterKeysOf(sessions)}
          resumableCount={2}
          onResumeSessions={noop}
        />
      );
    },
  },
  {
    id: 'SL-36',
    name: 'Housekeeping error banner',
    frame: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 237, {
        error: 'Could not move the session. The host refused the change.',
      });
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
  },
  {
    id: 'SL-37',
    name: 'Computers connecting, syncing, offline and failing',
    frame: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 238);
      const computers = [
        localComputer({ status: 'connecting' }),
        sshComputer({ status: 'error', error: 'Host key changed.' }),
      ];
      return (
        <SidebarHarness
          computers={computers}
          sessions={[
            finishedSession(factory, 'Local work'),
            finishedSession(factory, 'Remote work', {
              hostId: computers[1]?.id,
            }),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-38',
    name: 'Very long title, folder, branch and machine name',
    frame: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 239);
      return (
        <SidebarHarness
          computers={[
            localComputer({
              name: 'Workstation-with-an-exceptionally-long-name',
            }),
          ]}
          sessions={[
            finishedSession(factory, LONG_TITLE, {
              directory:
                'C:/Users/dev/projects/customer-portal-frontend-with-a-long-folder-name',
            }),
          ]}
          readBranch={async () => ({
            kind: 'branch',
            name: 'feature/very-long-branch-name-for-the-login-validation-change',
          })}
        />
      );
    },
  },
  {
    id: 'SL-39a',
    name: '500 sessions, flat',
    frame: 'sidebar',
    render: context => (
      <SidebarHarness
        sessions={manySessions(sidebarFactory(context, 240), { count: 500 })}
      />
    ),
  },
  {
    id: 'SL-39b',
    name: '500 sessions in groups',
    frame: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 241);
      const groups = manyGroups(factory, 12);
      return (
        <SidebarHarness
          sessions={manySessions(factory, { count: 500, groups })}
          housekeeping={buildHousekeeping({ groups: { local: groups } })}
        />
      );
    },
  },
  {
    id: 'SL-39c',
    name: '500 sessions with children',
    frame: 'sidebar',
    render: context => (
      <SidebarHarness
        sessions={manySessions(sidebarFactory(context, 242), {
          count: 500,
          childrenEvery: 4,
        })}
      />
    ),
  },
  {
    id: 'SL-40',
    name: 'Status tooltip with lifecycle lines',
    frame: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 243);
      return (
        <SidebarHarness
          sessions={[
            sessionWithStatus(factory, 'Update dependencies', 'failed', {
              error: 'Usage limit reached. Try again at 4:00 PM.',
              createdAt: context.clock.daysAgo(5),
            }),
          ]}
        />
      );
    },
    play: root => focusVisible(query(root, '[data-session-id]')),
  },
  {
    id: 'SL-41a',
    name: 'Navigation rail with the sidebar collapsed',
    frame: 'rail',
    height: 640,
    render: context => <RailHarness context={context} sidebarOpen={false} />,
  },
  {
    id: 'SL-41b',
    name: 'Navigation rail with the sidebar open',
    frame: 'rail',
    height: 640,
    render: context => <RailHarness context={context} sidebarOpen />,
  },
  {
    id: 'SL-41c',
    name: 'Update ready in the rail',
    blocked:
      'UpdateRailItem reads window.nesvo.updates directly (features/desktop-updates/update-rail-item.tsx:12, use-desktop-updates.ts:8). Split an UpdateRailItemView({ status, error, onRestart, onOpenNotes }) and pass it to NavigationRail as a slot.',
  },
  {
    id: 'SL-42',
    name: 'Provider usage: every state in row, column and account layouts',
    frame: 'wide',
    height: 760,
    render: context => <UsageGrid context={context} />,
  },
  {
    id: 'SL-42b',
    name: 'Provider usage popover open',
    frame: 'panel',
    height: 520,
    render: context => (
      <div className="p-4">
        <ProviderUsage
          hostId="local"
          computerName="Studio Mac"
          connected
          states={usageStates(context.clock, 'current-medium', 'current-low')}
          onRefresh={noop}
          layout="row"
        />
      </div>
    ),
    play: root => clickLabel('Claude Code', false)(root),
  },
  {
    id: 'SL-43',
    name: 'Sidebar width resize handle',
    frame: 'wide',
    height: 240,
    render: () => <ResizerHarness />,
    play: root => focusVisible(query(root, '[role="separator"]')),
  },
  {
    id: 'SL-44',
    name: 'Narrow window navigation sheet',
    blocked:
      'The narrow-window navigation dialog is inline JSX in the Workspace page (pages/workspace/index.tsx:4710). Extract a ShellNavigationSheet({ sidebar, footer }) to gallery it.',
  },
];
