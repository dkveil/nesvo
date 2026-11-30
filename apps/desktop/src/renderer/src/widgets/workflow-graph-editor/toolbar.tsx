import {
  Eye,
  BookOpen,
  Redo2,
  Save,
  Settings2,
  Share2,
  ShieldCheck,
  Undo2,
  Workflow,
  X,
} from 'lucide-react';
import { stepReviewFlags, type StartWorkflowTaskInput } from '@nesvo/contracts';
import type { Provider, ProviderStates } from '@/entities/session';
import { stepDefinitionOf } from '@/entities/workflow-graph';
import { StatusIcon } from '@/entities/status';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { DisabledHint } from '@/shared/ui/disabled-hint';
import { IconButton } from '@/shared/ui/icon-button';
import { Input } from '@/shared/ui/input';
import { Toolbar as ToolbarRow, ToolbarSeparator } from '@/shared/ui/panel';
import { StatusDot } from '@/shared/ui/status-dot';
import { Hint } from '@/shared/ui/tooltip';
import { RunPopover, type RunPermissions } from './run-popover';
import type { EditorState } from './use-editor-state';
import { StatusMessage } from '@/shared/ui/status-message';

type Props = {
  state: EditorState;
  directory: string;
  statuses: ProviderStates;
  issuesOpen: boolean;
  onToggleIssues: () => void;
  overlay: { available: boolean; on: boolean; onToggle: () => void };
  onRefreshProvider: (provider: Provider) => void;
  runPermissions?: RunPermissions | undefined;
  onRun: ((input: StartWorkflowTaskInput) => Promise<void>) | null;
  onShare: ((workflowName: string) => void) | null;
  onClose: () => void;
};

const scopeLabels = { global: 'Global', project: 'Project' } as const;

export function Toolbar({
  state,
  directory,
  statuses,
  issuesOpen,
  onToggleIssues,
  overlay,
  onRefreshProvider,
  onRun,
  runPermissions,
  onShare,
  onClose,
}: Props) {
  const errors = state.issues.filter(i => i.severity === 'error').length;
  const warnings = state.issues.length - errors;
  const settingsOpen = state.selection.kind === 'workflow';
  const saveState = state.saving
    ? 'Saving…'
    : state.dirty
      ? 'Unsaved changes'
      : state.document.hash
        ? 'Saved'
        : 'Not saved yet';
  const runBlocked = state.dirty
    ? 'Save the workflow before running it.'
    : !state.document.hash
      ? 'Save the workflow before running it.'
      : state.validation.hasErrors
        ? 'Fix the errors before running.'
        : null;
  const shareBlocked =
    state.dirty || !state.document.hash
      ? 'Save the workflow before sharing it.'
      : state.validation.hasErrors
        ? 'Fix the errors before sharing.'
        : '';
  return (
    <ToolbarRow
      label="Graph editor"
      className="h-auto min-h-10 flex-wrap gap-1.5 py-1 pr-1.5 pl-3"
    >
      <div className="flex min-w-0 flex-1 basis-56 items-center gap-1.5">
        <Workflow
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          variant="ghost"
          aria-label="Workflow name"
          data-editor-name
          value={state.document.name}
          placeholder="Untitled workflow"
          spellCheck={false}
          onChange={event =>
            state.setWorkflowFields({ name: event.target.value })
          }
          className="focus-ring w-56 min-w-0 rounded-control px-1.5 font-semibold placeholder:font-normal enabled:hover:bg-accent focus-visible:bg-accent"
        />
        <Badge appearance="outline" size="xs">
          {scopeLabels[state.document.scope]}
        </Badge>
        <StatusMessage
          icon={false}
          data-editor-save-state={
            state.saving ? 'saving' : state.dirty ? 'unsaved' : 'saved'
          }
          className="shrink-0 pl-1 [&>div]:flex [&>div]:items-center [&>div]:gap-1.5"
        >
          <StatusDot
            tone={
              state.dirty
                ? 'warning'
                : state.document.hash
                  ? 'success'
                  : 'neutral'
            }
          />
          {saveState}
        </StatusMessage>
      </div>
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-0.5">
        <IconButton
          label="Undo"
          shortcut="Ctrl Z"
          disabled={!state.canUndo}
          onClick={state.undo}
        >
          <Undo2 />
        </IconButton>
        <IconButton
          label="Redo"
          shortcut="Ctrl Y"
          disabled={!state.canRedo}
          onClick={state.redo}
        >
          <Redo2 />
        </IconButton>
        <ToolbarSeparator />
        {state.document.hash && (
          <IconButton
            label="Lessons & decisions"
            aria-pressed={state.selection.kind === 'memory'}
            onClick={() =>
              state.select({
                kind: state.selection.kind === 'memory' ? 'none' : 'memory',
              })
            }
          >
            <BookOpen />
          </IconButton>
        )}
        {overlay.available && (
          <Button
            type="button"
            variant="ghost"
            aria-pressed={overlay.on}
            selected={overlay.on}
            className="text-muted-foreground"
            onClick={overlay.onToggle}
          >
            <Eye />
            Last run
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          aria-pressed={settingsOpen}
          selected={settingsOpen}
          className="text-muted-foreground"
          onClick={() =>
            state.select(settingsOpen ? { kind: 'none' } : { kind: 'workflow' })
          }
        >
          <Settings2 />
          Settings
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={issuesOpen}
          selected={issuesOpen}
          className="text-muted-foreground"
          onClick={onToggleIssues}
        >
          <ShieldCheck />
          Validate
          {errors > 0 && (
            <span className="inline-flex items-center gap-0.5 text-error-foreground tabular-nums">
              <StatusIcon status="error" />
              {errors}
            </span>
          )}
          {warnings > 0 && (
            <span className="inline-flex items-center gap-0.5 text-warning-foreground tabular-nums">
              <StatusIcon status="warning" />
              {warnings}
            </span>
          )}
        </Button>
        {onShare && (
          <DisabledHint reason={shareBlocked}>
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground"
              disabled={!!shareBlocked}
              onClick={() => onShare(state.document.name)}
            >
              <Share2 />
              Share…
            </Button>
          </DisabledHint>
        )}
        {onRun && (
          <RunPopover
            workflowName={state.document.name}
            defaultMode={state.document.mode}
            currentSession={runPermissions?.currentSession}
            fullAccessEnabled={runPermissions?.fullAccessEnabled ?? false}
            lanesEnabled={Boolean(state.document.lanes)}
            directory={directory}
            specs={state.catalog.specs}
            statuses={statuses}
            blockedReason={runBlocked}
            reviewFlags={state.document.nodes.flatMap(node =>
              stepReviewFlags(stepDefinitionOf(node.step), {
                waive_human_gates: state.document.waiveHumanGates,
                child_limits: state.document.childLimits,
              }).map(flag => flag.message),
            )}
            onRefreshProvider={onRefreshProvider}
            onRun={onRun}
          />
        )}
        <Hint label="Save" shortcut="Ctrl S">
          <Button
            type="button"
            disabled={
              !state.dirty || state.saving || state.validation.hasErrors
            }
            onClick={() => void state.save()}
          >
            <Save />
            {state.saving ? 'Saving…' : 'Save'}
          </Button>
        </Hint>
        <ToolbarSeparator />
        <IconButton label="Close graph editor" onClick={onClose}>
          <X />
        </IconButton>
      </div>
    </ToolbarRow>
  );
}
