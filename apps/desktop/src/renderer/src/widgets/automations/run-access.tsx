import {
  scheduledJobPermissionLabels,
  type ScheduledJobRefusal,
} from '@nesvo/contracts';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import { SectionLabel } from '@/shared/ui/section-label';
import { accessSummary } from './run-access-text';

const refusalOutcomes: Record<ScheduledJobRefusal['outcome'], string> = {
  refused: 'Refused',
  'allowed-once': 'Allowed once',
  'always-allowed': 'Always allowed',
};

const Rule = ({ pattern }: { pattern: string }) => (
  <code className="rounded-sm bg-accent px-1 py-0.5 font-mono text-2xs">
    {pattern}
  </code>
);

export function JobAccess({ job }: { job: ScheduledJob }) {
  if (job.mode === 'read-only') return null;
  return (
    <section aria-label="Access" className="space-y-1.5" data-job-access="">
      <SectionLabel className="px-0">Access</SectionLabel>
      <p className="text-xs text-muted-foreground">{accessSummary(job)}</p>
      {job.mode !== 'full-access' && job.rules.length > 0 && (
        <p className="flex flex-wrap gap-1" aria-label="Allow rules">
          {job.rules.map(rule => (
            <Rule
              key={rule.tool + rule.pattern}
              pattern={rule.deny ? 'Deny ' + rule.pattern : rule.pattern}
            />
          ))}
        </p>
      )}
    </section>
  );
}

export function RunAccess({ run }: { run: ScheduledJobRun }) {
  if (
    !run.ruleUses?.length &&
    !run.refusals?.length &&
    !run.choicesUsed?.length
  )
    return null;
  return (
    <section
      aria-label="Rules used"
      className="space-y-2 border-t pt-3"
      data-run-access=""
    >
      <SectionLabel className="px-0">Rules used</SectionLabel>
      {run.choicesUsed?.length ? (
        <p className="text-xs text-muted-foreground" data-run-choices="">
          Relied on{' '}
          {run.choicesUsed
            .map(name => scheduledJobPermissionLabels[name])
            .join(', ')}
          .
        </p>
      ) : null}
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
