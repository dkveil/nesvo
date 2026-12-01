import { Text } from '@/shared/ui/text';
import { InlineCode } from '@/shared/ui/inline-code';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { useEffect, useState } from 'react';
import {
  externalInboxLimits,
  type Computer,
  type DesktopApi,
  type ExternalInboxDevice,
  type InboxCliInstallation,
} from '@nesvo/contracts';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { Disclosure } from '@/shared/ui/disclosure';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';

type Props = {
  computer: Computer | undefined;
  api: Pick<
    DesktopApi,
    | 'listExternalInboxDevices'
    | 'readInboxCliInstallation'
    | 'enrollExternalInboxDevice'
    | 'revokeExternalInboxDevice'
  >;
};

export function DevicesSettings({ computer, api }: Props) {
  const [devices, setDevices] = useState<ExternalInboxDevice[]>([]);
  const [name, setName] = useState('');
  const [enrollment, setEnrollment] = useState<{
    deviceId: string;
    token: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [setupCopied, setSetupCopied] = useState<'cli' | 'claude' | 'codex'>();
  const [error, setError] = useState('');
  const [cli, setCli] = useState<InboxCliInstallation | null>();
  const available =
    computer?.status === 'connected' &&
    computer.capabilities.includes('external-inbox');
  const hostId = computer?.id;
  const instanceId = computer?.instanceId;
  const copySetup = (kind: 'cli' | 'claude' | 'codex', text: string) => {
    void navigator.clipboard.writeText(text).then(
      () => setSetupCopied(kind),
      () => setError('Could not copy the setup command.'),
    );
  };
  const {
    listExternalInboxDevices,
    readInboxCliInstallation,
    enrollExternalInboxDevice,
    revokeExternalInboxDevice,
  } = api;
  useEffect(() => {
    if (!available) return;
    let active = true;
    void listExternalInboxDevices(hostId).then(
      result => {
        if (active) setDevices(result);
      },
      () => {
        if (active) setError('Could not load Inbox devices.');
      },
    );
    return () => {
      active = false;
    };
  }, [available, hostId, listExternalInboxDevices]);
  useEffect(() => {
    let active = true;
    void readInboxCliInstallation().then(
      result => {
        if (active) setCli(result);
      },
      () => {
        if (active) setCli(null);
      },
    );
    return () => {
      active = false;
    };
  }, [readInboxCliInstallation]);

  async function enroll() {
    setBusy(true);
    setCopied(false);
    setError('');
    try {
      const { device, token } = await enrollExternalInboxDevice(
        { name },
        hostId,
      );
      setDevices(current => [...current, device]);
      setEnrollment({ deviceId: device.id, token });
      setName('');
    } catch {
      setError('Could not create the Inbox device.');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(deviceId: string) {
    setBusy(true);
    setError('');
    try {
      setDevices(await revokeExternalInboxDevice({ deviceId }, hostId));
      if (enrollment?.deviceId === deviceId) setEnrollment(undefined);
    } catch {
      setError('Could not revoke the Inbox device.');
    } finally {
      setBusy(false);
    }
  }

  const environment = {
    ELECTRON_RUN_AS_NODE: '1',
    NESVO_INBOX_COMPUTER: instanceId ?? 'local',
    ...(computer?.ssh ? { NESVO_INBOX_SSH: JSON.stringify(computer.ssh) } : {}),
  };
  const claude = JSON.stringify(
    {
      mcpServers: {
        nesvo: {
          command: cli?.runtimePath,
          args: [cli?.entryPath, 'mcp'],
          env: environment,
        },
      },
    },
    null,
    2,
  );
  const codex = [
    '[mcp_servers.nesvo]',
    `command = ${JSON.stringify(cli?.runtimePath)}`,
    `args = [${JSON.stringify(cli?.entryPath)}, "mcp"]`,
    'env_vars = ["NESVO_INBOX_TOKEN", "NESVO_INBOX_CONFIG"]',
    '',
    '[mcp_servers.nesvo.env]',
    ...Object.entries(environment).map(
      ([key, value]) => `${key} = ${JSON.stringify(value)}`,
    ),
  ].join('\n');
  return (
    <>
      <SettingsSection title="External Inbox devices">
        <form
          className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
          onSubmit={event => {
            event.preventDefault();
            void enroll();
          }}
        >
          <Field
            id="inbox-device-name"
            label="Device name"
            layout="inline"
            className="min-w-44 flex-1"
          >
            <Input
              id="inbox-device-name"
              placeholder="e.g. Release runner"
              value={name}
              onChange={event => setName(event.target.value)}
              maxLength={externalInboxLimits.source}
              disabled={!available || busy}
            />
          </Field>
          <Button
            type="submit"
            disabled={
              !available ||
              busy ||
              !name.trim() ||
              devices.length >= externalInboxLimits.devices
            }
          >
            Create token
          </Button>
        </form>
        {available && enrollment && (
          <SettingsRow
            title={<StatusMessage tone="success">Token created</StatusMessage>}
            description="Copy it now and store it as a secret. The host can only verify it after this."
          >
            <Button
              variant="secondary"
              onClick={() =>
                void navigator.clipboard.writeText(enrollment.token).then(
                  () => setCopied(true),
                  () => setError('Could not copy the token.'),
                )
              }
            >
              {copied ? 'Copied' : 'Copy token'}
            </Button>
            <Button variant="ghost" onClick={() => setEnrollment(undefined)}>
              Done
            </Button>
          </SettingsRow>
        )}
        {available &&
          devices.map(device => (
            <SettingsRow key={device.id} title={device.name}>
              <Button
                variant="ghost"
                disabled={busy}
                aria-label={`Revoke ${device.name}`}
                onClick={() => void revoke(device.id)}
              >
                Revoke
              </Button>
            </SettingsRow>
          ))}
        {!available && (
          <div className="py-2">
            <StatusMessage>
              Connect a computer that supports the external Inbox to manage its
              devices.
            </StatusMessage>
          </div>
        )}
        {error && (
          <div className="py-2">
            <StatusMessage tone="error">{error}</StatusMessage>
          </div>
        )}
      </SettingsSection>
      <SettingsSection title="CLI and MCP">
        {cli ? (
          <>
            <SettingsRow
              className="items-start gap-x-2"
              title={
                <Disclosure
                  title="Install the Nesvo CLI"
                  meta="Add to PATH"
                  contentClassName="space-y-2"
                >
                  <Text as="div" size="xs" mono className="min-w-0">
                    <MiddleTruncatedText path value={cli.entryPath} />
                  </Text>
                  <CodeBlock
                    variant="flat"
                    maxHeightClassName={null}
                    copyable={false}
                    code={cli.addToPathCommand}
                  />
                  <p>
                    Run this in the shell where you want to use{' '}
                    <InlineCode>nesvo</InlineCode>.
                  </p>
                </Disclosure>
              }
            >
              <Button
                variant="ghost"
                onClick={() => copySetup('cli', cli.addToPathCommand)}
              >
                {setupCopied === 'cli' ? 'Copied' : 'Copy command'}
              </Button>
            </SettingsRow>
            <SettingsRow
              className="items-start gap-x-2"
              title={
                <Disclosure
                  title="Connect an MCP client"
                  meta="Claude Code and Codex"
                  contentClassName="space-y-2"
                >
                  <p>
                    Add the snippet to your client configuration. Supply the
                    token through <InlineCode>NESVO_INBOX_TOKEN</InlineCode> or
                    an owner-only file selected by{' '}
                    <InlineCode>NESVO_INBOX_CONFIG</InlineCode>.
                  </p>
                  <CodeBlock
                    variant="flat"
                    label="Claude Code · JSON"
                    maxHeightClassName={null}
                    copyable={false}
                    code={claude}
                  />
                  <CodeBlock
                    variant="flat"
                    label="Codex · TOML"
                    maxHeightClassName={null}
                    copyable={false}
                    code={codex}
                  />
                </Disclosure>
              }
            >
              <Button
                variant="ghost"
                onClick={() => copySetup('claude', claude)}
              >
                {setupCopied === 'claude' ? 'Copied' : 'Copy Claude'}
              </Button>
              <Button variant="ghost" onClick={() => copySetup('codex', codex)}>
                {setupCopied === 'codex' ? 'Copied' : 'Copy Codex'}
              </Button>
            </SettingsRow>
          </>
        ) : (
          <div className="py-2">
            <StatusMessage tone={cli === null ? 'error' : 'loading'}>
              {cli === null
                ? 'The bundled CLI is unavailable.'
                : 'Finding the bundled CLI…'}
            </StatusMessage>
          </div>
        )}
      </SettingsSection>
    </>
  );
}
