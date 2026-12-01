import { Text } from '@/shared/ui/text';
import { useEffect, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import {
  configurationAreaSchema,
  configurationStatusSchema,
  type Computer,
  type ConfigurationArea,
  type ConfigurationChange,
  type ConfigurationDevice,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { ConfigurationChangeRow } from '@/features/configuration/change-row';
import {
  isChangedDeviceGrant,
  type SettingsAuthorityReview,
} from '@/features/configuration/authority-review';
import type { HostedConfigurationChange } from '@/features/configuration/use-configuration-changes';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { CodeBlock } from '@/shared/ui/code-block';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import {
  Dialog,
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Field } from '@/shared/ui/field';
import { IconButton } from '@/shared/ui/icon-button';
import { Input } from '@/shared/ui/input';
import { ListRow } from '@/shared/ui/list-row';
import { SelectField } from '@/shared/ui/select-field';
import { SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import {
  configurationAreaLabels,
  grantNeedsConfirmation,
  grantStatement,
  grantSummary,
  invalidGrants,
  type EditableGrant,
} from './configuration-device-grant-rules';
import { DeviceGrantsEditor } from './configuration-device-grants';

const areas = configurationAreaLabels;
const isOnline = (computer?: Computer) =>
  computer?.status === 'connected' &&
  computer.capabilities.includes('configuration');
const title = (value: string) =>
  value[0]?.toUpperCase() + value.slice(1).replaceAll('-', ' ');

function Options({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <SelectField
      value={value}
      onValueChange={onChange}
      aria-label={label}
      fullWidth={false}
      options={options.map(option => ({
        value: option.value,
        label: option.label,
      }))}
    />
  );
}

export function ConfigurationHistorySettings({
  computer,
  openSession,
}: {
  computer?: Computer;
  openSession: (sessionId: string) => void;
}) {
  const online = isOnline(computer);
  const hostId = computer?.id;
  const [area, setArea] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState<{
    area: string;
    status: string;
    records: HostedConfigurationChange[];
    next: number | null;
  } | null>(null);
  const [error, setError] = useState('');
  const base = page?.area === area && page.status === status ? page : null;
  useEffect(() => {
    if (!hostId || !online) return;
    let active = true;
    const input = {
      area: area === 'all' ? undefined : (area as ConfigurationArea),
      status:
        status === 'all'
          ? undefined
          : (status as ConfigurationChange['status']),
    };
    let duringLoad: Map<string, ConfigurationChange> | null = new Map();
    const matches = (change: ConfigurationChange) =>
      (!input.area || change.target.area === input.area) &&
      (!input.status || change.status === input.status);
    const load = () =>
      void window.nesvo.configuration
        .history(input, hostId)
        .then(result => {
          if (!active) return;
          if (!result.ok) setError(result.message);
          else if (result.kind === 'history') {
            setError('');
            const snapshot = new Map(
              result.page.changes.map(change => [change.id, change]),
            );
            const updates: ConfigurationChange[] = [];
            for (const change of duringLoad?.values() ?? []) {
              if ((snapshot.get(change.id)?.revision ?? 0) >= change.revision)
                continue;
              snapshot.delete(change.id);
              if (matches(change)) updates.push(change);
            }
            duringLoad = null;
            setPage({
              area,
              status,
              records: [...updates.reverse(), ...snapshot.values()].map(
                change => ({
                  ...change,
                  hostId,
                }),
              ),
              next: result.page.next,
            });
          }
        })
        .catch(issue => {
          if (active) setError(errorDetail(issue));
        })
        .finally(() => {
          duringLoad = null;
        });
    const unsubscribe = window.nesvo.subscribe(event => {
      if (event.type !== 'configuration-changed' || event.hostId !== hostId)
        return;
      const change = event.change;
      if ((duringLoad?.get(change.id)?.revision ?? 0) < change.revision)
        duringLoad?.set(change.id, change);
      setPage(previous => {
        if (!previous || previous.area !== area || previous.status !== status)
          return previous;
        const older = previous.records.find(record => record.id === change.id);
        if (older && older.revision >= change.revision) return previous;
        const records = previous.records.filter(
          record => record.id !== change.id,
        );
        if (matches(change)) records.unshift({ ...change, hostId });
        return { ...previous, records };
      });
    });
    load();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [hostId, online, area, status]);

  const more = async () => {
    if (!hostId || !base?.next) return;
    const cursor = base.next;
    try {
      const result = await window.nesvo.configuration.history(
        {
          area: area === 'all' ? undefined : (area as ConfigurationArea),
          status:
            status === 'all'
              ? undefined
              : (status as ConfigurationChange['status']),
          after: cursor,
        },
        hostId,
      );
      if (!result.ok) setError(result.message);
      if (result.ok && result.kind === 'history') {
        const next = result.page;
        setPage(previous => {
          if (
            previous?.next !== cursor ||
            previous.area !== area ||
            previous.status !== status
          )
            return previous;
          const ids = new Set(previous.records.map(change => change.id));
          return {
            ...previous,
            next: next.next,
            records: [
              ...previous.records,
              ...next.changes
                .filter(change => !ids.has(change.id))
                .map(change => ({ ...change, hostId })),
            ],
          };
        });
      }
    } catch (issue) {
      setError(errorDetail(issue));
    }
  };

  return (
    <SettingsSection title="Configuration changes">
      <div className="flex flex-wrap gap-2 py-2">
        <Options
          label="Configuration area"
          value={area}
          onChange={setArea}
          options={[
            { value: 'all', label: 'All areas' },
            ...configurationAreaSchema.options.map(value => ({
              value,
              label: areas[value],
            })),
          ]}
        />
        <Options
          label="Configuration status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All states' },
            ...configurationStatusSchema.options.map(value => ({
              value,
              label: title(value),
            })),
          ]}
        />
      </div>
      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {!online && (
        <StatusMessage>
          Connect to this computer to refresh its history.
        </StatusMessage>
      )}
      {online && base?.records.length === 0 && (
        <StatusMessage>No changes in this view.</StatusMessage>
      )}
      {base?.records.map(change => (
        <div key={change.id} className="-mx-2">
          <ConfigurationChangeRow
            change={change}
            computer={computer?.name ?? ''}
            online={!!online}
            onOpenSession={openSession}
          />
        </div>
      ))}
      {online && base?.next && (
        <Button variant="ghost" onClick={() => void more()}>
          Load more
        </Button>
      )}
    </SettingsSection>
  );
}

export function ConfigurationDevicesSettings({
  computer,
  review,
}: {
  computer?: Computer;
  review?: Extract<SettingsAuthorityReview, { kind: 'devices' }>;
}) {
  const [devices, setDevices] = useState<ConfigurationDevice[] | null>(null);
  const [adding, setAdding] = useState(Boolean(review));
  const [editing, setEditing] = useState<ConfigurationDevice | null>(null);
  const [activeReview, setActiveReview] = useState(review);
  const [revoked, setRevoked] = useState(false);
  const [reviewedAgain, setReviewedAgain] = useState(false);
  const [revoke, setRevoke] = useState<ConfigurationDevice | null>(null);
  const [name, setName] = useState(review?.name ?? '');
  const [grants, setGrants] = useState<EditableGrant[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [token, setToken] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const hostId = computer?.id;
  const online = isOnline(computer);
  const available = configurationAreaSchema.options.filter(
    area =>
      area !== 'setup-profile' &&
      area !== 'setup-profile-file' &&
      area !== 'setup-review' &&
      (area !== 'appearance' || computer?.kind === 'local'),
  );
  const needsConfirmation = grantNeedsConfirmation(grants);
  useEffect(() => {
    if (!hostId || !online) return;
    let current = true;
    void window.nesvo.configuration.devices(hostId).then(
      value => {
        if (current) setDevices(value);
      },
      issue => {
        if (current) setError(errorDetail(issue));
      },
    );
    return () => {
      current = false;
    };
  }, [hostId, online]);

  const save = async () => {
    if (!hostId) return;
    setWorking(true);
    setError('');
    try {
      if (editing) {
        const result = await window.nesvo.configuration.setGrants(
          { deviceId: editing.id, grants, confirmed },
          hostId,
        );
        if (Array.isArray(result)) {
          setDevices(result);
          close();
        } else if (!result.ok) setError(result.message);
        return;
      }
      if (activeReview) {
        const { result, recorded } =
          await window.nesvo.configuration.completeReview(
            {
              review: {
                ...activeReview.review,
                reviewRevocation: reviewedAgain,
              },
              operation: {
                kind: 'devices',
                input: { name, grants, confirmed },
              },
            },
            hostId,
          );
        if (result.kind !== 'devices')
          throw new Error('The device enrollment result is missing.');
        setToken(result.value.token);
        setDevices(previous => [...(previous ?? []), result.value.device]);
        setActiveReview(undefined);
        if (!recorded)
          setError(
            'The device was enrolled. Inspect the unsettled receipt in Change history.',
          );
        return;
      }
      const result = await window.nesvo.configuration.enroll(
        { name, grants, confirmed },
        hostId,
      );
      if ('token' in result) {
        setToken(result.token);
        setDevices(previous => [...(previous ?? []), result.device]);
      } else if (!result.ok) setError(result.message);
    } catch (issue) {
      if (isChangedDeviceGrant(issue)) setRevoked(true);
      setError(errorDetail(issue));
    } finally {
      setWorking(false);
    }
  };
  const close = () => {
    setAdding(false);
    setEditing(null);
    setActiveReview(undefined);
    setToken('');
    setName('');
    setGrants([]);
    setConfirmed(false);
    setError('');
  };
  const edit = (device: ConfigurationDevice) => {
    setEditing(device);
    setName(device.name);
    setGrants(device.grants);
    setConfirmed(false);
    setError('');
  };
  const open = adding || !!editing;
  return (
    <SettingsSection
      title="Configuration devices"
      action={
        <Button size="sm" disabled={!online} onClick={() => setAdding(true)}>
          Enroll device
        </Button>
      }
    >
      {!online && (
        <StatusMessage>
          Connect to this computer to manage devices.
        </StatusMessage>
      )}
      {online && !devices && !error && (
        <StatusMessage tone="loading">Loading devices.</StatusMessage>
      )}
      {online && devices?.length === 0 && (
        <StatusMessage>
          No devices yet. Enroll one to let an agent configure this computer.
        </StatusMessage>
      )}
      {devices?.map(device => (
        <ListRow
          key={device.id}
          density="two-line"
          title={device.name}
          description={grantSummary(device.grants)}
          trailing={
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                disabled={!online}
                onClick={() => edit(device)}
              >
                Edit grants
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton label="More actions" disabled={!online}>
                    <MoreHorizontal />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setRevoke(device)}
                  >
                    Revoke device
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          }
        />
      ))}
      {!open && error && <StatusMessage tone="error">{error}</StatusMessage>}
      {open && (
        <Dialog
          open
          onOpenChange={next => {
            if (!next && !working) close();
          }}
        >
          <DialogContent size="lg">
            <DialogHeader>
              <DialogTitle>
                {token
                  ? 'Device token'
                  : editing
                    ? `Grants for ${editing.name}`
                    : 'Enroll configuration device'}
              </DialogTitle>
              <DialogDescription>
                {token
                  ? 'Copy this token to the device credentials now. It is shown once.'
                  : `Choose what this device may do on ${computer?.name ?? 'this computer'}.`}
              </DialogDescription>
            </DialogHeader>
            {token ? (
              <>
                <CodeBlock code={token} wrap />
                {error && <StatusMessage tone="warning">{error}</StatusMessage>}
              </>
            ) : (
              <form
                id="config-device-form"
                onSubmit={event => {
                  event.preventDefault();
                  void save();
                }}
                className="space-y-3"
              >
                {!editing && (
                  <Field id="config-device-name" label="Device name">
                    <Input
                      id="config-device-name"
                      value={name}
                      maxLength={64}
                      onChange={event => setName(event.target.value)}
                    />
                  </Field>
                )}
                <DeviceGrantsEditor
                  areas={available}
                  grants={grants}
                  decisionsAvailable={!!online}
                  onChange={next => {
                    setGrants(next);
                    setConfirmed(false);
                  }}
                />
                <Text as="p" size="ui" tone="muted">
                  {grantStatement(grants)}
                </Text>
                {needsConfirmation && (
                  <Field
                    layout="switch"
                    id="configuration-grant-confirmed"
                    label="I allow this"
                  >
                    <Checkbox
                      id="configuration-grant-confirmed"
                      checked={confirmed}
                      onCheckedChange={checked =>
                        setConfirmed(checked === true)
                      }
                    />
                  </Field>
                )}
                {activeReview && revoked && (
                  <Field
                    layout="switch"
                    id="configuration-grant-reviewed"
                    label="I reviewed the proposal after the device grant changed."
                  >
                    <Checkbox
                      id="configuration-grant-reviewed"
                      checked={reviewedAgain}
                      onCheckedChange={checked =>
                        setReviewedAgain(checked === true)
                      }
                    />
                  </Field>
                )}
                {error && <StatusMessage tone="error">{error}</StatusMessage>}
              </form>
            )}
            <DialogFooter>
              {token ? (
                <Button size="lg" onClick={close}>
                  Done
                </Button>
              ) : (
                <>
                  <DialogCancel disabled={working} onClick={close}>
                    Cancel
                  </DialogCancel>
                  <Button
                    size="lg"
                    form="config-device-form"
                    type="submit"
                    disabled={
                      !name.trim() ||
                      invalidGrants(grants) ||
                      (needsConfirmation && !confirmed) ||
                      Boolean(activeReview && revoked && !reviewedAgain) ||
                      working
                    }
                  >
                    {editing ? 'Save grants' : 'Enroll device'}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {revoke && (
        <ConfirmDialog
          open
          onOpenChange={next => {
            if (!next) setRevoke(null);
          }}
          title={`Revoke ${revoke.name}?`}
          description="Its token stops working at once. Its pending proposals need another review."
          confirmLabel="Revoke device"
          onConfirm={async () => {
            if (!hostId) return;
            try {
              setDevices(
                await window.nesvo.configuration.revoke(revoke.id, hostId),
              );
            } catch (issue) {
              setError(errorDetail(issue));
              return false;
            }
          }}
        />
      )}
    </SettingsSection>
  );
}
