import { useEffect, useState } from 'react';
import {
  sessionControlLimits,
  type Computer,
  type CoordinatorPolicy,
  type DesktopApi,
  type Provider,
  type SessionMode,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Field } from '@/shared/ui/field';
import { InlineNotice } from '@/shared/ui/inline-notice';
import { Input } from '@/shared/ui/input';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { SkeletonList } from '@/shared/ui/skeleton';
import { StatusMessage } from '@/shared/ui/status-message';
import { CoordinatorWakeSetting } from '@/widgets/delegations/coordinator-wake';
import { useCoordinatorWake } from '@/widgets/delegations/use-coordinator-wake';
import { Switch } from '@/shared/ui/switch';
import { WorkflowLaunchSettings } from './workflow-launches';

type SessionControlSettingsProps = {
  computer: Computer | undefined;
  api: Pick<
    DesktopApi,
    | 'readSessionControlPolicy'
    | 'saveSessionControlPolicy'
    | 'readWorkflowLaunchPolicy'
    | 'saveWorkflowLaunchPolicy'
    | 'readCoordinatorWake'
    | 'setCoordinatorWake'
    | 'continueCoordinatorDelivery'
  >;
};

const PROVIDERS: Provider[] = ['Claude Code', 'Codex'];
const CHILD_MODES: { mode: SessionMode; label: string }[] = [
  { mode: 'read-only', label: 'Plan / Read-only' },
  { mode: 'accept-edits', label: 'Accept edits' },
  { mode: 'supervised', label: 'Workspace edits' },
  { mode: 'auto', label: 'Auto' },
];

const unavailableReason = (computer: Computer | undefined) => {
  if (!computer) return 'Choose a computer.';
  if (computer.status !== 'connected')
    return `${computer.name} is offline. Connect it to change session control.`;
  if (!computer.capabilities.includes('session-control'))
    return 'Update this computer’s Nesvo host and reconnect to let sessions coordinate other sessions.';
  return '';
};

const toggled = <T,>(values: T[], value: T, on: boolean) =>
  on ? [...new Set([...values, value])] : values.filter(item => item !== value);

const parseModels = (text: string) =>
  text
    .split(',')
    .map(model => model.trim())
    .filter(Boolean);

