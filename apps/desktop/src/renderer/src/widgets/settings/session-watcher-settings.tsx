import { useEffect, useState } from 'react';
import {
  sessionMessageWatcherDefinitionSchema,
  type SessionMessageWatcherInput,
  type SessionMessageWatcherReply,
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
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';

type Listing = Extract<SessionMessageWatcherReply, { action: 'read' }>;
type Review = Extract<SessionMessageWatcherReply, { action: 'inspect' }>;
type Watcher = Listing['watchers'][number];
type WakeTarget = { id: string; title: string; mode: string };
type WakeChange = {
  session: WakeTarget;
  enabled: boolean;
  writeCapable: boolean;
};

const stateLabels = { idle: 'Ready', running: 'Running', held: 'Held' };
const summary = (watcher: Watcher) =>
  [
    watcher.state === 'running' && watcher.runner === 'host'
      ? 'Running on the host'
      : stateLabels[watcher.state],
    `${watcher.delivered} accepted`,
    `${watcher.invalidLines} rejected`,
    watcher.restarts ? `${watcher.restarts} restarts` : null,
    watcher.issue,
    watcher.detail,
  ]
    .filter(Boolean)
    .join(' · ');

export function SessionWatcherSettings({
  hostId,
  ready,
  defaultSession,
  sessions = [],
}: {
  hostId: string;
  ready: boolean;
  defaultSession?: { id: string; directory: string };
  sessions?: WakeTarget[];
}) {
  const [data, setData] = useState<Listing>();
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(false);
  const [source, setSource] = useState('');
  const [review, setReview] = useState<Review>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remove, setRemove] = useState<Watcher>();
  const [withApp, setWithApp] = useState<Watcher>();
  const [wake, setWake] = useState<WakeChange>();
  useEffect(() => {
    if (!ready) return;
    let current = true;
    let pending = false;
    const read = async () => {
      if (pending) return;
      pending = true;
      try {
        const state = await window.nesvo.sessionMessageWatchers(
          { action: 'read' },
          hostId,
        );
        if (current && state.action === 'read') setData(state);
      } catch (reason) {
        if (current) setError(errorDetail(reason));
      } finally {
        pending = false;
      }
    };
    void read();
    const timer = setInterval(() => void read(), 3000);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [hostId, ready]);
  const reachable = new Set(
    data?.watchers.flatMap(watcher => [
      ...watcher.definition.allowedSessionIds,
      ...(watcher.defaultSessionId ? [watcher.defaultSessionId] : []),
    ]) ?? [],
  );
  for (const item of data?.wake ?? []) reachable.add(item.sessionId);
  const titleGroups = (data?.watchers ?? []).some(
    watcher => watcher.definition.titleGroup,
  );
  const wakeTargets = sessions.filter(
    session => titleGroups || reachable.has(session.id),
  );
  const execute = async (input: SessionMessageWatcherInput) => {
    setBusy(true);
    setError('');
    try {
      const reply = await window.nesvo.sessionMessageWatchers(input, hostId);
      if (reply.action === 'inspect') setReview(reply);
      else {
        const current = await window.nesvo.sessionMessageWatchers(
          { action: 'read' },
          hostId,
        );
        if (current.action === 'read') setData(current);
      }
      return true;
    } catch (reason) {
      setError(errorDetail(reason));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    try {
      const parsed = sessionMessageWatcherDefinitionSchema.parse(
        JSON.parse(source),
      );
      const ok = await execute(
        review
          ? {
              action: 'approve',
              actionId: crypto.randomUUID(),
              definition: parsed,
              revision: review.revision,
            }
          : { action: 'inspect', definition: parsed },
      );
      if (review && ok) setOpen(false);
      if (!ok) setReview(undefined);
    } catch (reason) {
      setError(errorDetail(reason));
    }
  };
  return (
    <div className="relative">
      <SettingsSection
        title="Session message watchers"
        action={
          ready &&
          data && (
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
                  setSource(
                    JSON.stringify(
                      {
                        version: 1,
                        name: '',
                        source: '',
                        directory: defaultSession?.directory ?? '',
                        command: {
                          executable: '',
                          argv: [],
                          timeoutMs: 300000,
                        },
                        destination: 'session',
                        defaultSessionId: defaultSession?.id ?? '',
                        allowedSessionIds: defaultSession
                          ? [defaultSession.id]
                          : [],
                        kinds: ['notify'],
                        eventsPerMinute: 10,
                        startWithApp: false,
                      },
                      null,
                      2,
                    ),
                  );
                }}
              >
                <DialogTrigger asChild>
                  <Button variant="secondary" size="xs">
                    Add watcher
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-xl">
                  <DialogHeader>
                    <DialogTitle>
                      {review
                        ? 'Review watcher command'
                        : 'Add session message watcher'}
                    </DialogTitle>
                    <DialogDescription>
                      {review
                        ? review.cwd
                        : 'The approved command emits one JSON event per line. Each event names a session ID or, with a title group, an exact session title. Unresolved events go to the Inbox.'}
                    </DialogDescription>
                  </DialogHeader>
                  {review ? (
                    <CodeBlock
                      code={JSON.stringify(
                        {
                          executable: review.executable,
                          argv: review.argv,
                          revision: review.revision,
                        },
                        null,
                        2,
                      )}
                      wrap
                    />
                  ) : (
                    <Field
                      id="watcher-definition"
                      label="Watcher definition"
                      hint="Use an absolute executable and fixed arguments. Add titleGroup to route events by session title within one group."
                    >
                      <Textarea
                        id="watcher-definition"
                        rows={13}
                        value={source}
                        onChange={event => setSource(event.target.value)}
                        className="resize-none font-mono"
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
                      {review ? 'Approve watcher' : 'Review command'}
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
            title="Watcher lease unavailable"
            description="Connect a computer that supports leased session watchers."
          />
        ) : !data ? (
          <StatusMessage tone={error ? 'error' : 'loading'}>
            {error || 'Loading watchers…'}
          </StatusMessage>
        ) : (
          <>
            {!data.watchers.length && <SettingsRow title="No watchers" />}
            {data.watchers.map(watcher => (
              <SettingsRow
                key={watcher.id}
                title={`${watcher.name} · ${watcher.source}`}
                description={summary(watcher)}
              >
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Start with app
                  <Switch
                    aria-label={`Start ${watcher.name} with the app`}
                    checked={watcher.definition.startWithApp === true}
                    disabled={busy}
                    onCheckedChange={() => setWithApp(watcher)}
                  />
                </label>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void execute({
                      action: watcher.state === 'running' ? 'stop' : 'start',
                      actionId: crypto.randomUUID(),
                      watcherId: watcher.id,
                    })
                  }
                >
                  {watcher.state === 'running' ? 'Stop' : 'Start'}
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setRemove(watcher)}
                >
                  Revoke
                </Button>
              </SettingsRow>
            ))}
            {error && !open && (
              <StatusMessage tone="error">{error}</StatusMessage>
            )}
          </>
        )}
      </SettingsSection>
      {ready && data && wakeTargets.length > 0 && (
        <SettingsSection title="Autonomous wake" className="mt-4">
          {wakeTargets.map(session => {
            const setting = data.wake.find(
              item => item.sessionId === session.id,
            );
            return (
              <SettingsRow
                key={session.id}
                title={session.title}
                description={
                  setting
                    ? setting.writeCapable
                      ? 'Watcher messages start a turn, also while the session can write.'
                      : session.mode === 'read-only'
                        ? 'Watcher messages start a turn in this read-only session.'
                        : 'Waits for your next message while the session can write.'
                    : 'Watcher messages wait for your next message.'
                }
              >
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Wake
                  <Switch
                    aria-label={`Wake ${session.title} for watcher messages`}
                    checked={!!setting}
                    disabled={busy}
                    onCheckedChange={enabled =>
                      void execute({
                        action: 'wake',
                        actionId: crypto.randomUUID(),
                        sessionId: session.id,
                        enabled,
                        writeCapable: false,
                      })
                    }
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Write-capable
                  <Switch
                    aria-label={`Wake ${session.title} while it can write`}
                    checked={setting?.writeCapable === true}
                    disabled={busy || !setting}
                    onCheckedChange={writeCapable =>
                      writeCapable
                        ? setWake({ session, enabled: true, writeCapable })
                        : void execute({
                            action: 'wake',
                            actionId: crypto.randomUUID(),
                            sessionId: session.id,
                            enabled: true,
                            writeCapable: false,
                          })
                    }
                  />
                </label>
              </SettingsRow>
            );
          })}
        </SettingsSection>
      )}
      {history && (
        <SettingsDrawer
          title="Watcher history"
          closeLabel="Close watcher history"
          resizeLabel="Resize watcher history"
          onClose={() => setHistory(false)}
        >
          <PanelBody>
            {data?.history.length ? (
              data.history.map(entry => (
                <SettingsRow
                  key={entry.id}
                  title={
                    {
                      approve: 'Approved',
                      start: 'Started',
                      stop: 'Stopped',
                      revoke: 'Revoked',
                      held: 'Held',
                      restart: 'Restarted',
                    }[entry.action] +
                    (entry.actor && entry.actor !== 'owner'
                      ? ` by ${entry.actor === 'system' ? 'Nesvo' : entry.actor}`
                      : '')
                  }
                  description={
                    entry.detail ?? new Date(entry.at).toLocaleString()
                  }
                />
              ))
            ) : (
              <SettingsRow title="No decisions yet" />
            )}
          </PanelBody>
        </SettingsDrawer>
      )}
      <ConfirmDialog
        open={!!withApp}
        onOpenChange={next => {
          if (!next) setWithApp(undefined);
        }}
        title={
          withApp?.definition.startWithApp
            ? 'Stop starting with the app?'
            : 'Start with the app?'
        }
        description={
          withApp?.definition.startWithApp
            ? 'The watcher then needs Start each time the app opens.'
            : 'The host starts this approved command whenever Nesvo starts, without a Start click. A changed command still needs a new approval.'
        }
        confirmLabel={withApp?.definition.startWithApp ? 'Turn off' : 'Turn on'}
        onConfirm={async () => {
          if (!withApp) return true;
          const definition = {
            ...withApp.definition,
            startWithApp: !withApp.definition.startWithApp,
          };
          try {
            const inspected = await window.nesvo.sessionMessageWatchers(
              { action: 'inspect', definition },
              hostId,
            );
            if (inspected.action !== 'inspect') return false;
            return execute({
              action: 'approve',
              actionId: crypto.randomUUID(),
              definition,
              revision: inspected.revision,
              watcherId: withApp.id,
            });
          } catch (reason) {
            setError(errorDetail(reason));
            return false;
          }
        }}
      >
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
      </ConfirmDialog>
      <ConfirmDialog
        open={!!wake}
        onOpenChange={next => {
          if (!next) setWake(undefined);
        }}
        title="Wake while the session can write?"
        description={`Watcher messages for ${wake?.session.title ?? 'this session'} will start a turn under its current permission mode without your message. Event text stays data.`}
        confirmLabel="Allow"
        onConfirm={() =>
          wake
            ? execute({
                action: 'wake',
                actionId: crypto.randomUUID(),
                sessionId: wake.session.id,
                enabled: true,
                writeCapable: true,
              })
            : true
        }
      >
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
      </ConfirmDialog>
      <ConfirmDialog
        open={!!remove}
        onOpenChange={next => {
          if (!next) setRemove(undefined);
        }}
        title="Revoke watcher?"
        description="The host stops the command and withdraws its delivery grant."
        confirmLabel="Revoke"
        onConfirm={() =>
          remove
            ? execute({
                action: 'revoke',
                actionId: crypto.randomUUID(),
                watcherId: remove.id,
              })
            : true
        }
      >
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
      </ConfirmDialog>
    </div>
  );
}
