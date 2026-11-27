import { autonomyAllows } from '@/features/computer-autonomy/autonomy-allows';
import { useEffect, useId, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import {
  sessionMessageWatcherDefinitionSchema,
  type SessionMessageWatcherDefinition,
  type SessionMessageWatcherInput,
  type SessionMessageWatcherReply,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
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
} from '@/shared/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Field } from '@/shared/ui/field';
import { IconButton } from '@/shared/ui/icon-button';
import { Input } from '@/shared/ui/input';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { PanelBody } from '@/shared/ui/panel';
import { PathInput } from '@/shared/ui/path-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';
import { SettingsDrawer } from './settings-drawer';

type Listing = Extract<SessionMessageWatcherReply, { action: 'read' }>;
type Review = Extract<SessionMessageWatcherReply, { action: 'inspect' }>;
type Watcher = Listing['watchers'][number];
type SessionOption = {
  id: string;
  title: string;
  mode: string;
  groupId: string | null;
};
type GroupOption = { id: string; name: string };
type Draft = {
  name: string;
  source: string;
  executable: string;
  argv: string;
  directory: string;
  target: string;
  kinds: 'notify' | 'both';
  format: 'json' | 'text';
  onSuccess: 'once' | 'restart';
  maxFailures: string;
};

const emptyDraft = (directory = ''): Draft => ({
  name: '',
  source: '',
  executable: '',
  argv: '',
  directory,
  target: '',
  kinds: 'notify',
  format: 'json',
  onSuccess: 'restart',
  maxFailures: '8',
});

const sentence = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

const baseName = (path: string) => path.split(/[\\/]/).at(-1) ?? path;

const commandText = (definition: SessionMessageWatcherDefinition) =>
  [
    baseName(definition.command.executable),
    ...definition.command.argv.map(baseName),
  ].join(' ');

const actionLabels: Record<Listing['history'][number]['action'], string> = {
  approve: 'Approved',
  start: 'Started',
  stop: 'Stopped',
  revoke: 'Revoked',
  held: 'Stopped',
  restart: 'Restarted',
};

export function SessionWatcherSettings({
  hostId,
  ready,
  defaultSession,
  sessions = [],
  groups = [],
}: {
  hostId: string;
  ready: boolean;
  defaultSession?: { id: string; directory: string };
  sessions?: SessionOption[];
  groups?: GroupOption[];
}) {
  const formId = useId();
  const [data, setData] = useState<Listing>();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [review, setReview] = useState<{
    reply: Review;
    definition: SessionMessageWatcherDefinition;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [details, setDetails] = useState<string>();
  const [remove, setRemove] = useState<Watcher>();
  const [withApp, setWithApp] = useState<Watcher>();
  const [writeWake, setWriteWake] = useState<SessionOption>();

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

  const execute = async (input: SessionMessageWatcherInput) => {
    setBusy(true);
    setError('');
    try {
      await window.nesvo.sessionMessageWatchers(input, hostId);
      const current = await window.nesvo.sessionMessageWatchers(
        { action: 'read' },
        hostId,
      );
      if (current.action === 'read') setData(current);
      return true;
    } catch (reason) {
      setError(errorDetail(reason));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const groupName = (definition: SessionMessageWatcherDefinition) => {
    const group = definition.titleGroup;
    if (!group) return undefined;
    return group.kind === 'name'
      ? group.name
      : (groups.find(item => item.id === group.id)?.name ?? 'a group');
  };
  const targetLabel = (definition: SessionMessageWatcherDefinition) => {
    if (
      definition.destination === 'inbox' &&
      !definition.allowedSessionIds.length &&
      !definition.titleGroup
    )
      return 'Inbox';
    const group = groupName(definition);
    if (group) return `sessions in ${group}`;
    const first = sessions.find(
      session => session.id === definition.allowedSessionIds[0],
    );
    const more = definition.allowedSessionIds.length - 1;
    return (
      (first?.title ?? 'one session') + (more > 0 ? ` and ${more} more` : '')
    );
  };
  const stateLabel = (watcher: Watcher) => {
    if (watcher.state === 'running') return 'Running';
    if (watcher.state === 'held') return 'Stopped';
    return watcher.definition.startWithApp ? 'Starts with the app' : 'Ready';
  };
  const summary = (watcher: Watcher) =>
    [
      `${watcher.source} to ${targetLabel(watcher.definition)}`,
      stateLabel(watcher),
      watcher.issue ? 'needs attention' : null,
    ]
      .filter(Boolean)
      .join(' · ');

  const definitionFrom = (value: Draft) => {
    const [kind, id] = value.target.split(':');
    const group = kind === 'group' ? id : undefined;
    const session = kind === 'session' ? id : undefined;
    return sessionMessageWatcherDefinitionSchema.parse({
      version: 1,
      name: value.name,
      source: value.source,
      directory: value.directory,
      command: {
        executable: value.executable,
        argv: value.argv
          .split('\n')
          .map(line => line.trim())
          .filter(Boolean),
        timeoutMs: 300_000,
      },
      destination: kind === 'inbox' ? 'inbox' : 'session',
      format: value.format,
      onSuccess: value.onSuccess,
      maxFailures: Number(value.maxFailures),
      ...(session ? { defaultSessionId: session } : {}),
      allowedSessionIds: session ? [session] : [],
      ...(group ? { titleGroup: { kind: 'id', id: group } } : {}),
      kinds: value.kinds === 'both' ? ['notify', 'send'] : ['notify'],
    });
  };

  const submit = async () => {
    setError('');
    if (review) {
      setBusy(true);
      const ok = await execute({
        action: 'approve',
        actionId: crypto.randomUUID(),
        definition: review.definition,
        revision: review.reply.revision,
      });
      setBusy(false);
      if (ok) setOpen(false);
      return;
    }
    try {
      const definition = definitionFrom(draft);
      setBusy(true);
      const reply = await window.nesvo.sessionMessageWatchers(
        { action: 'inspect', definition },
        hostId,
      );
      if (reply.action !== 'inspect') return;
      if (
        await autonomyAllows(hostId, {
          category: 'definition-approval',
          key: `watcher/${reply.revision}`,
          summary: 'Approved a watcher command',
        })
      ) {
        const ok = await execute({
          action: 'approve',
          actionId: crypto.randomUUID(),
          definition,
          revision: reply.revision,
        });
        if (ok) setOpen(false);
        return;
      }
      setReview({ reply, definition });
    } catch (reason) {
      setError(
        reason instanceof Error && reason.name === 'ZodError'
          ? 'Fill in the name, source, command, folder and destination.'
          : errorDetail(reason),
      );
    } finally {
      setBusy(false);
    }
  };

  const setStartWithApp = async (watcher: Watcher) => {
    const definition = {
      ...watcher.definition,
      startWithApp: !watcher.definition.startWithApp,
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
        watcherId: watcher.id,
      });
    } catch (reason) {
      setError(errorDetail(reason));
      return false;
    }
  };

  const wake = (
    session: SessionOption,
    enabled: boolean,
    writeCapable: boolean,
  ) =>
    execute({
      action: 'wake',
      actionId: crypto.randomUUID(),
      sessionId: session.id,
      enabled,
      writeCapable,
    });

  const selected = data?.watchers.find(watcher => watcher.id === details);
  const reachable = selected
    ? sessions.filter(session => {
        const definition = selected.definition;
        const group = definition.titleGroup;
        if (definition.allowedSessionIds.includes(session.id)) return true;
        if (!group) return false;
        const groupId =
          group.kind === 'id'
            ? group.id
            : groups.find(item => item.name === group.name)?.id;
        return !!groupId && session.groupId === groupId;
      })
    : [];

  const field = (name: keyof Draft) => `${formId}-${name}`;

  return (
    <div className="relative">
      <SettingsSection
        title="Session message watchers"
        description="Approved commands that turn events from other systems into session messages."
        action={
          ready &&
          data && (
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                setDraft(emptyDraft(defaultSession?.directory));
                setReview(undefined);
                setError('');
                setOpen(true);
              }}
            >
              Add watcher
            </Button>
          )
        }
      >
        {!ready ? (
          <SettingsRow
            title="Watchers are unavailable"
            description="Update this computer’s Nesvo host to use watchers."
          />
        ) : !data ? (
          <StatusMessage tone={error ? 'error' : 'loading'}>
            {error || 'Loading watchers…'}
          </StatusMessage>
        ) : !data.watchers.length ? (
          <SettingsRow title="No watchers yet" />
        ) : (
          data.watchers.map(watcher => (
            <SettingsRow
              key={watcher.id}
              title={watcher.name}
              description={summary(watcher)}
            >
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
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <IconButton label={`More actions for ${watcher.name}`}>
                    <MoreHorizontal />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-48">
                  <DropdownMenuItem onSelect={() => setDetails(watcher.id)}>
                    Details
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setWithApp(watcher)}>
                    {watcher.definition.startWithApp
                      ? 'Stop starting with the app'
                      : 'Start with the app'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setRemove(watcher)}
                  >
                    Revoke…
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SettingsRow>
          ))
        )}
        {error && !open && !details && (
          <StatusMessage tone="error">{error}</StatusMessage>
        )}
      </SettingsSection>

      <Dialog
        open={open}
        onOpenChange={next => {
          if (!busy) setOpen(next);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {review ? 'Approve watcher' : 'Add watcher'}
            </DialogTitle>
            <DialogDescription>
              {review
                ? 'Nesvo runs this command and treats each line it prints as data.'
                : 'The command prints one JSON event per line. Events without a matching session go to the Inbox.'}
            </DialogDescription>
          </DialogHeader>
          {review ? (
            <KeyValueList
              density="comfortable"
              entries={[
                {
                  key: 'command',
                  label: 'Command',
                  value: (
                    <MiddleTruncatedText
                      value={commandText(review.definition)}
                      title={[
                        review.reply.executable,
                        ...review.reply.argv,
                      ].join(' ')}
                    />
                  ),
                },
                {
                  key: 'folder',
                  label: 'Folder',
                  value: (
                    <MiddleTruncatedText
                      value={review.reply.cwd}
                      path
                      title={review.reply.cwd}
                    />
                  ),
                },
                {
                  key: 'target',
                  label: 'Delivers to',
                  value: sentence(targetLabel(review.definition)),
                },
                {
                  key: 'start',
                  label: 'Starts',
                  value: 'When you start it',
                },
                {
                  key: 'on-success',
                  label: 'On success',
                  value:
                    review.definition.onSuccess === 'once'
                      ? 'Finish'
                      : 'Restart',
                },
                {
                  key: 'failure-limit',
                  label: 'Failures before Inbox',
                  value: String(review.definition.maxFailures ?? 8),
                },
              ]}
            />
          ) : (
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <Field id={field('name')} label="Name">
                  <Input
                    id={field('name')}
                    size="sm"
                    value={draft.name}
                    placeholder="Task events"
                    onChange={event =>
                      setDraft({ ...draft, name: event.target.value })
                    }
                  />
                </Field>
                <Field id={field('source')} label="Source label">
                  <Input
                    id={field('source')}
                    size="sm"
                    value={draft.source}
                    placeholder="Task system"
                    onChange={event =>
                      setDraft({ ...draft, source: event.target.value })
                    }
                  />
                </Field>
              </div>
              <Field id={field('executable')} label="Executable">
                <PathInput
                  id={field('executable')}
                  value={draft.executable}
                  placeholder="Absolute path"
                  onChange={event =>
                    setDraft({ ...draft, executable: event.target.value })
                  }
                />
              </Field>
              <Field
                id={field('argv')}
                label="Arguments"
                hint="One argument per line."
              >
                <Textarea
                  id={field('argv')}
                  rows={2}
                  value={draft.argv}
                  className="resize-none"
                  onChange={event =>
                    setDraft({ ...draft, argv: event.target.value })
                  }
                />
              </Field>
              <Field id={field('directory')} label="Working folder">
                <PathInput
                  id={field('directory')}
                  value={draft.directory}
                  placeholder="Absolute path"
                  onChange={event =>
                    setDraft({ ...draft, directory: event.target.value })
                  }
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field id={field('target')} label="Deliver to">
                  <Select
                    value={draft.target}
                    onValueChange={target => setDraft({ ...draft, target })}
                  >
                    <SelectTrigger id={field('target')}>
                      <SelectValue placeholder="Choose" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="inbox">Inbox</SelectItem>
                      {groups.map(group => (
                        <SelectItem key={group.id} value={`group:${group.id}`}>
                          Sessions in {group.name}
                        </SelectItem>
                      ))}
                      {sessions.map(session => (
                        <SelectItem
                          key={session.id}
                          value={`session:${session.id}`}
                        >
                          {session.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field id={field('kinds')} label="Events may">
                  <Select
                    value={draft.kinds}
                    disabled={draft.format === 'text'}
                    onValueChange={kinds =>
                      setDraft({ ...draft, kinds: kinds as Draft['kinds'] })
                    }
                  >
                    <SelectTrigger id={field('kinds')}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="notify">Add to history</SelectItem>
                      <SelectItem value="both">
                        Also feed the next turn
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field id={field('format')} label="Command output">
                  <Select
                    value={draft.format}
                    onValueChange={value =>
                      setDraft({
                        ...draft,
                        format: value as Draft['format'],
                        kinds: value === 'text' ? 'notify' : draft.kinds,
                      })
                    }
                  >
                    <SelectTrigger id={field('format')}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="json">JSON events</SelectItem>
                      <SelectItem value="text">Text lines</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field id={field('onSuccess')} label="On success">
                  <Select
                    value={draft.onSuccess}
                    onValueChange={value =>
                      setDraft({
                        ...draft,
                        onSuccess: value as Draft['onSuccess'],
                      })
                    }
                  >
                    <SelectTrigger id={field('onSuccess')}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="restart">Restart</SelectItem>
                      <SelectItem value="once">Finish</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field id={field('maxFailures')} label="Failures before Inbox">
                  <Input
                    id={field('maxFailures')}
                    type="number"
                    min={1}
                    max={8}
                    value={draft.maxFailures}
                    onChange={event =>
                      setDraft({ ...draft, maxFailures: event.target.value })
                    }
                  />
                </Field>
              </div>
            </div>
          )}
          {error && <StatusMessage tone="error">{error}</StatusMessage>}
          <DialogFooter>
            {review ? (
              <Button
                size="lg"
                variant="ghost"
                disabled={busy}
                onClick={() => setReview(undefined)}
              >
                Back
              </Button>
            ) : (
              <DialogClose asChild>
                <DialogCancel disabled={busy} />
              </DialogClose>
            )}
            <Button size="lg" disabled={busy} onClick={() => void submit()}>
              {review ? 'Approve' : 'Review'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selected && (
        <SettingsDrawer
          title={selected.name}
          closeLabel="Close watcher details"
          resizeLabel="Resize watcher details"
          onClose={() => setDetails(undefined)}
        >
          <PanelBody className="space-y-5 p-3">
            <KeyValueList
              density="comfortable"
              entries={[
                { key: 'source', label: 'Source', value: selected.source },
                {
                  key: 'target',
                  label: 'Delivers to',
                  value: sentence(targetLabel(selected.definition)),
                },
                {
                  key: 'state',
                  label: 'State',
                  value:
                    stateLabel(selected) +
                    (selected.runner === 'host' ? ', run by the host' : ''),
                },
                {
                  key: 'events',
                  label: 'Events',
                  value: `${selected.delivered} accepted, ${selected.invalidLines} rejected`,
                },
                ...(selected.issue
                  ? [
                      {
                        key: 'issue',
                        label: 'Last issue',
                        value: selected.issue,
                      },
                    ]
                  : []),
                {
                  key: 'command',
                  label: 'Command',
                  value: (
                    <MiddleTruncatedText
                      value={commandText(selected.definition)}
                      title={[
                        selected.definition.command.executable,
                        ...selected.definition.command.argv,
                      ].join(' ')}
                    />
                  ),
                },
                {
                  key: 'folder',
                  label: 'Folder',
                  value: (
                    <MiddleTruncatedText
                      value={selected.definition.directory}
                      path
                      title={selected.definition.directory}
                    />
                  ),
                },
              ]}
            />
            {reachable.length > 0 && (
              <SettingsSection
                title="Autonomous wake"
                description="A woken session starts a turn for new events without your message."
              >
                {reachable.map(session => {
                  const setting = data?.wake.find(
                    item => item.sessionId === session.id,
                  );
                  return (
                    <SettingsRow
                      key={session.id}
                      title={session.title}
                      description={
                        !setting
                          ? 'Waits for your next message'
                          : setting.writeCapable || session.mode === 'read-only'
                            ? 'Wakes for new events'
                            : 'Waits while it can write'
                      }
                    >
                      <Switch
                        aria-label={`Wake ${session.title}`}
                        checked={!!setting}
                        disabled={busy}
                        onCheckedChange={enabled =>
                          void wake(session, enabled, false)
                        }
                      />
                      {setting && session.mode !== 'read-only' && (
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger asChild>
                            <IconButton
                              label={`Wake options for ${session.title}`}
                            >
                              <MoreHorizontal />
                            </IconButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-56">
                            <DropdownMenuItem
                              onSelect={() =>
                                setting.writeCapable
                                  ? void wake(session, true, false)
                                  : setWriteWake(session)
                              }
                            >
                              {setting.writeCapable
                                ? 'Stop waking while it can write'
                                : 'Wake while it can write'}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </SettingsRow>
                  );
                })}
              </SettingsSection>
            )}
            <SettingsSection title="History">
              {data?.history
                .filter(entry => entry.watcherId === selected.id)
                .slice(0, 8)
                .map(entry => (
                  <SettingsRow
                    key={entry.id}
                    title={
                      actionLabels[entry.action] +
                      (entry.actor === 'system' ? ' by Nesvo' : '')
                    }
                    description={new Date(entry.at).toLocaleString()}
                  />
                ))}
            </SettingsSection>
            {error && <StatusMessage tone="error">{error}</StatusMessage>}
          </PanelBody>
        </SettingsDrawer>
      )}

      <ConfirmDialog
        open={!!withApp}
        onOpenChange={next => {
          if (!next) setWithApp(undefined);
        }}
        tone="default"
        title={
          withApp?.definition.startWithApp
            ? 'Stop starting with the app?'
            : 'Start with the app?'
        }
        description={
          withApp?.definition.startWithApp
            ? 'The watcher then waits for Start each time Nesvo opens.'
            : 'Nesvo starts this approved command whenever it opens. A changed command needs a new approval.'
        }
        confirmLabel={withApp?.definition.startWithApp ? 'Turn off' : 'Turn on'}
        onConfirm={() => (withApp ? setStartWithApp(withApp) : true)}
      />
      <ConfirmDialog
        open={!!writeWake}
        onOpenChange={next => {
          if (!next) setWriteWake(undefined);
        }}
        tone="default"
        title="Wake while it can write?"
        description={`${writeWake?.title ?? 'This session'} will start turns for new events under its current permissions. Event text stays data.`}
        confirmLabel="Allow"
        onConfirm={() => (writeWake ? wake(writeWake, true, true) : true)}
      />
      <ConfirmDialog
        open={!!remove}
        onOpenChange={next => {
          if (!next) setRemove(undefined);
        }}
        title="Revoke watcher?"
        description="Nesvo stops the command and removes its approval."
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
      />
    </div>
  );
}
