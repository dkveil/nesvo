import { useId, useState } from 'react';
import { Play } from 'lucide-react';
import {
  providerModelMatches,
  type SessionMode,
  type StartWorkflowTaskInput,
  type TaskSpecSummary,
} from '@nesvo/contracts';
import {
  errorDetail,
  modeLabel,
  providers,
  type Provider,
  type ProviderStates,
} from '@/entities/session';
import { ModelPicker } from '@/features/new-thread/model-picker';
import {
  modelEfforts,
  resolveEffort,
} from '@/features/new-thread/reasoning-effort';
import { resolveGate } from '@/features/new-thread/workflow-choice';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { Field } from '@/shared/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusMessage } from '@/shared/ui/status-message';
import { Switch } from '@/shared/ui/switch';

export type RunPermissions = {
  currentSession?:
    { provider: Provider; model: string; mode: SessionMode } | undefined;
  fullAccessEnabled: boolean;
};

type Props = RunPermissions & {
  workflowName: string;
  lanesEnabled: boolean;
  defaultMode?: SessionMode | undefined;
  directory: string;
  specs: TaskSpecSummary[];
  statuses: ProviderStates;
  blockedReason: string | null;
  reviewFlags?: readonly string[];
  onRefreshProvider: (provider: Provider) => void;
  onRun: (input: StartWorkflowTaskInput) => Promise<void>;
};

type Pick = { provider: Provider; model: string; effort: string };

const specLabel = (spec: TaskSpecSummary) =>
  spec.title ?? spec.source.path.split(/[\\/]/).at(-1) ?? spec.source.path;

const readyProvider = (statuses: ProviderStates): Provider =>
  providers.find(provider => statuses[provider].status?.status === 'ready') ??
  'Codex';

const initialPick = (statuses: ProviderStates): Pick => {
  const provider = readyProvider(statuses);
  const model = statuses[provider].status?.models[0]?.id ?? '';
  return {
    provider,
    model,
    effort: '',
  };
};

