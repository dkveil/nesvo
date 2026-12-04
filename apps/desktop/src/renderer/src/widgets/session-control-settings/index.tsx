import { providerLabels } from '@/entities/session/provider-labels';
import {
  ProviderGlyph,
  providers,
  type ProviderStates,
} from '@/entities/session';
import type { Provider } from '@nesvo/contracts';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { useEffect, useState } from 'react';
import {
  sessionControlLimits,
  type Computer,
  type CoordinatorPolicy,
  type DesktopApi,
  type SessionMode,
} from '@nesvo/contracts';
import { errorDetail, modeLabel } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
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
  statuses?: ProviderStates;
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

const CHILD_MODES: SessionMode[] = [
  'read-only',
  'accept-edits',
  'supervised',
  'auto',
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

const modelChoices = (
  statuses: ProviderStates | undefined,
  allowed: Provider[],
  saved: string[],
) => {
  const reported = allowed.flatMap(provider =>
    (statuses?.[provider].status?.models ?? []).map(option => ({
      id: option.id,
      label: `${option.label} · ${providerLabels[provider]}`,
    })),
  );
  const known = new Set(reported.map(option => option.id));
  return [
    ...reported,
    ...saved
      .filter(model => !known.has(model))
      .map(model => ({ id: model, label: model })),
  ];
};

export function SessionControlSettings({
  computer,
  statuses,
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
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (unavailable) return;
    let current = true;
    api.readSessionControlPolicy(hostId).then(
      loaded => {
        if (!current) return;
        setPolicy(loaded);
      },
      failure => {
        if (current) setError(errorDetail(failure));
      },
    );
    return () => {
      current = false;
    };
  }, [api, hostId, unavailable]);
  if (unavailable)
    return <StatusMessage variant="notice">{unavailable}</StatusMessage>;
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
    } catch (failure) {
      setPolicy(previous);
      setError(errorDetail(failure));
    } finally {
      setPending(false);
    }
  };
  const locked = pending || !policy.enabled;
  const choices = modelChoices(statuses, policy.providers, policy.models);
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
          title="Let sessions coordinate sessions"
          htmlFor="session-control-enabled"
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
              title="Maximum group size"
              htmlFor="coordinator-group-size"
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
              title="One level of subdelegation"
              htmlFor="coordinator-nested"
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
          <SegmentedControl
            mode="multiple"
            label="Child session providers"
            value={policy.providers}
            disabled={locked}
            options={providers.map(provider => ({
              value: provider,
              label: providerLabels[provider],
              icon: <ProviderGlyph provider={provider} />,
            }))}
            onChange={next =>
              void save({
                ...policy,
                providers: providers.filter(provider =>
                  next.includes(provider),
                ),
              })
            }
          />
        </SettingsRow>
        <SettingsRow
          title="Models"
          htmlFor="session-control-models"
          description="Choose the models child sessions may use. With none selected, every model is allowed."
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                id="session-control-models"
                variant="outline"
                disabled={locked || choices.length === 0}
              >
                {policy.models.length
                  ? `${policy.models.length} selected`
                  : 'Every model'}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {choices.map(choice => (
                <DropdownMenuCheckboxItem
                  key={choice.id}
                  checked={policy.models.includes(choice.id)}
                  onCheckedChange={on =>
                    void save({
                      ...policy,
                      models: toggled(policy.models, choice.id, on),
                    })
                  }
                >
                  {choice.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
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
              {CHILD_MODES.map(mode => (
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
                  {modeLabel(
                    policy.providers.length === 1
                      ? (policy.providers[0] ?? null)
                      : null,
                    mode,
                  )}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </SettingsRow>
        <SettingsRow
          title="Create worktrees"
          htmlFor="session-control-worktrees"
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
          title="Browser access"
          htmlFor="session-control-browser"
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
          title="Decide plans"
          htmlFor="session-control-plans"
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
