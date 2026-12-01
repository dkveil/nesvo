import { Trash2 } from 'lucide-react';
import type { GitBranch, RunningApp } from '@nesvo/contracts';
import { entityKey } from '@/shared/lib/host-key';
import type { Session } from '@/entities/session';
import { OverflowMenu } from '@/shared/ui/overflow-menu';
import type { Scenario } from '../scenario';
import { byLabel, openMenu } from '../scenario-play';
import {
  localComputer,
  REMOTE_HOST_ID,
  sshComputer,
} from '../fixtures/computers';
import { buildScheduledJob } from '../fixtures/workflow-runs';
import {
  PROJECT_DIRECTORY,
  REMOTE_PROJECT_DIRECTORY,
  SECOND_PROJECT_DIRECTORY,
} from '../fixtures/sessions';
import { groupedSidebar } from './grouped-sidebar';
import { SidebarHarness } from './sidebar-harness';
import { workspaceActions } from './workspace-actions';
import {
  clickLabel,
  collapseGroup,
  contextMenuOnGroup,
  contextMenuOnSession,
  dragSessionOnto,
  expandArchived,
  groupRow,
  hoverGroup,
  hoverSession,
  openActions,
  renameFromMenu,
  search,
  sessionRow,
} from './sidebar-play';
import {
  finishedSession,
  runningSession,
  sidebarFactory,
  workflowSession,
} from './sidebar-sessions';

const worktreeOf = (branch: string) => ({
  projectDirectory: PROJECT_DIRECTORY,
  branch: `nesvo/${branch}`,
  base: '3f9c2e1a7b4d5c6e8f9a0b1c2d3e4f5a6b7c8d9e',
  state: 'active' as const,
});

const deleteAction = (session: Session) => ({
  label: 'Delete…',
  icon: <Trash2 />,
  destructive: true,
  onSelect: () => undefined,
  disabled: session.status === 'running',
});

const needsMeKeys = (sessions: Session[]) => ({
  'needs-me': new Set(sessions.map(entityKey)),
  running: new Set<string>(),
  failed: new Set<string>(),
});

const branches: Record<string, GitBranch> = {
  [PROJECT_DIRECTORY]: { kind: 'branch', name: 'feature/login-validation' },
  [SECOND_PROJECT_DIRECTORY]: { kind: 'detached', sha: '3f9c2e1' },
};

const readBranch = async (_hostId: string, directory: string) =>
  branches[directory] ?? { kind: 'none' as const };

const webApp = (session: Session, port: number): RunningApp => ({
  port,
  address: '127.0.0.1',
  pid: 4000 + port,
  name: 'node',
  sessionId: session.id,
  match: 'process',
  web: true,
});

