import { SkeletonList } from '@/shared/ui/skeleton';
import { Spinner } from '@/shared/ui/spinner';
import { Text } from '@/shared/ui/text';
import { providerOptions } from '@/entities/session/provider-labels';
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  providerSchema,
  type Computer,
  type Provider,
  type ProviderProfile,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import {
  McpConnectionFeedback,
  McpConnectionRows,
} from '@/features/session-mcp/mcp-connection-rows';
import { useMcpConnections } from '@/features/session-mcp/use-mcp-connections';
import { IconButton } from '@/shared/ui/icon-button';
import { Button } from '@/shared/ui/button';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { SelectField } from '@/shared/ui/select-field';
import { StatusMessage } from '@/shared/ui/status-message';

export function McpSettings({
  computer,
  profiles,
}: {
  computer?: Computer;
  profiles?: ProviderProfile[];
}) {
  const [provider, setProvider] = useState<Provider>('Claude Code');
  const [selection, setSelection] = useState('default');
  const [openingTerminal, setOpeningTerminal] = useState(false);
  const [terminalError, setTerminalError] = useState('');
  const available =
    profiles?.filter(profile => profile.provider === provider) ?? [];
  const profileId = available.find(profile => profile.id === selection)?.id;
  const supported = computer?.capabilities.includes('mcp-auth');
  const connected = computer?.status === 'connected';
  const connections = useMcpConnections(
    computer?.id ?? 'local',
    { provider, profileId },
    !!connected && !!supported,
  );
  const statusUnavailable = connections.list?.notice?.startsWith(
    `${provider} could not report MCP status.`,
  );
  const openTerminal = async () => {
    setOpeningTerminal(true);
    setTerminalError('');
    try {
      await window.nesvo.openMcpTerminal({ provider, profileId });
    } catch (failure) {
      setTerminalError(errorDetail(failure));
    } finally {
      setOpeningTerminal(false);
    }
  };
  return (
    <>
      <SettingsSection title="Connection">
        <SettingsRow title="Provider">
          <SelectField
            value={provider}
            options={providerOptions()}
            onValueChange={value => {
              setProvider(providerSchema.parse(value));
              setSelection('default');
              setTerminalError('');
            }}
            aria-label="MCP provider"
            variant="ghost"
            fullWidth={false}
          />
        </SettingsRow>
        {available.length > 0 && (
          <SettingsRow title="Profile">
            <SelectField
              value={profileId ?? 'default'}
              onValueChange={value => {
                setSelection(value);
                setTerminalError('');
              }}
              aria-label="MCP provider profile"
              variant="ghost"
              fullWidth={false}
              options={[
                { value: 'default', label: 'Default profile' },
                ...available.map(profile => ({
                  value: profile.id,
                  label: profile.label,
                })),
              ]}
            />
          </SettingsRow>
        )}
      </SettingsSection>
      <SettingsSection
        title="MCP servers"
        action={
          <IconButton
            size={24}
            label="Refresh MCP connections"
            disabled={
              !connections.enabled ||
              connections.loading ||
              !!connections.pending
            }
            onClick={() => void connections.refresh()}
          >
            {connections.loading ? <Spinner /> : <RefreshCw />}
          </IconButton>
        }
      >
        {!connected ? (
          <StatusMessage>
            Connect this computer to check its MCP servers.
          </StatusMessage>
        ) : !supported ? (
          <StatusMessage>
            Update this computer’s Nesvo host to manage MCP authorization.
          </StatusMessage>
        ) : (
          <>
            <McpConnectionFeedback
              connections={{ ...connections, loading: false }}
              hideNotice={statusUnavailable}
            />
            {statusUnavailable && (
              <div className="flex min-w-0 items-center gap-2 py-1">
                <StatusMessage>
                  {provider} couldn’t report MCP status.
                </StatusMessage>
                {computer?.id === 'local' ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    disabled={openingTerminal}
                    onClick={() => void openTerminal()}
                  >
                    Open in terminal
                  </Button>
                ) : (
                  <Text size="xs" tone="muted">
                    Open /mcp on {computer?.name}.
                  </Text>
                )}
              </div>
            )}
            {terminalError && (
              <StatusMessage tone="error" className="py-1">
                {terminalError}
              </StatusMessage>
            )}
            {!connections.list && connections.loading && (
              <SkeletonList
                label="Checking MCP connections"
                density="two-line"
                leading={false}
                rows={2}
              />
            )}
            {connections.list && (
              <McpConnectionRows
                servers={connections.list.servers}
                connections={connections}
                statusUnavailable={statusUnavailable}
              />
            )}
          </>
        )}
      </SettingsSection>
    </>
  );
}
