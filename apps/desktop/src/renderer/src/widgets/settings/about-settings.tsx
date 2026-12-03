import { Text } from '@/shared/ui/text';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  HOST_CONTRACT_REVISION,
  type AboutInfo,
  type Computer,
  type DesktopApi,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { Skeleton } from '@/shared/ui/skeleton';
import { StatusMessage } from '@/shared/ui/status-message';
import { UpdateSettings } from './update-settings';
import { DiskSpaceSetting } from './disk-space-setting';
import { TerminalEnvironmentSetting } from './terminal-environment-setting';
import { ToolPathSetting } from './tool-path-setting';

type Props = {
  api: Pick<
    DesktopApi,
    'about' | 'updates' | 'showDataDirectory' | 'openLogs' | 'openLicenses'
  >;
  computers: Computer[];
  onOpenGettingStarted?: () => void;
};

const COPIED_RESET_MS = 2000;

const connectionLabels: Record<Computer['status'], string> = {
  connected: 'connected',
  connecting: 'connecting',
  syncing: 'syncing',
  disconnected: 'offline',
  incompatible: 'update required',
  error: 'connection failed',
};

const platformLabels: Record<string, string> = {
  win32: 'Windows',
  darwin: 'macOS',
  linux: 'Linux',
};

function platformLabel(about: AboutInfo) {
  return `${platformLabels[about.platform] ?? about.platform} ${about.osRelease} (${about.arch})`;
}

function diagnosticsSummary(about: AboutInfo, computers: Computer[]) {
  return [
    `Nesvo ${about.version}${about.packaged ? '' : ' (unpackaged)'}`,
    `Node ${about.node} · Chromium ${about.chrome}`,
    `Platform ${platformLabel(about)}`,
    `Host contract revision ${HOST_CONTRACT_REVISION}`,
    `Computers (${computers.length})`,
    ...computers.map(
      computer =>
        `- ${computer.name} · ${computer.kind === 'local' ? 'local' : 'SSH'} · ${connectionLabels[computer.status]} · ${computer.capabilities.length} capabilities`,
    ),
  ].join('\n');
}

export function AboutSettings({ api, computers, onOpenGettingStarted }: Props) {
  const [about, setAbout] = useState<AboutInfo | null>(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .about()
      .then(value => {
        if (active) setAbout(value);
      })
      .catch((failure: unknown) => {
        if (active)
          setError(`Could not read app details. ${errorDetail(failure)}`);
      });
    return () => {
      active = false;
    };
  }, [api]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const run = (action: () => Promise<void>, failure: string) => {
    setActionError('');
    void action().catch(() => setActionError(failure));
  };
  const copyDiagnostics = () => {
    if (!about) return;
    setActionError('');
    void navigator.clipboard
      .writeText(diagnosticsSummary(about, computers))
      .then(
        () => setCopied(true),
        () => setActionError('The diagnostics could not be copied.'),
      );
  };
  return (
    <div className="space-y-8">
      <SettingsSection title="Version">
        <div className="py-3">
          {about ? (
            <KeyValueList
              aria-label="Version details"
              entries={[
                {
                  key: 'version',
                  label: 'Nesvo',
                  value: `${about.version}${about.packaged ? '' : ' · unpackaged'}`,
                },
                { key: 'node', label: 'Node.js', value: about.node },
                { key: 'chrome', label: 'Chromium', value: about.chrome },
                {
                  key: 'platform',
                  label: 'Platform',
                  value: platformLabel(about),
                },
                {
                  key: 'contract',
                  label: 'Host contract',
                  value: `Revision ${HOST_CONTRACT_REVISION}`,
                },
              ]}
            />
          ) : error ? (
            <StatusMessage tone="error">{error}</StatusMessage>
          ) : (
            <div className="space-y-2" aria-hidden="true">
              <Skeleton className="w-48" />
              <Skeleton className="w-40" />
              <Skeleton className="w-56" />
            </div>
          )}
        </div>
        <SettingsRow
          title="Diagnostics"
          description="Versions, platform and computer connection status. No paths, credentials or messages."
        >
          <Button variant="outline" disabled={!about} onClick={copyDiagnostics}>
            {copied ? <Check /> : <Copy />}
            {copied ? 'Copied' : 'Copy diagnostics'}
          </Button>
        </SettingsRow>
      </SettingsSection>
      <UpdateSettings api={api.updates} />
      {onOpenGettingStarted && (
        <SettingsSection title="Help">
          <SettingsRow
            title="Getting started"
            description="Providers, computers, your default folder and optional starter routines."
          >
            <Button variant="outline" onClick={onOpenGettingStarted}>
              Open guide
            </Button>
          </SettingsRow>
        </SettingsSection>
      )}
      <SettingsSection title="Terminal environment">
        {computers.map(computer => (
          <div key={computer.id}>
            <TerminalEnvironmentSetting
              computer={computer}
              showComputer={computers.length > 1}
            />
            <ToolPathSetting
              computer={computer}
              showComputer={computers.length > 1}
            />
          </div>
        ))}
      </SettingsSection>
      <SettingsSection title="Files">
        {computers.map(computer => (
          <DiskSpaceSetting
            key={computer.id}
            computer={computer}
            showComputer={computers.length > 1}
          />
        ))}
        <SettingsRow
          title="Data folder"
          description={
            <Text as="div" mono className="min-w-0">
              <MiddleTruncatedText path value={about?.dataDirectory ?? '…'} />
            </Text>
          }
        >
          <Button
            variant="outline"
            disabled={!about}
            onClick={() =>
              run(api.showDataDirectory, 'The data folder could not be shown.')
            }
          >
            Show in folder
          </Button>
        </SettingsRow>
        <SettingsRow
          title="Logs"
          description={
            <Text as="div" mono className="min-w-0">
              <MiddleTruncatedText path value={about?.logsDirectory ?? '…'} />
            </Text>
          }
        >
          <Button
            variant="outline"
            onClick={() =>
              run(api.openLogs, 'The logs folder could not be opened.')
            }
          >
            Open logs
          </Button>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection title="Legal">
        <SettingsRow
          title="Third-party licenses"
          description="Notices for the open source software included in Nesvo."
        >
          <Button
            variant="outline"
            onClick={() =>
              run(api.openLicenses, 'The license notices could not be opened.')
            }
          >
            Third-party licenses
          </Button>
        </SettingsRow>
      </SettingsSection>
      {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
    </div>
  );
}