export function RunPopover({
  workflowName,
  lanesEnabled,
  defaultMode,
  currentSession,
  fullAccessEnabled,
  directory,
  specs,
  statuses,
  blockedReason,
  reviewFlags = [],
  onRefreshProvider,
  onRun,
}: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [specPath, setSpecPath] = useState('');
  const [pick, setPick] = useState<Pick | null>(null);
  const [selectedMode, setSelectedMode] = useState<SessionMode | null>(null);
  const [isolation, setIsolation] = useState(false);
  const [full, setFull] = useState(false);
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState('');
  const mine = specs.filter(spec => spec.workflow === workflowName);
  const chosenSpec =
    mine.find(spec => spec.source.path === specPath) ?? mine[0] ?? null;
  const existing =
    currentSession &&
    statuses[currentSession.provider].status?.models.some(model =>
      providerModelMatches(model, currentSession.model),
    )
      ? currentSession
      : undefined;
  const current =
    pick ?? (existing ? { ...existing, effort: '' } : initialPick(statuses));
  const status = statuses[current.provider].status;
  const refusal = (mode: SessionMode) =>
    status?.modeRefusals?.[mode] ??
    (mode === 'full-access' && !fullAccessEnabled
      ? 'Full access is off on this computer.'
      : null);
  const offered = status?.modes ?? [];
  const modes = offered.filter(mode => !refusal(mode));
  const preferred =
    defaultMode ??
    (currentSession?.provider === current.provider
      ? currentSession.mode
      : undefined);
  const mode =
    (selectedMode && modes.includes(selectedMode) ? selectedMode : undefined) ??
    (preferred && preferred !== 'full-access' && modes.includes(preferred)
      ? preferred
      : undefined) ??
    (modes.includes('read-only')
      ? 'read-only'
      : modes.find(mode => mode !== 'full-access'));
  const providerReady =
    statuses[current.provider].status?.status === 'ready' && !!current.model;
  const gate = resolveGate(null, current.provider, statuses);
  const reason =
    blockedReason ??
    (!chosenSpec
      ? 'No task spec names this workflow. Add one in .agents/tasks with a workflow field.'
      : !providerReady
        ? `${current.provider} is not ready on this computer.`
        : !mode
          ? 'This provider did not report an available permission mode.'
          : null);
  const start = async () => {
    if (!chosenSpec || !mode || reason) return;
    setStarting(true);
    setFailure('');
    const effort = resolveEffort(
      modelEfforts(statuses[current.provider], current.model),
      current.effort,
    );
    const input: StartWorkflowTaskInput = {
      specPath: chosenSpec.source.path,
      workflowName,
      ...(full && lanesEnabled ? { forceFullLane: true } : {}),
      provider: current.provider,
      model: current.model,
      ...(effort ? { effort } : {}),
      mode,
      directory,
      isolation: isolation ? 'worktree' : 'none',
      gateProvider: gate.provider,
      gateModel: gate.model,
    };
    try {
      await onRun(input);
      setOpen(false);
    } catch (error) {
      setFailure(errorDetail(error));
    } finally {
      setStarting(false);
    }
  };
  return (
    <Popover
      open={open}
      onOpenChange={next => {
        setOpen(next);
        if (next) setSelectedMode(null);
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label="Run workflow">
          <Play />
          Run
        </Button>
      </PopoverTrigger>
      <PopoverContent
        surface="solid"
        align="end"
        size="md"
        className="space-y-3"
        aria-label="Run workflow"
      >
        <div className="space-y-1">
          <h3 className="text-ui font-semibold">Run {workflowName}</h3>
          <p className="text-2xs leading-4 text-muted-foreground">
            Starts a task from a spec using a permission mode reported by the
            author provider. The workflow controls when checks run.
          </p>
        </div>
        <Field id={`${id}-spec`} label="Task spec">
          <Select
            value={chosenSpec?.source.path ?? ''}
            onValueChange={setSpecPath}
            disabled={mine.length === 0}
          >
            <SelectTrigger id={`${id}-spec`} className="w-full">
              <SelectValue placeholder="No spec for this workflow" />
            </SelectTrigger>
            <SelectContent>
              {mine.map(spec => (
                <SelectItem key={spec.source.path} value={spec.source.path}>
                  {specLabel(spec)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {lanesEnabled && (
          <Field id={`${id}-full`} label="Use full lane">
            <Switch
              id={`${id}-full`}
              checked={full}
              onCheckedChange={setFull}
            />
          </Field>
        )}
        <Field id={`${id}-author`} label="Author" as="span">
          <div className="flex items-center gap-2">
            <ModelPicker
              provider={current.provider}
              model={current.model}
              effort={current.effort}
              statuses={statuses}
              onChange={(provider, model, effort) => {
                if (provider !== current.provider) setSelectedMode(null);
                setPick({ provider, model, effort });
              }}
              onRefreshProvider={onRefreshProvider}
            />
          </div>
        </Field>
        <Field id={`${id}-mode`} label="Permission mode">
          <Select
            value={mode ?? ''}
            onValueChange={value =>
              setSelectedMode(modes.find(mode => mode === value) ?? null)
            }
            disabled={!modes.length}
          >
            <SelectTrigger id={`${id}-mode`} className="w-full">
              <SelectValue placeholder="No reported modes" />
            </SelectTrigger>
            <SelectContent>
              {offered.map(mode => (
                <SelectItem key={mode} value={mode} disabled={!!refusal(mode)}>
                  {refusal(mode) ?? modeLabel(current.provider, mode)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field
          id={`${id}-isolation`}
          label="Isolate in a Git worktree"
          layout="switch"
        >
          <Switch
            id={`${id}-isolation`}
            checked={isolation}
            onCheckedChange={setIsolation}
          />
        </Field>
        {reviewFlags.length > 0 && (
          <Disclosure
            title="Review flags"
            triggerLabel="Review flags"
            triggerTone="muted"
            meta={reviewFlags.length}
            contentClassName="space-y-1.5 px-2"
          >
            {reviewFlags.map(flag => (
              <p key={flag}>{flag}</p>
            ))}
          </Disclosure>
        )}
        {(reason || failure) && (
          <StatusMessage tone={failure ? 'error' : 'info'}>
            {failure || reason}
          </StatusMessage>
        )}
        <div className="flex justify-end">
          <Button
            type="button"
            disabled={!!reason || starting}
            onClick={() => void start()}
          >
            <Play />
            {starting ? 'Starting…' : 'Start task'}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
