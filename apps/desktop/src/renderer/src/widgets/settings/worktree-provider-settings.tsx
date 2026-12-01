import { HelperText } from '@/shared/ui/helper-text';
import { autonomyAllows } from '@/features/computer-autonomy/autonomy-allows';
import { useEffect, useState } from 'react';
import {
  worktreeProviderDefinitionSchema,
  type WorktreeProviderReply,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import {
  Dialog,
  DialogCancel,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { Field } from '@/shared/ui/field';
import { PanelBody } from '@/shared/ui/panel';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { SettingsDrawer } from './settings-drawer';
import { StatusMessage } from '@/shared/ui/status-message';
import { Textarea } from '@/shared/ui/textarea';

type Listing = Extract<WorktreeProviderReply, { action: 'read' }>;
type Inspection = Extract<WorktreeProviderReply, { action: 'inspect' }>;
type Reconciliation = Extract<WorktreeProviderReply, { action: 'reconcile' }>;
const initialDefinition = JSON.stringify(
  {
    version: 1,
    kind: 'builtin',
    name: 'Built-in Git',
    scope: { kind: 'computer' },
  },
  null,
  2,
);

export function WorktreeProviderSettings({
  hostId,
  ready,
}: {
  hostId: string;
  ready: boolean;
}) {
  const [listing, setListing] = useState<Listing>();
  const [review, setReview] = useState<Inspection>();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(false);
  const [source, setSource] = useState(initialDefinition);
  const [error, setError] = useState('');
  const [revoke, setRevoke] = useState<Listing['providers'][number]>();
  const [evidence, setEvidence] = useState<Reconciliation>();
  const [reconciling, setReconciling] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const read = async () => {
    const result = await window.nesvo.customWorktreeProviders(
      { action: 'read' },
      hostId,
    );
    if (result.action === 'read') setListing(result);
  };
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void window.nesvo.customWorktreeProviders({ action: 'read' }, hostId).then(
      result => {
        if (active && result.action === 'read') setListing(result);
      },
      reason => {
        if (active) setError(errorDetail(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [hostId, ready]);
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const parsed = worktreeProviderDefinitionSchema.safeParse(
        JSON.parse(source),
      );
      if (!parsed.success) {
        setError(
          parsed.error.issues
            .map(issue => issue.path.join('.') + ' · ' + issue.message)
            .join('\n'),
        );
        return;
      }
      const reply = await window.nesvo.customWorktreeProviders(
        review
          ? {
              action: 'approve',
              actionId: crypto.randomUUID(),
              definition: parsed.data,
              fingerprint: review.fingerprint,
            }
          : { action: 'inspect', definition: parsed.data },
        hostId,
      );
      if (
        reply.action === 'inspect' &&
        (await autonomyAllows(hostId, {
          category: 'definition-approval',
          key: `worktree-provider/${reply.fingerprint}`,
          summary: 'Approved a worktree provider',
        }))
      ) {
        await window.nesvo.customWorktreeProviders(
          {
            action: 'approve',
            actionId: crypto.randomUUID(),
            definition: parsed.data,
            fingerprint: reply.fingerprint,
          },
          hostId,
        );
        await read();
        setOpen(false);
      } else if (reply.action === 'inspect') setReview(reply);
      if (reply.action === 'approve') {
        await read();
        setOpen(false);
      }
    } catch (reason) {
      setError(errorDetail(reason));
      setReview(undefined);
    } finally {
      setBusy(false);
    }
  };
  const reconcile = async (receiptId: string) => {
    setHistoryError('');
    setReconciling(true);
    try {
      const result = await window.nesvo.customWorktreeProviders(
        { action: 'reconcile', receiptId, actionId: crypto.randomUUID() },
        hostId,
      );
      if (result.action === 'reconcile') setEvidence(result);
      await read();
    } catch (reason) {
      setHistoryError(errorDetail(reason));
    } finally {
      setReconciling(false);
    }
  };
  return (
    <div className="relative">
      <SettingsSection
        title="Worktree providers"
        action={
          ready &&
          listing && (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setHistory(true)}
              >
                History
              </Button>
              <Dialog
                open={open}
                onOpenChange={next => {
                  if (busy) return;
                  setOpen(next);
                  setError('');
                  setReview(undefined);
                  setSource(initialDefinition);
                }}
              >
                <DialogTrigger asChild>
                  <Button variant="secondary" size="xs">
                    Add provider
                  </Button>
                </DialogTrigger>
                <DialogContent size="lg">
                  <DialogHeader>
                    <DialogTitle>
                      {review
                        ? 'Review worktree provider'
                        : 'Add worktree provider'}
                    </DialogTitle>
                    <DialogDescription>
                      {review
                        ? review.scope
                        : 'A computer default can be overridden by a remote pattern or an exact repository.'}
                    </DialogDescription>
                  </DialogHeader>
                  {review ? (
                    <CodeBlock
                      code={JSON.stringify(
                        {
                          roots: review.roots,
                          commands: review.commands,
                          fingerprint: review.fingerprint,
                        },
                        null,
                        2,
                      )}
                      wrap
                    />
                  ) : (
                    <Field
                      id="worktree-provider-definition"
                      label="Provider definition"
                      hint="An external provider supplies absolute executables and argv for create, remove and list."
                    >
                      <Textarea
                        id="worktree-provider-definition"
                        rows={12}
                        resize="none"
                        mono
                        value={source}
                        onChange={event => setSource(event.target.value)}
                      />
                    </Field>
                  )}
                  {error && <StatusMessage tone="error">{error}</StatusMessage>}
                  <DialogFooter>
                    <DialogClose asChild>
                      <DialogCancel disabled={busy} />
                    </DialogClose>
                    {review && (
                      <Button
                        size="lg"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setReview(undefined)}
                      >
                        Back
                      </Button>
                    )}
                    <Button
                      size="lg"
                      disabled={busy}
                      onClick={() => void submit()}
                    >
                      {review ? 'Approve provider' : 'Review provider'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          )
        }
      >
        {!ready ? (
          <SettingsRow
            title="Unavailable"
            description="Connect a computer that supports custom worktree providers."
          />
        ) : !listing ? (
          <StatusMessage tone={error ? 'error' : 'loading'}>
            {error || 'Loading worktree providers…'}
          </StatusMessage>
        ) : (
          <>
            {!listing.providers.some(
              provider => provider.scope.kind === 'computer',
            ) && (
              <SettingsRow
                title="Built-in Git"
                description="Computer default"
              />
            )}
            {listing.providers.map(provider => (
              <SettingsRow
                key={provider.providerId}
                title={provider.name}
                description={
                  provider.scope.kind === 'repository'
                    ? provider.scope.directory
                    : provider.scope.kind === 'pattern'
                      ? provider.scope.pattern
                      : 'Computer default'
                }
              >
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => setRevoke(provider)}
                >
                  Revoke
                </Button>
              </SettingsRow>
            ))}
          </>
        )}
      </SettingsSection>
      {history && (
        <SettingsDrawer
          title="Worktree provider history"
          closeLabel="Close worktree provider history"
          resizeLabel="Resize worktree provider history"
          onClose={() => setHistory(false)}
        >
          <PanelBody>
            {historyError && (
              <StatusMessage tone="error">{historyError}</StatusMessage>
            )}
            {evidence && (
              <StatusMessage
                tone={evidence.decision === 'inconclusive' ? 'warning' : 'info'}
              >
                {evidence.detail}
                {evidence.checkout && (
                  <CodeBlock code={evidence.checkout} wrap />
                )}
              </StatusMessage>
            )}
            {listing?.history.length ? (
              listing.history.map(receipt => (
                <SettingsRow
                  key={receipt.actionId}
                  title={
                    receipt.operation[0]!.toUpperCase() +
                    receipt.operation.slice(1)
                  }
                  description={`${receipt.state} · ${new Date(receipt.at).toLocaleString()}${receipt.detail ? ' · ' + receipt.detail : ''}`}
                >
                  {receipt.state === 'uncertain' &&
                    (receipt.operation === 'create' ||
                      receipt.operation === 'remove') && (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={reconciling}
                        onClick={() => void reconcile(receipt.actionId)}
                      >
                        Check Git state
                      </Button>
                    )}
                </SettingsRow>
              ))
            ) : (
              <HelperText className="py-3">No decisions yet.</HelperText>
            )}
          </PanelBody>
        </SettingsDrawer>
      )}
      <ConfirmDialog
        open={!!revoke}
        onOpenChange={show => {
          if (!show) setRevoke(undefined);
        }}
        title="Revoke worktree provider?"
        description={
          revoke
            ? `New commands using ${revoke.name} will be refused until its definition is reviewed again.`
            : ''
        }
        confirmLabel="Revoke"
        onConfirm={async () => {
          if (!revoke) return true;
          setError('');
          try {
            await window.nesvo.customWorktreeProviders(
              {
                action: 'revoke',
                actionId: crypto.randomUUID(),
                providerId: revoke.providerId,
              },
              hostId,
            );
            await read();
            return true;
          } catch (reason) {
            setError(errorDetail(reason));
            return false;
          }
        }}
      >
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
      </ConfirmDialog>
    </div>
  );
}
