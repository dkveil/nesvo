import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { Panel } from '@/shared/ui/panel';
import { SectionLabel } from '@/shared/ui/section-label';
import type { Tone } from '@/entities/status/tone';
import { useState } from 'react';
import type { WorktreeRecipeRun } from '@nesvo/contracts';
import { recipeRunStatusLabels } from '@/entities/worktree-recipe';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';
import { RecipeContents } from './recipe-contents';
import { RecipeSteps } from './recipe-steps';
import type { SessionWorktreeRecipe } from './use-session-worktree-recipe';

type WorktreeRecipeCardProps = SessionWorktreeRecipe & {
  run: WorktreeRecipeRun;
  enabled: boolean;
};

const runTone = (run: WorktreeRecipeRun): Tone | 'loading' =>
  run.status === 'running'
    ? 'loading'
    : run.status === 'ready'
      ? 'success'
      : run.status === 'failed'
        ? 'error'
        : run.status === 'stopped' || run.status === 'interrupted'
          ? 'warning'
          : 'info';

function ApprovalCard({
  run,
  enabled,
  pending,
  error,
  decide,
}: WorktreeRecipeCardProps) {
  return (
    <Panel
      surface="raised"
      aria-label="Worktree recipe approval"
      className="space-y-3 p-4"
    >
      <HelperText>Worktree recipe</HelperText>
      <SectionLabel as="h2" emphasis>
        Prepare this worktree with {run.recipe.name}?
      </SectionLabel>
      <HelperText>
        Commands run on this computer with the host account’s permissions.
        Approval covers this exact version for this repository checkout; any
        change asks again. Queued messages wait until the recipe finishes or you
        skip it.
      </HelperText>
      <RecipeContents
        recipe={run.recipe}
        repositoryScript={run.repositoryScript}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={!enabled || pending}
          onClick={() => decide('approve')}
        >
          Approve and run
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!enabled || pending}
          onClick={() => decide('skip')}
        >
          Skip recipe
        </Button>
      </div>
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
    </Panel>
  );
}

export function WorktreeRecipeCard(props: WorktreeRecipeCardProps) {
  const { run, enabled, pending, error, decide } = props;
  const [showOutput, setShowOutput] = useState(false);
  if (run.status === 'needs-approval' && !run.released)
    return <ApprovalCard {...props} />;
  const retry =
    !run.released &&
    (run.status === 'failed' ||
      run.status === 'stopped' ||
      run.status === 'interrupted');
  const ports = run.resources?.ports ?? [];
  return (
    <Panel
      surface="raised"
      aria-label="Worktree recipe"
      className="space-y-2 px-3 py-2.5"
    >
      <StatusMessage
        variant="notice"
        tone={runTone(run)}
        actions={
          <>
            {run.status === 'running' && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={!enabled || pending}
                onClick={() => decide('stop')}
              >
                Stop setup
              </Button>
            )}
            {retry && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={!enabled || pending}
                onClick={() => decide('approve')}
              >
                Run again
              </Button>
            )}
            {run.steps.length > 0 && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                aria-expanded={showOutput}
                onClick={() => setShowOutput(value => !value)}
              >
                {showOutput ? 'Hide details' : 'Details'}
              </Button>
            )}
          </>
        }
      >
        {recipeRunStatusLabels[run.status]} · {run.recipe.name}
        {ports.length > 0 && !run.released && (
          <Text mono tone="muted">
            {' '}
            {ports.map(port => `:${port}`).join(' ')}
          </Text>
        )}
        {run.released && <Text tone="muted"> · resources released</Text>}
      </StatusMessage>
      {(showOutput || run.status === 'running') && (
        <RecipeSteps run={run} showOutput={showOutput} />
      )}
      {run.error && (
        <StatusMessage tone="error" className="whitespace-pre-wrap">
          {run.error}
        </StatusMessage>
      )}
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
    </Panel>
  );
}
