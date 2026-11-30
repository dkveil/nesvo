import { useEffect, useState } from 'react';
import { CircleHelp, Lock } from 'lucide-react';
import {
  restrictionDefinitions,
  restrictionKeys,
  restrictionsLockFile,
  type RestrictionKey,
  type RestrictionStatus,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Disclosure } from '@/shared/ui/disclosure';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  SettingsRow,
  SettingsRows,
  SettingsSection,
} from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Switch } from '@/shared/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

type Proposal = { id: string; revision: number; key: RestrictionKey };
type Value = boolean | 'full' | 'generic';
const local = 'local';

const valueLabel = (value: Value) =>
  value === true
    ? 'on'
    : value === false
      ? 'off'
      : value === 'generic'
        ? 'generic'
        : 'full';

function restrictionsSummary(status: RestrictionStatus) {
  const current = (key: RestrictionKey): Value =>
    status.values[key] ?? restrictionDefinitions[key].default;
  const changed = restrictionKeys.filter(
    key => current(key) !== restrictionDefinitions[key].default,
  );
  return changed.length
    ? changed
        .map(
          key =>
            `${restrictionDefinitions[key].title} ${valueLabel(current(key))}`,
        )
        .join(' · ')
    : 'All at their defaults';
}

export function RestrictionsSettings({
  onboarding = false,
}: {
  onboarding?: boolean;
}) {
  const [status, setStatus] = useState<RestrictionStatus>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Proposal>();
  const api = window.nesvo;
  useEffect(() => {
    let current = true;
    const refresh = () =>
      void api.restrictions().then(
        value => {
          if (current) setStatus(value);
        },
        reason => {
          if (current) setError(errorDetail(reason));
        },
      );
    refresh();
    const unsubscribe = api.subscribe(event => {
      if (event.type === 'configuration-changed' && event.hostId === local)
        refresh();
    });
    return () => {
      current = false;
      unsubscribe();
    };
  }, [api]);

  const decide = async (
    proposal: Proposal,
    accept: boolean,
    confirmAuthority = false,
  ) => {
    const result = await api.configuration.decide(
      {
        id: proposal.id,
        revision: proposal.revision,
        actionId: crypto.randomUUID(),
        decision: accept ? 'accept' : 'dismiss',
        confirmAuthority,
      },
      local,
    );
    if (!result.ok) throw new Error(result.message);
  };

  const change = async (key: RestrictionKey, value: Value) => {
    setBusy(true);
    setError('');
    try {
      const current = await api.configuration.restriction({
        action: 'read',
        key,
      });
      if (!current.ok) throw new Error(current.message);
      if (current.kind !== 'read') return;
      const result = await api.configuration.restriction({
        action: 'propose',
        key,
        value,
        baseVersion: current.target.version,
        actionId: crypto.randomUUID(),
      });
      if (!result.ok) throw new Error(result.message);
      if (result.kind !== 'submission') return;
      const { id, revision } = result.receipt;
      if (
        result.change?.classification === 'authority' &&
        result.receipt.status === 'pending'
      )
        setConfirmation({ id, revision, key });
      else if (result.receipt.status === 'pending')
        await decide({ id, revision, key }, true);
      setStatus(await api.restrictions());
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setBusy(false);
    }
  };

  const finish = async (accept: boolean) => {
    if (!confirmation || busy) return;
    setConfirmation(undefined);
    setBusy(true);
    try {
      await decide(confirmation, accept, accept);
      setStatus(await api.restrictions());
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setBusy(false);
    }
  };

  const rows = (
    <>
      {restrictionKeys.map(key => {
        const { title, help } = restrictionDefinitions[key];
        const pinned = status?.pins[key] !== undefined;
        const value = status?.values[key];
        const disabled = !status || pinned || busy || !!confirmation;
        return (
          <SettingsRow
            key={key}
            title={
              <span className="inline-flex items-center gap-2">
                {title}
                <Tooltip>
                  <TooltipTrigger
                    aria-label={
                      pinned
                        ? `Pinned by ${restrictionsLockFile}`
                        : `About ${title}`
                    }
                  >
                    {pinned ? (
                      <Lock className="size-3.5 text-muted-foreground" />
                    ) : (
                      <CircleHelp className="size-3.5 text-muted-foreground" />
                    )}
                  </TooltipTrigger>
                  <TooltipContent variant="panel">
                    {pinned ? `Pinned by ${restrictionsLockFile}. ` : ''}
                    {help}
                  </TooltipContent>
                </Tooltip>
              </span>
            }
          >
            {key === 'notification-content' ? (
              <Select
                value={typeof value === 'string' ? value : undefined}
                disabled={disabled}
                onValueChange={next =>
                  void change(key, next === 'generic' ? 'generic' : 'full')
                }
              >
                <SelectTrigger aria-label={title} size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">Full</SelectItem>
                  <SelectItem value="generic">Generic</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <Switch
                aria-label={title}
                checked={value === true}
                disabled={disabled}
                onCheckedChange={next => void change(key, next)}
              />
            )}
          </SettingsRow>
        );
      })}
      {error && (
        <StatusMessage className="px-3 py-2" tone="error">
          {error}
        </StatusMessage>
      )}
    </>
  );

  return (
    <>
      {onboarding ? (
        <Disclosure
          title="Restrictions"
          description={status ? restrictionsSummary(status) : undefined}
          contentClassName="pl-0 text-ui text-foreground"
        >
          <SettingsRows>{rows}</SettingsRows>
        </Disclosure>
      ) : (
        <SettingsSection title="Restrictions">{rows}</SettingsSection>
      )}
      {confirmation && (
        <ConfirmDialog
          open
          onOpenChange={open => {
            if (!open) void finish(false);
          }}
          title="Confirm change in authority"
          description={restrictionDefinitions[confirmation.key].title}
          confirmLabel="Confirm and accept"
          tone="default"
          onConfirm={async () => {
            await finish(true);
            return false;
          }}
        />
      )}
    </>
  );
}