export function SessionControlSettings({
  computer,
  api,
}: SessionControlSettingsProps) {
  const unavailable = unavailableReason(computer);
  const hostId = computer?.id ?? 'local';
  const orchestration = computer?.capabilities.includes(
    'coordinator-orchestration',
  );
  const wake = useCoordinatorWake(
    orchestration && !unavailable ? api : undefined,
    hostId,
    null,
  );
  const [policy, setPolicy] = useState<CoordinatorPolicy | null>(null);
  const [models, setModels] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (unavailable) return;
    let current = true;
    api.readSessionControlPolicy(hostId).then(
      loaded => {
        if (!current) return;
        setPolicy(loaded);
        setModels(loaded.models.join(', '));
      },
      failure => {
        if (current) setError(errorDetail(failure));
      },
    );
    return () => {
      current = false;
    };
  }, [api, hostId, unavailable]);
  if (unavailable) return <InlineNotice>{unavailable}</InlineNotice>;
  if (!policy)
    return error ? (
      <StatusMessage tone="error">{error}</StatusMessage>
    ) : (
      <SkeletonList label="Loading session control" rows={3} />
    );
  const save = async (next: CoordinatorPolicy) => {
    const previous = policy;
    setPolicy(next);
    setPending(true);
    setError('');
    try {
      const saved = await api.saveSessionControlPolicy(next, hostId);
      setPolicy(saved);
      setModels(saved.models.join(', '));
    } catch (failure) {
      setPolicy(previous);
      setError(errorDetail(failure));
    } finally {
      setPending(false);
    }
  };
  const locked = pending || !policy.enabled;
  const workersAvailable = computer?.capabilities.includes(
    'coordinator-workers',
  );
  return (
    <div className="space-y-6">
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      <SettingsSection
        title="Coordination"
        description={`Set how sessions on ${computer?.name ?? 'this computer'} coordinate their children.`}
      >
        <SettingsRow
          title={
            <label htmlFor="session-control-enabled">
              Let sessions coordinate sessions
            </label>
          }
          description="New Codex sessions get the tools when they start. Claude Code sessions get them on every turn."
        >
          <Switch
            id="session-control-enabled"
            checked={policy.enabled}
            disabled={pending}
            onCheckedChange={enabled => void save({ ...policy, enabled })}
          />
        </SettingsRow>
        {orchestration && (
          <CoordinatorWakeSetting
            id="computer-coordinator-wake"
            label="Resume coordinators when children finish"
            control={wake}
          />
        )}
        {workersAvailable && (
          <>
            <SettingsRow
              title={
                <label htmlFor="coordinator-group-size">
                  Maximum group size
                </label>
              }
              description="Includes the coordinator, its active workers and the workflows it started."
            >
              <Input
                key={policy.groupSize}
                id="coordinator-group-size"
                type="number"
                min={2}
                max={sessionControlLimits.groupSize}
                step={1}
                className="w-20"
                defaultValue={policy.groupSize}
                disabled={pending}
                onBlur={event => {
                  const size = event.target.valueAsNumber;
                  if (
                    !Number.isInteger(size) ||
                    size < 2 ||
                    size > sessionControlLimits.groupSize
                  ) {
                    event.target.value = String(policy.groupSize);
                  } else if (size !== policy.groupSize) {
                    void save({ ...policy, groupSize: size });
                  }
                }}
              />
            </SettingsRow>
            <SettingsRow
              title={
                <label htmlFor="coordinator-nested">
                  One level of subdelegation
                </label>
              }
              description="Allow a direct child to coordinate workers within the same group limit."
            >
              <Switch
                id="coordinator-nested"
                checked={policy.nested}
                disabled={locked}
                onCheckedChange={nested => void save({ ...policy, nested })}
              />
            </SettingsRow>
          </>
        )}
      </SettingsSection>
      <SettingsSection title="Child sessions">
        <SettingsRow
          title="Providers"
          description="Child sessions can use these providers."
        >
          <div className="w-52">
            {PROVIDERS.map(provider => {
              const id =
                provider === 'Claude Code'
                  ? 'coordinator-claude'
                  : 'coordinator-codex';
              return (
                <Field key={provider} id={id} layout="switch" label={provider}>
                  <Switch
                    id={id}
                    checked={policy.providers.includes(provider)}
                    disabled={locked}
                    onCheckedChange={on =>
                      void save({
                        ...policy,
                        providers: toggled(policy.providers, provider, on),
                      })
                    }
                  />
                </Field>
              );
            })}
          </div>
        </SettingsRow>
        <SettingsRow
          title={<label htmlFor="session-control-models">Models</label>}
          description="Comma-separated model IDs. Leave empty to allow every model."
        >
          <Input
            id="session-control-models"
            className="w-52"
            value={models}
            disabled={locked}
            placeholder="e.g. sonnet, gpt-5"
            onChange={event => setModels(event.target.value)}
            onBlur={() => {
              const next = parseModels(models);
              if (next.join(',') !== policy.models.join(','))
                void save({ ...policy, models: next });
            }}
          />
        </SettingsRow>
        <SettingsRow
          title="Child permission modes"
          description="Choose which permission modes a coordinator may assign."
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                aria-label="Child permission modes"
                disabled={locked}
              >
                {policy.childModes.length} selected
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {CHILD_MODES.map(({ mode, label }) => (
                <DropdownMenuCheckboxItem
                  key={mode}
                  checked={policy.childModes.includes(mode)}
                  onCheckedChange={on =>
                    void save({
                      ...policy,
                      childModes: toggled(policy.childModes, mode, on),
                    })
                  }
                >
                  {label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </SettingsRow>
        <SettingsRow
          title={
            <label htmlFor="session-control-worktrees">Create worktrees</label>
          }
          description="Let a coordinating session start children in new Git worktrees."
        >
          <Switch
            id="session-control-worktrees"
            checked={policy.worktrees}
            disabled={locked}
            onCheckedChange={worktrees => void save({ ...policy, worktrees })}
          />
        </SettingsRow>
        <SettingsRow
          title={
            <label htmlFor="session-control-browser">Browser access</label>
          }
          description="Let a coordinating session start children that can open pages in your browser."
        >
          <Switch
            id="session-control-browser"
            checked={policy.browser}
            disabled={locked}
            onCheckedChange={browser => void save({ ...policy, browser })}
          />
        </SettingsRow>
        <SettingsRow
          title={<label htmlFor="session-control-plans">Decide plans</label>}
          description="Let a coordinating session accept, correct or decline the plans of its plan-first children."
        >
          <Switch
            id="session-control-plans"
            checked={policy.acceptPlans}
            disabled={locked}
            onCheckedChange={acceptPlans =>
              void save({ ...policy, acceptPlans })
            }
          />
        </SettingsRow>
      </SettingsSection>
      {computer?.capabilities.includes('workflow-launch-policy') && (
        <WorkflowLaunchSettings hostId={hostId} api={api} />
      )}
    </div>
  );
}
