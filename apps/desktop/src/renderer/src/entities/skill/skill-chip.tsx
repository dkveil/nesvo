import type { SkillReference } from '@nesvo/contracts';
import { BookOpen, X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui/badge';
import { IconButton } from '@/shared/ui/icon-button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

type SkillChipProps = {
  skill?: SkillReference & { description?: string };
  hash?: string;
  sent?: boolean;
  onRemove?: () => void;
  removeDisabled?: boolean;
  className?: string;
};

const deliveryLabel = (skill: SkillReference, sent: boolean) => {
  if (skill.delivery === 'instructions')
    return sent
      ? 'Shared instructions · static snapshot for this message'
      : 'Shared instructions · validated static snapshot';
  return skill.delivery === 'native' ? 'Native skill' : '';
};

export function SkillChip({
  skill,
  hash,
  sent = false,
  onRemove,
  removeDisabled = false,
  className,
}: SkillChipProps) {
  const contentHash = skill?.contentHash ?? hash;
  const details = skill
    ? [
        skill.description,
        `${skill.source} · ${skill.path}`,
        skill.origins?.join(', '),
        deliveryLabel(skill, sent),
        contentHash ? `SHA-256: ${contentHash}` : '',
      ].filter(Boolean)
    : ['A skill was requested, but its source was not resolved.'];
  const label = skill
    ? `${sent ? 'Requested' : 'Selected'} skill: ${skill.name}`
    : 'Unresolved skill request';
  return (
    <span
      data-slot="skill-chip"
      className={cn('flex min-w-0 items-center gap-0.5', className)}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            tabIndex={0}
            aria-label={label}
            className="focus-ring max-w-full min-w-0 bg-highlight text-foreground"
          >
            <BookOpen aria-hidden="true" />
            <span>{skill?.name ?? 'Requested skill'}</span>
            {skill?.delivery === 'instructions' && (
              <span className="text-muted-foreground">Shared instructions</span>
            )}
          </Badge>
        </TooltipTrigger>
        <TooltipContent panel className="space-y-0.5 whitespace-pre-line">
          {details.join('\n')}
        </TooltipContent>
      </Tooltip>
      {onRemove && (
        <IconButton
          label="Remove skill"
          size={24}
          disabled={removeDisabled}
          onClick={onRemove}
        >
          <X />
        </IconButton>
      )}
    </span>
  );
}
