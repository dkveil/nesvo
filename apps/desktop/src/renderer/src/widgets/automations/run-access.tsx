import {
  scheduledJobPermissionLabels,
  scheduledJobPermissionNames,
  type ScheduledJobRefusal,
} from '@nesvo/contracts';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import { modeLabel } from '@/entities/session';
import { shortHash } from '@/features/edit-automation';
import { Badge } from '@/shared/ui/badge';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { SectionLabel } from '@/shared/ui/section-label';

const workspaceLabels: Record<ScheduledJob['workspace'], string> = {
  worktree: 'Managed worktree',
  repository: 'Repository folder',
  'self-managed': 'Worktree the task creates',
};

const concurrencyLabels: Record<ScheduledJob['concurrency'], string> = {
  skip: 'Skip the run and tell me',
  queue: 'Wait for the previous run',
};

const refusalOutcomes: Record<ScheduledJobRefusal['outcome'], string> = {
  refused: 'Refused',
  'allowed-once': 'Allowed once',
  'always-allowed': 'Always allowed',
};

const providerOf = (job: Pick<ScheduledJob, 'provider'>) =>
  job.provider === 'claude' ? 'Claude Code' : 'Codex';

const RuleList = ({ rules }: { rules: readonly { pattern: string }[] }) => (
  <span className="flex flex-wrap gap-1">
    {rules.map(rule => (
      <code
        key={rule.pattern}
        className="rounded-sm bg-accent px-1 py-0.5 font-mono text-2xs"
      >
        {rule.pattern}
      </code>
    ))}
  </span>
);

export function JobAccess({ job }: { job: ScheduledJob }) {
  if (job.mode === 'read-only') return null;
  const pushes = scheduledJobPermissionNames.filter(
    name => job.permissions[name],
  );
  return (
    <section aria-label="Access" className="space-y-1" data-job-access="">
      <SectionLabel className="px-0">Access</SectionLabel>
      <KeyValueList
        entries={[
          {
            key: 'mode',
            label: job.workflow ? 'Author mode' : 'Mode',
            value:
              job.mode === 'full-access' ? (
                <Badge size="sm" tone="warning">
                  Full access
                </Badge>
              ) : (
                modeLabel(providerOf(job), job.mode)
              ),
          },
          {
            key: 'workspace',
            label: 'Workspace',
            value: workspaceLabels[job.workspace],
          },
          ...(job.mode === 'full-access'
            ? []
            : [
                {
                  key: 'rules',
                  label: 'Allow rules',
                  value: job.rules.length ? (
                    <RuleList rules={job.rules} />
                  ) : (
                    'None. Every command waits in the Inbox.'
                  ),
                },
                {
                  key: 'push',
                  label: 'Pushes',
                  value: pushes.length
                    ? pushes
                        .map(name => scheduledJobPermissionLabels[name])
                        .join(' · ')
                    : 'Every push waits in the Inbox',
                },
              ]),
          {
            key: 'concurrency',
            label: 'Overlapping runs',
            value: concurrencyLabels[job.concurrency],
          },
        ]}
      />
    </section>
  );
}

export function RunAccess({
  run,
  job,
}: {
  run: ScheduledJobRun;
  job: ScheduledJob;
}) {
  if (!run.mode || run.mode === 'read-only') return null;
  return (
    <section
      aria-label="Run access"
      className="space-y-2 border-t pt-3"
      data-run-access=""
    >
      <SectionLabel className="px-0">Access used</SectionLabel>
      <KeyValueList
        entries={[
          {
            key: 'mode',
            label: 'Mode',
            value:
              run.mode === 'full-access' ? (
                <Badge size="sm" tone="warning">
                  Full access
                </Badge>
              ) : (
                modeLabel(providerOf(job), run.mode)
              ),
          },
          ...(run.workspace
            ? [
                {
                  key: 'workspace',
                  label: 'Workspace',
                  value: workspaceLabels[run.workspace],
                },
              ]
            : []),
          ...(run.approvedHash
            ? [
                {
                  key: 'hash',
                  label: 'Approved definition',
                  value: (
                    <span className="font-mono" title={run.approvedHash}>
                      {shortHash(run.approvedHash)}
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />
      {run.ruleUses?.length ? (
        <ul className="space-y-1" aria-label="Rules used">
          {run.ruleUses.map(use => (
            <li
              key={use.tool + use.pattern}
              className="flex flex-wrap items-baseline gap-x-2 text-xs"
            >
              <code className="rounded-sm bg-accent px-1 py-0.5 font-mono text-2xs">
                {use.pattern}
              </code>
              <span className="text-muted-foreground tabular-nums">
                used {use.count}×
              </span>
              {use.example && (
                <span className="font-mono text-2xs text-muted-foreground [overflow-wrap:anywhere]">
                  {use.example}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        run.mode !== 'full-access' && (
          <p className="text-xs text-muted-foreground">No rule was used.</p>
        )
      )}
      {run.refusals?.map(refusal => (
        <div key={refusal.at + refusal.summary} className="space-y-0.5 text-xs">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span
              className={
                refusal.outcome === 'refused'
                  ? 'font-medium text-warning-foreground'
                  : 'font-medium'
              }
            >
              {refusalOutcomes[refusal.outcome]}
              {refusal.decidedBy === 'policy'
                ? ' by your autonomy setting'
                : ''}
            </span>
            <span className="font-mono text-2xs [overflow-wrap:anywhere]">
              {refusal.summary}
            </span>
          </p>
          <p className="text-muted-foreground">{refusal.allowedBy}</p>
        </div>
      ))}
    </section>
  );
}
