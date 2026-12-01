import { List, ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';
import type { WorktreeRecipeRun, WorktreeRecipeStep } from '@nesvo/contracts';
import {
  recipeStepLabels,
  recipeStepStatusLabels,
} from '@/entities/worktree-recipe';
import { CodeBlock } from '@/shared/ui/code-block';
import { StatusDot } from '@/shared/ui/status-dot';

type RecipeStepsProps = {
  run: WorktreeRecipeRun;
  showOutput: boolean;
};

const stepTone = (status: WorktreeRecipeStep['status']) =>
  status === 'completed'
    ? 'success'
    : status === 'failed' || status === 'timed-out'
      ? 'error'
      : status === 'running'
        ? 'info'
        : 'neutral';

export function RecipeSteps({ run, showOutput }: RecipeStepsProps) {
  const visible = run.steps.filter(
    step => step.output && (showOutput || step.status === 'running'),
  );
  return (
    <div className="space-y-2">
      <List ordered aria-label="Recipe steps" className="space-y-1">
        {run.steps.map(step => (
          <ListItem key={step.kind} className="flex items-center gap-2">
            <StatusDot
              tone={stepTone(step.status)}
              variant={step.status === 'running' ? 'spinner' : 'solid'}
            />
            <Text size="xs" relaxed className="min-w-0 truncate">
              {recipeStepLabels[step.kind]}
            </Text>
            <Text size="xs" relaxed tone="muted">
              {recipeStepStatusLabels[step.status]}
              {step.exitCode !== null && step.status !== 'completed'
                ? ` · exit code ${step.exitCode}`
                : ''}
            </Text>
          </ListItem>
        ))}
      </List>
      {visible.map(step => (
        <CodeBlock
          key={step.kind}
          label={`${recipeStepLabels[step.kind]} output${step.truncated ? ' (last 64 KiB)' : ''}`}
          code={step.output}
          wrap
          maxHeightClassName="max-h-60"
        />
      ))}
    </div>
  );
}