export const rowScenarios: Scenario[] = [
  {
    id: 'SL-16',
    name: 'Focus reveals the actions overlay',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 116);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: hoverSession('Router cleanup'),
  },
  {
    id: 'SL-17',
    name: 'Row menu open, Archive disabled while running',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 117);
      return (
        <SidebarHarness
          sessions={sessions}
          housekeeping={housekeeping}
          deleteAction={deleteAction}
        />
      );
    },
    play: openActions('Login form validation'),
  },
  {
    id: 'SL-18a',
    name: 'Context menu on a session',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 118);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: contextMenuOnSession('Draft release notes'),
  },
  {
    id: 'SL-18b',
    name: 'Context menu on a group',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 119);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: contextMenuOnGroup('Backend'),
  },
  {
    id: 'SL-19a',
    name: 'Renaming a session inline',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 120);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: renameFromMenu('Draft release notes'),
  },
  {
    id: 'SL-19b',
    name: 'Renaming a group inline',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 121);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: renameFromMenu('Backend'),
  },
  {
    id: 'SL-20a',
    name: 'Pinned session block at the top',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 122);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
  },
  {
    id: 'SL-20b',
    name: 'Filtered by status hides the pinned block',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 123);
      return (
        <SidebarHarness
          sessions={sessions}
          housekeeping={housekeeping}
          filter="needs-me"
          filterKeys={needsMeKeys(sessions.slice(0, 4))}
        />
      );
    },
  },
  {
    id: 'SL-21a',
    name: 'Archived section collapsed',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 124);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
  },
  {
    id: 'SL-21b',
    name: 'Archived section expanded with dimmed rows',
    width: 'sidebar',
    height: 760,
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 125);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: expandArchived,
  },
  {
    id: 'SL-21c',
    name: 'No matching archived sessions',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 126);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: async root => {
      await expandArchived(root);
      await search('Login')(root);
    },
  },
  {
    id: 'SL-22a',
    name: 'Dragging a session: drop before or after',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 127);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: dragSessionOnto(
      'Password strength meter',
      root => sessionRow(root, 'Login form validation'),
      0.2,
    ),
  },
  {
    id: 'SL-22b',
    name: 'Dragging a session into a group, Ungrouped label shown',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 128);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: dragSessionOnto('Draft release notes', root =>
      groupRow(root, 'Backend'),
    ),
  },
  {
    id: 'SL-23a',
    name: 'Nested group tree expanded',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 129);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
  },
  {
    id: 'SL-23b',
    name: 'Group collapsed with count',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 130);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: collapseGroup('Frontend'),
  },
  {
    id: 'SL-23c',
    name: 'Groups by topic with counts while filtering',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 131);
      return (
        <SidebarHarness
          sessions={sessions}
          housekeeping={housekeeping}
          filter="needs-me"
          filterKeys={needsMeKeys(sessions.slice(1, 6))}
        />
      );
    },
  },
  {
    id: 'SL-24',
    name: 'Group row focus: New session and actions',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 132);
      return <SidebarHarness sessions={sessions} housekeeping={housekeeping} />;
    },
    play: hoverGroup('Backend'),
  },
  {
    id: 'SL-25',
    name: 'Worker and workflow step children, nested depth cap',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 133);
      const parent = finishedSession(factory, 'Coordinate login fixes', {
        role: 'orchestrator',
      });
      const worker = runningSession(factory, 'Audit form accessibility', {
        role: 'worker',
        parentId: parent.id,
      });
      const nested = finishedSession(factory, 'Check focus order', {
        role: 'worker',
        parentId: worker.id,
      });
      const deeper = finishedSession(factory, 'Check labels', {
        role: 'worker',
        parentId: nested.id,
      });
      const workflow = workflowSession(factory, 'checking', 'Workflow parent');
      const step = finishedSession(factory, 'typecheck step', {
        workflowRunId: workflow.run.id,
        workflowStepId: factory.id(),
      });
      return (
        <SidebarHarness
          sessions={[parent, worker, nested, deeper, workflow.session, step]}
          workflowRuns={[workflow.run]}
        />
      );
    },
    play: async root => {
      clickLabel('Show 1 subsessions of Coordinate login fixes')(root);
      await new Promise(resolve => window.setTimeout(resolve, 50));
      clickLabel('Show 1 subsessions of Audit form accessibility')(root);
      await new Promise(resolve => window.setTimeout(resolve, 50));
      clickLabel('Show 1 subsessions of Check focus order')(root);
      clickLabel('Show 1 subsessions of Workflow parent')(root);
    },
  },
  {
    id: 'SL-26a',
    name: 'Automation group collapsed, Working label',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 134);
      const jobId = factory.id();
      return (
        <SidebarHarness
          sessions={[
            runningSession(factory, 'Nightly triage · Nov 30', {
              scheduledJobId: jobId,
            }),
            finishedSession(factory, 'Nightly triage · Nov 29', {
              scheduledJobId: jobId,
            }),
            finishedSession(factory, 'Explain the build script'),
          ]}
          scheduledJobs={[
            buildScheduledJob({
              clock: context.clock,
              id: jobId,
              name: 'Nightly triage',
            }),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-26b',
    name: 'Automation group expanded with child runs',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 135);
      const jobId = factory.id();
      return (
        <SidebarHarness
          sessions={[
            finishedSession(factory, 'Nightly triage · Nov 30', {
              scheduledJobId: jobId,
            }),
            finishedSession(factory, 'Nightly triage · Nov 29', {
              scheduledJobId: jobId,
              status: 'failed',
              error: 'Usage limit reached.',
            }),
          ]}
          scheduledJobs={[
            buildScheduledJob({
              clock: context.clock,
              id: jobId,
              name: 'Nightly triage',
            }),
          ]}
        />
      );
    },
    play: root =>
      (
        root.querySelector('[data-automation-group]') as HTMLElement | null
      )?.click(),
  },
  {
    id: 'SL-27a',
    name: 'Multiple computers with section heads and Offline label',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 136);
      return (
        <SidebarHarness
          computers={[localComputer(), sshComputer({ status: 'disconnected' })]}
          sessions={[
            finishedSession(factory, 'Local login fix'),
            finishedSession(factory, 'Remote API migration', {
              hostId: REMOTE_HOST_ID,
              directory: REMOTE_PROJECT_DIRECTORY,
            }),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-27b',
    name: 'Collapsed computer head with count',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 137);
      return (
        <SidebarHarness
          computers={[localComputer(), sshComputer()]}
          sessions={[
            finishedSession(factory, 'Local login fix'),
            finishedSession(factory, 'Remote API migration', {
              hostId: REMOTE_HOST_ID,
              directory: REMOTE_PROJECT_DIRECTORY,
            }),
            finishedSession(factory, 'Remote cache warmup', {
              hostId: REMOTE_HOST_ID,
              directory: REMOTE_PROJECT_DIRECTORY,
            }),
          ]}
        />
      );
    },
    play: root =>
      (
        root.querySelector(
          '[data-sidebar-section="computer"]:last-of-type button',
        ) as HTMLElement | null
      )?.click(),
  },
  {
    id: 'SL-28',
    name: 'Single remote computer: machine name in row meta',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 138);
      return (
        <SidebarHarness
          computers={[sshComputer()]}
          sessions={[
            finishedSession(factory, 'Remote API migration', {
              hostId: REMOTE_HOST_ID,
              directory: REMOTE_PROJECT_DIRECTORY,
            }),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-29',
    name: 'Branch, detached SHA, pull request, full access, running apps, account',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 139);
      const withApps = finishedSession(factory, 'Dev server running');
      const sessions = [
        finishedSession(factory, 'Login on a branch'),
        finishedSession(factory, 'Detached checkout', {
          directory: SECOND_PROJECT_DIRECTORY,
        }),
        finishedSession(factory, 'Pull request follow-up', {
          pullRequest: { repository: 'atlas/atlas-web', number: 482 },
        }),
        finishedSession(factory, 'Full access cleanup', {
          provider: 'Claude Code',
          model: 'sonnet',
          mode: 'full-access',
        }),
        withApps,
      ];
      return (
        <SidebarHarness
          sessions={sessions}
          readBranch={readBranch}
          runningApps={
            new Map([
              [
                entityKey(withApps),
                [webApp(withApps, 5173), webApp(withApps, 3000)],
              ],
            ])
          }
          accountLabel={session =>
            session.provider === 'Claude Code' ? 'work@atlas.dev' : undefined
          }
        />
      );
    },
  },
  {
    id: 'GA-28',
    name: 'Grouped rows across computers: local and remote heads',
    width: 'sidebar',
    height: 760,
    render: context => {
      const { sessions, housekeeping, factory } = groupedSidebar(context, 140);
      return (
        <SidebarHarness
          computers={[localComputer(), sshComputer()]}
          housekeeping={housekeeping}
          sessions={[
            ...sessions,
            finishedSession(factory, 'Remote API migration', {
              hostId: REMOTE_HOST_ID,
              directory: REMOTE_PROJECT_DIRECTORY,
            }),
          ]}
        />
      );
    },
  },
  {
    id: 'GA-20',
    name: 'Row actions: rename, move, pin, archive, delete',
    width: 'sidebar',
    render: context => {
      const { sessions, housekeeping } = groupedSidebar(context, 141);
      return (
        <SidebarHarness
          sessions={sessions}
          housekeeping={housekeeping}
          deleteAction={deleteAction}
        />
      );
    },
    play: openActions('Draft release notes'),
  },
  {
    id: 'GA-20b',
    name: 'Row actions from the workspace: fork, compact, restart, finish after merge',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 142);
      const computers = [localComputer()];
      const sessions = [
        finishedSession(factory, 'Draft release notes', {
          worktree: worktreeOf('release-notes'),
        }),
        finishedSession(factory, 'Login form validation'),
      ];
      const actions = workspaceActions(computers, undefined);
      return (
        <SidebarHarness
          computers={computers}
          sessions={sessions}
          threadActions={actions.threadActions}
          deleteAction={actions.deleteAction}
        />
      );
    },
    play: openActions('Draft release notes'),
  },
  {
    id: 'GA-20c',
    name: 'Session header actions: terminal, export, finish worktree, delete',
    width: 'panel',
    height: 460,
    render: context => {
      const factory = sidebarFactory(context, 143);
      const selected = finishedSession(factory, 'Draft release notes', {
        worktree: worktreeOf('release-notes'),
      });
      const actions = workspaceActions([localComputer()], selected);
      return (
        <div className="flex justify-end p-4">
          <OverflowMenu
            label="Session actions"
            actions={actions.headerActions}
          />
        </div>
      );
    },
    play: root => openMenu(byLabel(root, 'Session actions')),
  },
];
