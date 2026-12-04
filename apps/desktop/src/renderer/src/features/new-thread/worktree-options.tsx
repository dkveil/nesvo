import type { ReactNode } from 'react';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

export type WorktreeTarget = 'folder' | 'new' | 'existing';

export type WorktreeOptionsProps = {
  target: WorktreeTarget;
  disabled?: boolean;
  branch: string;
  branchValid: boolean;
  onBranchChange: (branch: string) => void;
  taskFields?: ReactNode;
  preview?: ReactNode;
  existing?: ReactNode;
};

export function WorktreeOptions({
  target,
  disabled = false,
  branch,
  branchValid,
  onBranchChange,
  taskFields,
  preview,
  existing,
}: WorktreeOptionsProps) {
  if (target === 'folder') return null;
  return (
    <div className="space-y-2" data-worktree-options={target}>
      {target === 'new' && (
        <>
          <Field
            id="thread-worktree-branch"
            label="Branch name (optional)"
            hint="Starts from the current commit with tracked files only."
            messages={
              branchValid
                ? []
                : [
                    {
                      severity: 'error',
                      message: 'Use a valid Git branch name.',
                    },
                  ]
            }
          >
            <Input
              id="thread-worktree-branch"
              aria-describedby={
                branchValid
                  ? 'thread-worktree-branch-hint'
                  : 'thread-worktree-branch-messages'
              }
              aria-invalid={!branchValid}
              placeholder="Generate a branch name"
              value={branch}
              maxLength={200}
              spellCheck={false}
              disabled={disabled}
              onChange={event => onBranchChange(event.target.value)}
            />
          </Field>
          {taskFields}
          {preview}
        </>
      )}
      {target === 'existing' && existing}
    </div>
  );
}
