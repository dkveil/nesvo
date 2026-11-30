import { GitBranch as GitBranchIcon, GitFork } from 'lucide-react';
import type { GitBranch, SessionWorktree } from '@nesvo/contracts';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui/badge';
import { Hint } from '@/shared/ui/tooltip';

export function BranchChip({
  branch,
  worktree,
}: {
  branch: GitBranch | null;
  worktree?: SessionWorktree;
}) {
  if (worktree)
    return (
      <Hint label={`Session worktree · ${worktree.branch}`}>
        <Badge data-branch-kind="worktree" className="max-w-48">
          <GitFork aria-hidden="true" />
          <span className="sr-only">Worktree branch </span>
          <span>{worktree.branch}</span>
        </Badge>
      </Hint>
    );
  const shown = branch;
  if (!shown || shown.kind === 'none') return null;
  const detached = shown.kind === 'detached';
  const label = detached
    ? `Detached HEAD at ${shown.sha}`
    : `Git branch ${shown.name}`;
  return (
    <Hint label={label}>
      <Badge data-branch-kind={shown.kind} className="max-w-48">
        <GitBranchIcon aria-hidden="true" />
        <span className="sr-only">
          {detached ? 'Detached HEAD at ' : 'Git branch '}
        </span>
        <span className={cn(detached && 'font-mono')}>
          {detached ? shown.sha : shown.name}
        </span>
      </Badge>
    </Hint>
  );
}
