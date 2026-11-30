import { useEffect, useState } from 'react';
import {
  minimumFreeGbSchema,
  type Computer,
  type ConfigurationVersion,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { SettingsRow } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

export function DiskSpaceSetting({
  computer,
  showComputer,
}: {
  computer: Computer;
  showComputer: boolean;
}) {
  const { id, name, status } = computer;
  const connected = status === 'connected';
  const [current, setCurrent] = useState<{
    gb: number;
    version: ConfigurationVersion;
  }>();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!connected) return;
    let active = true;
    void window.nesvo.configuration.diskSpace({ action: 'read' }, id).then(
      result => {
        if (!active) return;
        if (!result.ok) return setError(result.message);
        if (
          result.kind !== 'read' ||
          result.target.value?.kind !== 'minimum-free-space'
        )
          return;
        const { value: gb } = result.target.value;
        setCurrent({ gb, version: result.target.version });
        setDraft(String(gb));
      },
      reason => {
        if (active) setError(errorDetail(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [id, connected, refresh]);

  const gb = draft.trim() === '' ? Number.NaN : Number(draft);
  const disabled = !connected || !current || saving;
  const save = async () => {
    if (!current || !minimumFreeGbSchema.safeParse(gb).success) return;
    setSaving(true);
    setError('');
    try {
      const configuration = window.nesvo.configuration;
      const proposal = await configuration.diskSpace(
        {
          action: 'propose',
          gb,
          baseVersion: current.version,
          actionId: crypto.randomUUID(),
        },
        id,
      );
      if (!proposal.ok) return setError(proposal.message);
      if (proposal.kind !== 'submission') return;
      const result = await configuration.decide(
        {
          id: proposal.receipt.id,
          revision: proposal.receipt.revision,
          actionId: crypto.randomUUID(),
          decision: 'accept',
        },
        id,
      );
      if (!result.ok) setError(result.message);
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setSaving(false);
      setRefresh(value => value + 1);
    }
  };

  return (
    <SettingsRow
      title={
        showComputer
          ? `Minimum free space (GB) · ${name}`
          : 'Minimum free space (GB)'
      }
      description={
        error ? (
          <StatusMessage tone="error">{error}</StatusMessage>
        ) : !connected ? (
          'Connect to this computer to change the setting.'
        ) : undefined
      }
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Input
            aria-label={`Minimum free space in GB on ${name}`}
            className="w-24"
            type="number"
            min={0}
            step="any"
            disabled={disabled}
            value={draft}
            onChange={event => setDraft(event.target.value)}
          />
        </TooltipTrigger>
        <TooltipContent variant="panel">
          New work waits when this computer has less free space on its data,
          temporary files or workspace volume. Enter 0 to disable the check.
        </TooltipContent>
      </Tooltip>
      <Button
        variant="outline"
        disabled={
          disabled ||
          current?.gb === gb ||
          !minimumFreeGbSchema.safeParse(gb).success
        }
        onClick={() => void save()}
      >
        Save
      </Button>
    </SettingsRow>
  );
}
