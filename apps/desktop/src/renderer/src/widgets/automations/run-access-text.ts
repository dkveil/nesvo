import { createElement } from 'react';
import {
  scheduledJobPermissionNames,
  type ScheduledJobPermissionName,
} from '@nesvo/contracts';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import { modeLabel } from '@/entities/session';
import { DefinitionHash } from './definition-hash';

const workspacePhrases: Record<ScheduledJob['workspace'], string> = {
  worktree: 'in a managed worktree',
  repository: 'in the repository folder',
  'self-managed': 'in a worktree the task creates',
};

const pushPhrases: Record<ScheduledJobPermissionName, string> = {
  pushBranches: 'pushes branches',
  forcePush: 'force pushes',
  pushDefaultBranch: 'pushes the default branch',
  anyGitCommand: 'runs any Git command',
  publishExternally: 'publishes comments and reviews',
};

const providerOf = (job: Pick<ScheduledJob, 'provider'>) =>
  job.provider === 'claude' ? 'Claude Code' : 'Codex';

export const accessSummary = (job: ScheduledJob) => {
  const choices = scheduledJobPermissionNames
    .filter(name => job.permissions[name])
    .map(name => pushPhrases[name]);
  return [
    `${modeLabel(providerOf(job), job.mode)} ${workspacePhrases[job.workspace]}`,
    ...(job.mode === 'full-access'
      ? []
      : [
          ...(job.permissions.pushBranches ? [] : ['every push asks first']),
          ...choices,
        ]),
    job.concurrency === 'queue' ? 'waits for the previous run' : '',
  ]
    .filter(Boolean)
    .join(' · ');
};

export const runAccessEntries = (run: ScheduledJobRun, job: ScheduledJob) =>
  !run.mode || run.mode === 'read-only'
    ? []
    : [
        {
          key: 'mode',
          label: 'Access',
          value: `${modeLabel(providerOf(job), run.mode)}${run.workspace ? ` ${workspacePhrases[run.workspace]}` : ''}`,
        },
        ...(run.approvedHash
          ? [
              {
                key: 'hash',
                label: 'Approved definition',
                value: createElement(DefinitionHash, {
                  hash: run.approvedHash,
                }),
              },
            ]
          : []),
      ];

export const runAccessLine = (run: ScheduledJobRun) => {
  const uses = (run.ruleUses ?? []).reduce(
    (total, use) => total + use.count,
    0,
  );
  const refused = (run.refusals ?? []).filter(
    item => item.outcome === 'refused',
  ).length;
  return [
    uses ? `${uses} ${uses === 1 ? 'call' : 'calls'} allowed by rules` : '',
    refused ? `${refused} refused` : '',
  ]
    .filter(Boolean)
    .join(' · ');
};
