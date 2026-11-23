import {
  scheduledJobPermissionNames,
  type ScheduledJobPermissionName,
  type ScheduledJobRefusal,
} from '@nesvo/contracts';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import { modeLabel } from '@/entities/session';
import { shortHash } from '@/features/edit-automation';
import { SectionLabel } from '@/shared/ui/section-label';
import { Hint } from '@/shared/ui/tooltip';

const workspacePhrases: Record<ScheduledJob['workspace'], string> = {
  worktree: 'in a managed worktree',
  repository: 'in the repository folder',
  'self-managed': 'in a worktree the task creates',
};

const pushPhrases: Record<ScheduledJobPermissionName, string> = {
  pushBranches: 'pushes branches',
  forcePush: 'force pushes',
  pushDefaultBranch: 'pushes the default branch',
};

const refusalOutcomes: Record<ScheduledJobRefusal['outcome'], string> = {
  refused: 'Refused',
  'allowed-once': 'Allowed once',
  'always-allowed': 'Always allowed',
};

const providerOf = (job: Pick<ScheduledJob, 'provider'>) =>
  job.provider === 'claude' ? 'Claude Code' : 'Codex';

const Rule = ({ pattern }: { pattern: string }) => (
  <code className="rounded-sm bg-accent px-1 py-0.5 font-mono text-2xs">
    {pattern}
  </code>
);

export const accessSummary = (job: ScheduledJob) => {
  const pushes = scheduledJobPermissionNames
    .filter(name => job.permissions[name])
    .map(name => pushPhrases[name]);
  return [
    `${modeLabel(providerOf(job), job.mode)} ${workspacePhrases[job.workspace]}`,
    ...(job.mode === 'full-access'
      ? []
      : [pushes.length ? pushes.join(', ') : 'every push asks first']),
    job.concurrency === 'queue' ? 'waits for the previous run' : '',
  ]
    .filter(Boolean)
    .join(' · ');
};

export function JobAccess({ job }: { job: ScheduledJob }) {
  if (job.mode === 'read-only') return null;
  return (
    <section aria-label="Access" className="space-y-1.5" data-job-access="">
      <SectionLabel className="px-0">Access</SectionLabel>
      <p className="text-xs text-muted-foreground">{accessSummary(job)}</p>
      {job.mode !== 'full-access' && job.rules.length > 0 && (
        <p className="flex flex-wrap gap-1" aria-label="Allow rules">
          {job.rules.map(rule => (
            <Rule key={rule.tool + rule.pattern} pattern={rule.pattern} />
          ))}
        </p>
      )}
    </section>
  );
}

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
                value: (
                  <Hint label={run.approvedHash}>
                    <span className="font-mono">
                      {shortHash(run.approvedHash)}
                    </span>
                  </Hint>
                ),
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

export function RunAccess({ run }: { run: ScheduledJobRun }) {
  if (!run.ruleUses?.length && !run.refusals?.length) return null;
  return (
    <section
      aria-label="Rules used"
      className="space-y-2 border-t pt-3"
      data-run-access=""
    >
      <SectionLabel className="px-0">Rules used</SectionLabel>
      <ul className="space-y-1.5">
        {run.ruleUses?.map(use => (
          <li
            key={use.tool + use.pattern}
            className="flex flex-wrap items-baseline gap-x-2 text-xs"
          >
            <Rule pattern={use.pattern} />
            <span className="text-muted-foreground tabular-nums">
              {use.count}×
            </span>
          </li>
        ))}
        {run.refusals?.map(refusal => (
          <li key={refusal.at + refusal.summary} className="text-xs">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span
                className={
                  refusal.outcome === 'refused'
                    ? 'text-warning-foreground'
                    : undefined
                }
              >
                {refusalOutcomes[refusal.outcome]}
                {refusal.decidedBy === 'policy' ? ' by your setting' : ''}
              </span>
              <span className="min-w-0 truncate font-mono text-2xs">
                {refusal.summary}
              </span>
            </p>
            {refusal.outcome === 'refused' && (
              <p className="text-muted-foreground">{refusal.allowedBy}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
