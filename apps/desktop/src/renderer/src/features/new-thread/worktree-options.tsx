import type { ReactNode } from 'react';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { SectionLabel } from '@/shared/ui/section-label';
import { SegmentedControl } from '@/shared/ui/segmented-control';

export type WorktreeTarget = 'folder' | 'new' | 'existing';

export type WorktreeOptionsProps = {
  target: WorktreeTarget;
  existingAvailable: boolean;
  disabled?: boolean;
  branch: string;
  branchValid: boolean;
  onTargetChange: (target: WorktreeTarget) => void;
  onBranchChange: (branch: string) => void;
  taskFields?: ReactNode;
  preview?: ReactNode;
  existing?: ReactNode;
};

export function WorktreeOptions({
  target,
  existingAvailable,
  disabled = false,
  branch,
  branchValid,
  onTargetChange,
  onBranchChange,
  taskFields,
  preview,
  existing,
}: WorktreeOptionsProps) {
  return (
    <div className="space-y-2" data-worktree-options={target}>
      <SectionLabel>Work in</SectionLabel>
      <SegmentedControl
        label="Work in"
        size="md"
        fullWidth
        disabled={disabled}
        value={target}
        onChange={onTargetChange}
        options={[
          { value: 'folder', label: 'This folder' },
          { value: 'new', label: 'New worktree' },
          ...(existingAvailable
            ? [{ value: 'existing' as const, label: 'Existing worktree' }]
            : []),
        ]}
      />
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
