import type { WorkflowRun } from '@nesvo/contracts';
import type { Provider } from '@/entities/session';
import type { ProviderUsage } from '@/widgets/provider-rail';
import type { useSessions } from './use-sessions';
import type { useScheduledJobs } from '../operations/automations/use-scheduled-jobs';
import type { ComponentProps } from 'react';

export type WorkspacePanel =
  | 'diff'
  | 'files'
  | 'skills'
  | 'pull-request'
  | 'changes'
  | 'terminal'
  | 'details'
  | 'context'
  | 'child-work'
  | null;

export type WorkspaceAutomations = ReturnType<typeof useScheduledJobs>;

export type WorkspaceStore = ReturnType<typeof useSessions>;

export type WorkspaceUsageProps = Pick<
  ComponentProps<typeof ProviderUsage>,
  'hostId' | 'computerName' | 'connected' | 'states' | 'onRefresh'
>;

export type ChildWorkTarget = {
  hostId: string;
  coordinatorId: string;
  childId: string;
  runId: string | null;
};

export type WorkflowFullAccessTarget = {
  run: WorkflowRun;
  hostId: string;
  provider: Provider;
};

export type WorkflowRunSnapshot = WorkspaceStore['workflowRuns'][number];
