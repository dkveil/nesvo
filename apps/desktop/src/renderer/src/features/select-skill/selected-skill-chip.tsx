import type { SkillReference } from '@nesvo/contracts';
import { SkillChip } from '@/entities/skill/skill-chip';

type Props = {
  skill: SkillReference & { description?: string };
  onRemove: () => void;
  disabled?: boolean;
};

export function SelectedSkillChip({ skill, onRemove, disabled }: Props) {
  return (
    <SkillChip
      skill={skill}
      onRemove={onRemove}
      removeDisabled={disabled}
      className="mb-2"
    />
  );
}
