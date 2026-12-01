import { HelperText } from '@/shared/ui/helper-text';
import { useEffect, useState } from 'react';
import type {
  BranchLease,
  BranchLeaseInput,
  DesktopApi,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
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
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { PathInput } from '@/shared/ui/path-input';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';

export function BranchLeaseSettings({
  api,
}: {
  api: Pick<DesktopApi, 'branchLeases'>;
}) {
  const [leases, setLeases] = useState<BranchLease[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [directory, setDirectory] = useState('');
  const [branch, setBranch] = useState('');
  const [remote, setRemote] = useState('origin');
  const [action, setAction] = useState<{
    type: 'release' | 'takeover';
    lease: BranchLease;
  } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    void api.branchLeases({ action: 'list' }).then(
      list => {
        if (current) setLeases(list);
      },
      failure => {
        if (current) setError(errorDetail(failure));
      },
    );
    return () => {
      current = false;
    };
  }, [api]);
  const apply = async (input: BranchLeaseInput) => {
    try {
      setLeases(await api.branchLeases(input));
      setError('');
      return true;
    } catch (failure) {
      setError(errorDetail(failure));
      return false;
    }
  };
  return (
    <SettingsSection
      title="Branch leases"
      action={
        <div className="flex gap-1">
          <Button
            size="xs"
            variant="ghost"
            onClick={() => void apply({ action: 'list' })}
          >
            Refresh
          </Button>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              setError('');
              setEditing(true);
            }}
          >
            Reserve branch
          </Button>
        </div>
      }
    >
      {error && !editing && !action && (
        <StatusMessage tone="error">{error}</StatusMessage>
      )}
      {leases?.map(lease => (
        <SettingsRow
          key={lease.token}
          title={lease.branch.slice('refs/heads/'.length)}
          description={lease.repository + ' · ' + lease.owner.label}
        >
          {lease.owner.kind !== 'manual' && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setError('');
                setAction({ type: 'takeover', lease });
              }}
            >
              Take over
            </Button>
          )}
          <Button
            variant="ghost"
            size="xs"
            onClick={() => {
              setError('');
              setAction({ type: 'release', lease });
            }}
          >
            Release
          </Button>
        </SettingsRow>
      ))}
      {leases && !leases.length && (
        <HelperText className="py-3">No branches reserved.</HelperText>
      )}
      <Dialog
        open={editing}
        onOpenChange={open => {
          if (!reserving) setEditing(open);
        }}
      >
        <DialogContent showCloseButton={!reserving}>
          <DialogHeader>
            <DialogTitle>Reserve a branch</DialogTitle>
            <DialogDescription>
              Reserve the destination branch on this computer for manual work.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async event => {
              event.preventDefault();
              if (
                reserving ||
                !directory.trim() ||
                !branch.trim() ||
                !remote.trim()
              )
                return;
              setReserving(true);
              try {
                if (
                  await apply({
                    action: 'acquire',
                    directory: directory.trim(),
                    branch: branch.trim(),
                    remote: remote.trim(),
                  })
                )
                  setEditing(false);
              } finally {
                setReserving(false);
              }
            }}
          >
            <fieldset className="space-y-3" disabled={reserving}>
              <Field id="lease-directory" label="Repository folder">
                <PathInput
                  id="lease-directory"
                  value={directory}
                  onChange={event => setDirectory(event.target.value)}
                />
              </Field>
              <Field id="lease-remote" label="Remote">
                <Input
                  id="lease-remote"
                  value={remote}
                  onChange={event => setRemote(event.target.value)}
                />
              </Field>
              <Field id="lease-branch" label="Branch">
                <Input
                  id="lease-branch"
                  value={branch}
                  onChange={event => setBranch(event.target.value)}
                />
              </Field>
            </fieldset>
            {error && <StatusMessage tone="error">{error}</StatusMessage>}
            <DialogFooter>
              <DialogCancel
                disabled={reserving}
                onClick={() => setEditing(false)}
              />
              <Button
                type="submit"
                size="lg"
                disabled={
                  reserving ||
                  !directory.trim() ||
                  !branch.trim() ||
                  !remote.trim()
                }
              >
                {reserving ? 'Reserving…' : 'Reserve'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {action && (
        <ConfirmDialog
          open
          onOpenChange={open => {
            if (!open) setAction(null);
          }}
          title={
            action.type === 'release'
              ? 'Release this branch?'
              : 'Take over this branch?'
          }
          description={
            action.lease.branch +
            ' is reserved by ' +
            action.lease.owner.label +
            '.'
          }
          confirmLabel={action.type === 'release' ? 'Release' : 'Take over'}
          onConfirm={() =>
            apply({
              action: action.type,
              repository: action.lease.repository,
              branch: action.lease.branch,
              token: action.lease.token,
            })
          }
        >
          {error && <StatusMessage tone="error">{error}</StatusMessage>}
        </ConfirmDialog>
      )}
    </SettingsSection>
  );
}
