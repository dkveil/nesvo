import type { DesktopUpdateStatus, DesktopUpdatesApi } from '@nesvo/contracts';
import { useDesktopUpdates } from '@/features/desktop-updates/use-desktop-updates';
import { formatRelativeTime } from '@/shared/lib/relative-time';
import { useNow } from '@/shared/lib/use-now';
import { Button } from '@/shared/ui/button';
import { Progress } from '@/shared/ui/progress';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Switch } from '@/shared/ui/switch';

function UpdateStatus({
  status,
  now,
}: {
  status: DesktopUpdateStatus | null;
  now: number;
}) {
  switch (status?.phase) {
    case 'disabled':
      return 'Updates unavailable in this run';
    case 'idle':
      return 'Ready to check';
    case 'checking':
      return 'Checking for updates…';
    case 'current': {
      const age = status.checkedAt
        ? formatRelativeTime(status.checkedAt, now)
        : '';
      return (
        <>
          Up to date
          {age && (
            <span className="font-normal text-muted-foreground">
              {' · '}
              {age === 'now'
                ? 'Checked just now'
                : `Checked ${age.replace(/m$/, ' min')} ago`}
            </span>
          )}
        </>
      );
    }
    case 'available':
      return `Nesvo ${status.availableVersion} is available`;
    case 'downloading':
      return status.downloadPercent === undefined
        ? 'Downloading…'
        : `Downloading ${status.downloadPercent}%`;
    case 'ready':
      return (
        <>
          Ready to install
          <span className="font-normal text-muted-foreground">
            {' · '}
            {status.availableVersion}
          </span>
        </>
      );
    case 'restarting':
      return 'Closing sessions for the update…';
    case 'error':
      return (
        <StatusMessage
          tone="error"
          className="items-center text-ui font-normal"
        >
          {status.detail}
        </StatusMessage>
      );
    default:
      return 'Loading update status…';
  }
}

export function UpdateSettings({ api }: { api: DesktopUpdatesApi }) {
  const { status, error, run } = useDesktopUpdates(api);
  const now = useNow(30_000);
  const phase = status?.phase;
  const downloadPercent = status?.downloadPercent;
  const automaticDownload = status?.automaticDownload ?? true;
  const retryAction = status?.retry;
  const disabled = !phase || phase === 'disabled' || phase === 'restarting';
  const checking = phase === 'checking' || phase === 'downloading';
  const downloadManually = phase === 'available' && !automaticDownload;
  const retry = retryAction === 'download' ? api.download : api.check;

  return (
    <SettingsSection title="Updates">
      <SettingsRow
        title={
          phase === 'error' ? (
            <UpdateStatus status={status} now={now} />
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <StatusMessage icon={false} className="text-ui text-foreground">
                <UpdateStatus status={status} now={now} />
              </StatusMessage>
              {phase === 'downloading' && (
                <Progress
                  className="w-24"
                  label="Update download progress"
                  value={downloadPercent ?? null}
                  indeterminate={downloadPercent === undefined}
                  tone="info"
                />
              )}
            </div>
          )
        }
      >
        {phase === 'ready' ? (
          <Button onClick={() => run(api.restart)}>Restart now</Button>
        ) : phase === 'error' ? (
          retryAction && (
            <Button variant="secondary" onClick={() => run(retry)}>
              Retry
            </Button>
          )
        ) : (
          <>
            <Button
              variant="secondary"
              disabled={disabled || checking}
              onClick={() => run(api.check)}
            >
              Check for updates
            </Button>
            {downloadManually && (
              <Button variant="secondary" onClick={() => run(api.download)}>
                Download update
              </Button>
            )}
          </>
        )}
      </SettingsRow>
      <SettingsRow
        title="Automatically download updates"
        description="Download new versions in the background."
      >
        <Switch
          aria-label="Automatically download updates"
          checked={automaticDownload}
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
