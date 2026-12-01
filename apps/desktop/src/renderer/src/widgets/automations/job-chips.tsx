import { CalendarClock, Cloud, Monitor, SquareDashed } from 'lucide-react';
import type { Computer } from '@nesvo/contracts';
import {
  scheduleSummary,
  sessionProviders,
  type ScheduledJob,
} from '@/entities/scheduled-job';
import {
  directoryLabel,
  effortLabel,
  modelLabel,
  ProviderGlyph,
} from '@/entities/session';
import { ProjectChip } from '@/shared/ui/project-chip';
import { Badge } from '@/shared/ui/badge';
import { Hint } from '@/shared/ui/tooltip';

export function ComputerChip({ computer }: { computer: Computer | undefined }) {
  const Icon = computer?.kind === 'ssh' ? Cloud : Monitor;
  return (
    <Badge>
      <Icon aria-hidden="true" />
      <span>{computer?.name ?? 'Local'}</span>
    </Badge>
  );
}

export function FolderChip({ directory }: { directory: string }) {
  const path = directory.trim();
  return (
    <Hint label={path || 'Isolated folder'}>
      <Badge>
        {path ? (
          <ProjectChip label={directoryLabel(path)} />
        ) : (
          <SquareDashed aria-hidden="true" />
        )}
        <span>{path ? directoryLabel(path) : 'Isolated folder'}</span>
      </Badge>
    </Hint>
  );
}

export function ModelChip({
  job,
}: {
  job: Pick<ScheduledJob, 'provider' | 'model' | 'effort'>;
}) {
  const provider = sessionProviders[job.provider];
  return (
    <Hint
      label={`${provider} · ${modelLabel(job.model)}${job.effort ? ` · ${effortLabel(job.effort)}` : ''}`}
    >
      <Badge>
        <ProviderGlyph provider={provider} />
        <span>{modelLabel(job.model)}</span>
        {job.effort && <span>{effortLabel(job.effort)}</span>}
      </Badge>
    </Hint>
  );
}

export function ScheduleChip({ job }: { job: ScheduledJob }) {
  const summary = scheduleSummary(job);
  return (
    <Hint label={summary}>
      <Badge className="max-w-full">
        <CalendarClock aria-hidden="true" />
        <span>{summary}</span>
      </Badge>
    </Hint>
  );
}
