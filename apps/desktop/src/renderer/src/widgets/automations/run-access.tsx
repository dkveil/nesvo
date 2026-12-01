import { InlineCode } from '@/shared/ui/inline-code';
import {
  scheduledJobPermissionLabels,
  type ScheduledJobRefusal,
} from '@nesvo/contracts';
import type { ScheduledJob, ScheduledJobRun } from '@/entities/scheduled-job';
import { SectionLabel } from '@/shared/ui/section-label';
import { HelperText } from '@/shared/ui/helper-text';
import { List, ListItem } from '@/shared/ui/list';
import { Separator } from '@/shared/ui/separator';
import { Text } from '@/shared/ui/text';
import { accessSummary } from './run-access-text';

const refusalOutcomes: Record<ScheduledJobRefusal['outcome'], string> = {
  refused: 'Refused',
  'allowed-once': 'Allowed once',
  'always-allowed': 'Always allowed',
};

const Rule = ({ pattern }: { pattern: string }) => (
  <InlineCode>{pattern}</InlineCode>
);

export function JobAccess({ job }: { job: ScheduledJob }) {
  if (job.mode === 'read-only') return null;
  return (
    <section aria-label="Access" className="space-y-1.5" data-job-access="">
      <SectionLabel>Access</SectionLabel>
      <HelperText>{accessSummary(job)}</HelperText>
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
    <>
      <Separator />
      <section aria-label="Rules used" className="space-y-2" data-run-access="">
        <SectionLabel>Rules used</SectionLabel>
        {run.choicesUsed?.length ? (
          <HelperText data-run-choices="">
            Relied on{' '}
            {run.choicesUsed
              .map(name => scheduledJobPermissionLabels[name])
              .join(', ')}
            .
          </HelperText>
        ) : null}
        <List className="space-y-1.5">
          {run.ruleUses?.map(use => (
            <ListItem key={use.tool + use.pattern}>
              <Text size="xs" className="flex flex-wrap items-baseline gap-x-2">
                <Rule pattern={use.pattern} />
                <Text tone="muted" tabular>
                  {use.count}×
                </Text>
              </Text>
            </ListItem>
          ))}
          {run.refusals?.map(refusal => (
            <ListItem key={refusal.at + refusal.summary}>
              <Text
                as="p"
                size="xs"
                className="flex flex-wrap items-baseline gap-x-2"
              >
                <Text
                  tone={refusal.outcome === 'refused' ? 'warning' : undefined}
                >
                  {refusalOutcomes[refusal.outcome]}
                  {refusal.decidedBy === 'policy' ? ' by your setting' : ''}
                </Text>
                <Text size="2xs" mono className="min-w-0 truncate">
                  {refusal.summary}
                </Text>
              </Text>
              {refusal.outcome === 'refused' && (
                <Text as="p" size="xs" tone="muted">
                  {refusal.allowedBy}
                </Text>
              )}
            </ListItem>
          ))}
        </List>
      </section>
    </>
  );
}
