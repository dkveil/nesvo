import { entityKey } from '@/shared/lib/host-key';
import type { Scenario } from '../scenario';
import { localComputer } from '../fixtures/computers';
import {
  commandApproval,
  planRecord,
  stageQuestion,
  workerDelegation,
} from '../fixtures/decisions';
import { SidebarHarness } from './sidebar-harness';
import {
  finishedSession,
  runningSession,
  sessionWithStatus,
  sidebarFactory,
  workflowSession,
} from './sidebar-sessions';

const LONG_ERROR =
  'Codex exited with code 1 after the sandbox refused to write outside the workspace folder C:/Users/dev/projects/atlas-web while applying the patch\nstack: apply_patch';

export const statusScenarios: Scenario[] = [
  {
    id: 'SL-01',
    name: 'Running turn with elapsed time',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 101);
      return (
        <SidebarHarness
          sessions={[
            runningSession(factory, 'Add password field tests'),
            finishedSession(factory, 'Refactor auth hooks'),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-02',
    name: 'Stopping',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 102);
      return (
        <SidebarHarness
          sessions={[
            sessionWithStatus(factory, 'Migrate settings store', 'stopping'),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-03',
    name: 'Workflow running: queued, planning, implementing, checking, fixing',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 103);
      const entries = (
        [
          ['pending', 'Queued workflow task'],
          ['planning', 'Planning workflow task'],
          ['implementing', 'Implementing workflow task'],
          ['checking', 'Checking workflow task'],
          ['fixing', 'Fixing workflow task'],
        ] as const
      ).map(([status, title]) => workflowSession(factory, status, title));
      return (
        <SidebarHarness
          sessions={entries.map(entry => entry.session)}
          workflowRuns={entries.map(entry => entry.run)}
        />
      );
    },
  },
  {
    id: 'SL-04',
    name: 'Needs you: approval waiting',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 104);
      return (
        <SidebarHarness
          sessions={[
            runningSession(factory, 'Run the login tests', {
              pendingApprovals: [commandApproval()],
            }),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-05',
    name: 'Needs you: question, plan, session link, coordinator wait',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 105);
      const questionRun = factory.runId();
      const planId = factory.id();
      const planRun = factory.runId();
      const parent = finishedSession(factory, 'Coordinator for release');
      return (
        <SidebarHarness
          sessions={[
            finishedSession(factory, 'Pick the validation timing', {
              runId: questionRun,
              stageRecords: [stageQuestion(factory, questionRun)],
            }),
            finishedSession(factory, 'Plan the login fixes', {
              runId: planRun,
              plan: {
                id: planId,
                status: 'plan-ready',
                round: 0,
                targetMode: 'supervised',
                text: 'Show the error on blur.',
                runId: planRun,
                readyAt: factory.clock.minutesAgo(3),
              },
              stageRecords: [planRecord(factory, planId, planRun)],
            }),
            finishedSession(factory, 'Link to the release coordinator', {
              parentRequest: {
                id: factory.id(),
                parentId: parent.id,
                parentTitle: parent.title,
                requestedAt: factory.clock.minutesAgo(5),
              },
            }),
            finishedSession(factory, 'Coordinate release checks', {
              role: 'orchestrator',
              coordinatorWait: {
                runId: factory.runId(),
                cursor: 0,
                startedAt: factory.clock.minutesAgo(8),
                away: true,
                workers: [],
              },
            }),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-06',
    name: 'Needs you: worker approval and worker plan review',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 106);
      const pendingRun = factory.runId();
      const planRun = factory.runId();
      return (
        <SidebarHarness
          sessions={[
            runningSession(factory, 'Coordinate accessibility audit', {
              role: 'orchestrator',
              runId: pendingRun,
              messages: [
                factory.operator('Audit the login form with two workers.', {
                  runId: pendingRun,
                  state: 'running',
                }),
              ],
              delegations: [workerDelegation(factory, pendingRun)],
            }),
            finishedSession(factory, 'Coordinate form refactor', {
              role: 'orchestrator',
              delegations: [
                workerDelegation(factory, planRun, {
                  status: 'plan-ready',
                  planFirst: true,
                  plan: 'Rename props and split the form.',
                  planRound: 1,
                }),
              ],
            }),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-07',
    name: 'Needs you: result to review and decision needed',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 107);
      const review = finishedSession(factory, 'Review the saved login fix');
      const decision = finishedSession(factory, 'Decide the inbox rule');
      return (
        <SidebarHarness
          sessions={[review, decision]}
          reviewKeys={new Set([entityKey(review)])}
          filterKeys={{
            'needs-me': new Set([entityKey(decision)]),
            running: new Set(),
            failed: new Set(),
          }}
        />
      );
    },
  },
  {
    id: 'SL-08',
    name: 'Needs you: workflow awaiting you and needing attention',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 108);
      const entries = [
        workflowSession(factory, 'awaiting-human', 'Owner approval step'),
        workflowSession(factory, 'needs-attention', 'Checks keep failing'),
      ];
      return (
        <SidebarHarness
          sessions={entries.map(entry => entry.session)}
          workflowRuns={entries.map(entry => entry.run)}
        />
      );
    },
  },
  {
    id: 'SL-09',
    name: 'Failed: short error, long error, no message',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 109);
      return (
        <SidebarHarness
          sessions={[
            sessionWithStatus(factory, 'Update dependencies', 'failed', {
              error: 'Usage limit reached. Try again at 4:00 PM.',
            }),
            sessionWithStatus(factory, 'Apply the sandbox patch', 'failed', {
              error: LONG_ERROR,
            }),
            sessionWithStatus(factory, 'Fix flaky test', 'failed'),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-10',
    name: 'Failed: interrupted, workflow failed, rejected, interrupted run',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 110);
      const entries = [
        workflowSession(factory, 'failed', 'Workflow with failed checks'),
        workflowSession(factory, 'rejected', 'Rejected workflow'),
        workflowSession(factory, 'interrupted', 'Interrupted workflow'),
      ];
      return (
        <SidebarHarness
          sessions={[
            sessionWithStatus(
              factory,
              'Host restarted mid-turn',
              'interrupted',
            ),
            ...entries.map(entry => entry.session),
          ]}
          workflowRuns={entries.map(entry => entry.run)}
        />
      );
    },
  },
  {
    id: 'SL-11',
    name: 'Done and checks passed',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 111);
      const passed = workflowSession(
        factory,
        'passed',
        'Workflow checks passed',
      );
      return (
        <SidebarHarness
          sessions={[
            finishedSession(factory, 'Explain the router setup'),
            passed.session,
          ]}
          workflowRuns={[passed.run]}
        />
      );
    },
  },
  {
    id: 'SL-12',
    name: 'Idle: ready, stopped, workflow stopped',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 112);
      const stopped = workflowSession(factory, 'stopped', 'Stopped workflow');
      return (
        <SidebarHarness
          sessions={[
            factory.session({ title: 'New session', status: 'ready' }),
            sessionWithStatus(factory, 'Stopped by you', 'stopped'),
            stopped.session,
          ]}
          workflowRuns={[stopped.run]}
        />
      );
    },
  },
  {
    id: 'SL-13',
    name: 'Offline computer',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 113);
      return (
        <SidebarHarness
          computers={[localComputer({ status: 'disconnected' })]}
          sessions={[
            runningSession(factory, 'Work may still be running'),
            finishedSession(factory, 'Earlier session'),
          ]}
        />
      );
    },
  },
  {
    id: 'SL-14',
    name: 'Unread marker',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 114);
      const unread = finishedSession(factory, 'Reply arrived while away');
      return (
        <SidebarHarness
          sessions={[unread, finishedSession(factory, 'Already read')]}
          unreadKeys={new Set([entityKey(unread)])}
        />
      );
    },
  },
  {
    id: 'SL-15',
    name: 'Selected row',
    width: 'sidebar',
    render: context => {
      const factory = sidebarFactory(context, 115);
      const selected = finishedSession(factory, 'Currently open session');
      return (
        <SidebarHarness
          sessions={[selected, finishedSession(factory, 'Another session')]}
          selectedId={entityKey(selected)}
        />
      );
    },
  },
];
