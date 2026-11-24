import { useEffect, useRef, useState } from 'react';
import type { Computer, ConfigurationVersion } from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Switch } from '@/shared/ui/switch';

const TITLE = 'Browser in project workflows';

type Setting = { enabled: boolean; version: ConfigurationVersion };
type Proposal = { id: string; revision: number };

type Props = { computer: Computer | undefined };

export function ProjectBrowserSetting({ computer }: Props) {
  const hostId = computer?.id ?? 'local';
  const connected = computer?.status === 'connected';
  const [setting, setSetting] = useState<Setting | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<Proposal | null>(null);
  const [refresh, setRefresh] = useState(0);
  const decided = useRef('');
  useEffect(() => {
    if (!connected) return;
    let active = true;
    void window.nesvo.configuration
      .projectBrowser({ action: 'read' }, hostId)
      .then(
        result => {
          if (!active) return;
          if (!result.ok) return setError(result.message);
          if (result.kind !== 'read') return;
          const { value, version } = result.target;
          setSetting({
            enabled: value?.kind === 'enabled' && value.value,
            version,
          });
          setError('');
        },
        reason => {
          if (active) setError(errorDetail(reason));
        },
      );
    return () => {
      active = false;
    };
  }, [connected, hostId, refresh]);
  const decide = async (
    proposal: Proposal,
    decision: 'accept' | 'dismiss',
    confirmAuthority = false,
  ) => {
    decided.current = proposal.id;
    setSaving(true);
    try {
      const result = await window.nesvo.configuration.decide(
        {
          ...proposal,
          actionId: crypto.randomUUID(),
          decision,
          confirmAuthority,
        },
        hostId,
      );
      setError(result.ok ? '' : result.message);
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setSaving(false);
      setConfirm(null);
      setRefresh(version => version + 1);
    }
  };
  const change = async (enabled: boolean) => {
    if (!setting) return;
    setSaving(true);
    setError('');
    try {
      const result = await window.nesvo.configuration.projectBrowser(
        {
          action: 'propose',
          enabled,
          baseVersion: setting.version,
          actionId: crypto.randomUUID(),
        },
        hostId,
      );
      if (!result.ok) {
        setError(result.message);
        setRefresh(version => version + 1);
        return;
      }
      if (result.kind !== 'submission') return;
      const proposal = {
        id: result.receipt.id,
        revision: result.receipt.revision,
      };
      if (result.change?.classification === 'authority') setConfirm(proposal);
      else await decide(proposal, 'accept');
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setSaving(false);
    }
  };
  return (
    <SettingsSection title="Project workflows">
      <SettingsRow
        title={TITLE}
        description="Lets steps and workflows saved in a repository use the browser on this computer."
      >
        <Switch
          aria-label={TITLE}
          checked={setting?.enabled ?? false}
          disabled={!connected || !setting || saving || !!confirm}
          onCheckedChange={enabled => void change(enabled)}
        />
      </SettingsRow>
      {(!connected || error) && (
        <StatusMessage className="px-3 py-2" tone={error ? 'error' : 'info'}>
          {error || 'Connect to this computer to change the setting.'}
        </StatusMessage>
      )}
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={open => {
            if (!open && decided.current !== confirm.id)
              void decide(confirm, 'dismiss');
          }}
          title="Confirm configuration change"
          description={`Confirm the change in authority for ${TITLE} on ${computer?.name ?? 'this computer'}.`}
          tone="default"
          confirmLabel="Confirm and accept"
          onConfirm={() => decide(confirm, 'accept', true)}
        />
      )}
    </SettingsSection>
  );
}
