import type { DesktopUpdateStatus, DesktopUpdatesApi } from '@nesvo/contracts';
import { useDesktopUpdates } from '@/features/desktop-updates/use-desktop-updates';
import { Button } from '@/shared/ui/button';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Switch } from '@/shared/ui/switch';

function updateDescription(status: DesktopUpdateStatus | null) {
  switch (status?.phase) {
    case 'disabled':
      return 'Updates are disabled in this build or by your environment.';
    case 'idle':
      return 'Ready to check for updates.';
    case 'checking':
      return 'Checking for updates…';
    case 'current':
      return 'Nesvo is up to date.';
    case 'available':
      return `Nesvo ${status.availableVersion} is available.`;
    case 'downloading':
      return `Downloading Nesvo ${status.availableVersion}…`;
    case 'ready':
      return `Nesvo ${status.availableVersion} will install when you quit.`;
    case 'restarting':
      return 'Closing the workspace to install the update…';
    case 'error':
      return status.detail;
    default:
      return 'Loading update status…';
  }
}

export function UpdateSettings({ api }: { api: DesktopUpdatesApi }) {
  const { status, error, run } = useDesktopUpdates(api);
  const phase = status?.phase;
  const disabled = !phase || phase === 'disabled' || phase === 'restarting';
  const checking = phase === 'checking' || phase === 'downloading';
  const description = updateDescription(status);
  return (
    <SettingsSection title="Updates">
      <SettingsRow
        title="Software update"
        description={
          phase === 'error' ? (
            <StatusMessage tone="error">{description}</StatusMessage>
          ) : (
            <span role="status">{description}</span>
          )
        }
      >
        {phase === 'ready' ? (
          <Button variant="outline" onClick={() => run(api.restart)}>
            Restart to install
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              disabled={disabled || checking}
              onClick={() => run(api.check)}
            >
              Check for updates
            </Button>
            {phase === 'available' && (
              <Button variant="outline" onClick={() => run(api.download)}>
                Download update
              </Button>
            )}
          </>
        )}
      </SettingsRow>
      <SettingsRow title="Automatically download updates">
        <Switch
          aria-label="Automatically download updates"
          checked={status?.automaticDownload ?? true}
          disabled={disabled}
          onCheckedChange={enabled =>
            run(() => api.setAutomaticDownload(enabled))
          }
        />
      </SettingsRow>
      {error && (
        <div className="px-3 py-2">
          <StatusMessage tone="error">{error}</StatusMessage>
        </div>
      )}
    </SettingsSection>
  );
}
