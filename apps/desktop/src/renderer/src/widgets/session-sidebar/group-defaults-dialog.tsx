import { useEffect, useState } from 'react';
import {
  providerSessionModes,
  sessionGroupDefaultsSchema,
  type ClaudeStatus,
  type CodexStatus,
  type ProviderProfile,
  type SessionGroup,
  type SessionGroupDefaults,
  type SessionWorkflow,
} from '@nesvo/contracts';
import { modeLabel, providers, type Provider } from '@/entities/session';
import { ProfileSelect } from '@/features/provider-profiles/profile-select';
import {
  defaultProfileKey,
  readNewSessionDefaults,
} from '@/features/new-thread/new-session-defaults';
import {
  providerModels,
  selectedOption,
} from '@/features/new-thread/provider-options';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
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
import { Textarea } from '@/shared/ui/textarea';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusMessage } from '@/shared/ui/status-message';

type Props = {
  group: SessionGroup | null;
  hostId: string;
  profiles: ProviderProfile[];
  editors: { id: string; title: string }[];
  onOpenChange: (open: boolean) => void;
  onSave: (
    defaults: SessionGroupDefaults,
    notes?: {
      expectedVersion: number;
      text: string;
      editorSessionId?: string | null;
    },
  ) => Promise<boolean>;
};

const ANY = 'any';
const INHERIT_MODEL = 'inherit';

type Draft = {
  directory: string;
  provider: Provider | typeof ANY;
  profileId?: string | null;
  model: string;
  mode: string;
  workflowName: string;
  workflowRoot: SessionWorkflow['root'];
};

const toDraft = (defaults: SessionGroupDefaults): Draft => ({
  directory: defaults.directory ?? '',
  provider: defaults.provider ?? ANY,
  profileId: defaults.profileId,
  model: defaults.model ?? '',
  mode: defaults.mode ?? ANY,
  workflowName: defaults.workflow?.name ?? '',
  workflowRoot: defaults.workflow?.root ?? 'project',
});

const toDefaults = (draft: Draft) => {
  const provider = draft.provider === ANY ? undefined : draft.provider;
  return sessionGroupDefaultsSchema.safeParse({
    ...(draft.directory.trim() ? { directory: draft.directory.trim() } : {}),
    ...(provider ? { provider, profileId: draft.profileId } : {}),
    ...(provider && draft.model.trim() ? { model: draft.model.trim() } : {}),
    ...(provider && draft.mode !== ANY ? { mode: draft.mode } : {}),
    ...(draft.workflowName.trim()
      ? {
          workflow: {
            name: draft.workflowName.trim(),
            root: draft.workflowRoot,
          },
        }
      : {}),
  });
};

export function GroupDefaultsDialog({
  group,
  hostId,
  profiles,
  editors,
  onOpenChange,
  onSave,
}: Props) {
  const [draft, setDraft] = useState<Draft>(() =>
    toDraft(group?.defaults ?? {}),
  );
  const [originalNotes] = useState(group?.notes);
  const [notes, setNotes] = useState(originalNotes?.text ?? '');
  const [editor, setEditor] = useState(
    originalNotes?.editorSessionId ?? 'owner',
  );
  const [saving, setSaving] = useState(false);
  const { provider } = draft;
  const profileId =
    draft.profileId === undefined && provider !== ANY
      ? readNewSessionDefaults().profileIds[defaultProfileKey(hostId, provider)]
      : draft.profileId;
  const groupId = group?.id;
  const catalogKey = JSON.stringify([hostId, groupId, provider, profileId]);
  const [catalog, setCatalog] = useState<{
    key: string;
    status: ClaudeStatus | CodexStatus | null;
  }>();
  const [modelReset, setModelReset] = useState(false);
  useEffect(() => {
    if (!groupId || provider === ANY) return;
    let current = true;
    const read =
      provider === 'Codex'
        ? window.nesvo.codexStatus
        : window.nesvo.claudeStatus;
    void read(hostId, profileId ? { profileId } : undefined).then(
      status => {
        if (current)
          setCatalog({
            key: catalogKey,
            status:
              status.status === 'ready' && status.modelsCheckedAt
                ? status
                : null,
          });
      },
      () => {
        if (current) setCatalog({ key: catalogKey, status: null });
      },
    );
    return () => {
      current = false;
    };
  }, [catalogKey, groupId, hostId, profileId, provider]);
  const selectedCatalog = catalog?.key === catalogKey ? catalog : undefined;
  const models = providerModels(selectedCatalog?.status);
  const selected = selectedOption(models, draft.model);
  const selection = selected?.resolvedId
    ? draft.model
    : (selected?.id ?? draft.model);
  const savedModel = draft.model && !selected;
  const catalogHint =
    provider === ANY
      ? undefined
      : !selectedCatalog
        ? 'Checking models on this computer…'
        : !selectedCatalog.status
          ? 'Model catalog is unavailable on this computer.'
          : savedModel
            ? 'The saved model is unavailable for this provider account.'
            : undefined;
  const modelHint = modelReset
    ? ['Model reset to the desktop default.', catalogHint]
        .filter(Boolean)
        .join(' ')
    : catalogHint;
  const parsed = toDefaults(draft);
  const change = (patch: Partial<Draft>) =>
    setDraft(previous => ({ ...previous, ...patch }));
  const modes =
    draft.provider === ANY ? [] : providerSessionModes[draft.provider];
  return (
    <Dialog
      open={!!group}
      onOpenChange={open => {
        if (!saving) onOpenChange(open);
      }}
    >
      <DialogContent className="gap-4 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Settings for {group?.name}</DialogTitle>
          <DialogDescription>
            Folder and provider defaults apply to new sessions. Topic notes
            apply from the next turn.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Field id="group-default-directory" label="Folder">
            <Input
              size="lg"
              id="group-default-directory"
              placeholder="Absolute path on this computer"
              value={draft.directory}
              maxLength={4096}
              onChange={event => change({ directory: event.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="group-default-provider" label="Provider">
              <Select
                value={draft.provider}
                onValueChange={value => {
                  setModelReset(!!draft.model);
                  change({
                    provider: value as Draft['provider'],
                    profileId: undefined,
                    mode: ANY,
                    model: '',
                  });
                }}
              >
                <SelectTrigger
                  size="lg"
                  id="group-default-provider"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>No default</SelectItem>
                  {providers.map(provider => (
                    <SelectItem key={provider} value={provider}>
                      {provider}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="group-default-mode" label="Permissions">
              <Select
                value={draft.mode}
                disabled={draft.provider === ANY}
                onValueChange={mode => change({ mode })}
              >
                <SelectTrigger
                  size="lg"
                  id="group-default-mode"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>No default</SelectItem>
                  {draft.provider !== ANY &&
                    modes.map(mode => (
                      <SelectItem key={mode} value={mode}>
                        {modeLabel(draft.provider as Provider, mode)}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field id="group-default-profile" label="Provider account">
            <ProfileSelect
              id="group-default-profile"
              className="w-full"
              profiles={profiles}
              provider={draft.provider === ANY ? null : draft.provider}
              value={draft.profileId}
              inherit="Use desktop default"
              onChange={profileId => change({ profileId })}
            />
          </Field>
          <Field id="group-default-model" label="Model" hint={modelHint}>
            <Select
              value={selection ? 'model:' + selection : INHERIT_MODEL}
              disabled={provider === ANY}
              onValueChange={value => {
                setModelReset(false);
                change({
                  model:
                    value === INHERIT_MODEL ? '' : value.slice('model:'.length),
                });
              }}
            >
              <SelectTrigger
                id="group-default-model"
                size="lg"
                className="w-full"
                aria-describedby={
                  modelHint ? 'group-default-model-hint' : undefined
                }
              >
                <SelectValue>
                  {selected?.resolvedId && selected.id !== draft.model
                    ? selected.label
                    : undefined}
                </SelectValue>
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={INHERIT_MODEL}>
                  Use desktop default
                </SelectItem>
                {models.map(model => (
                  <SelectItem key={model.id} value={'model:' + model.id}>
                    {model.label}
                    {model.resolvedId && <Badge size="xs">Default</Badge>}
                  </SelectItem>
                ))}
                {savedModel && (
                  <SelectItem value={'model:' + draft.model} disabled>
                    {draft.model} (saved)
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <Field id="group-default-workflow" label="Workflow">
              <Input
                size="lg"
                id="group-default-workflow"
                placeholder="No default"
                value={draft.workflowName}
                maxLength={200}
                onChange={event => change({ workflowName: event.target.value })}
              />
            </Field>
            <Field id="group-default-workflow-root" label="Source">
              <Select
                value={draft.workflowRoot}
                disabled={!draft.workflowName.trim()}
                onValueChange={value =>
                  change({ workflowRoot: value as SessionWorkflow['root'] })
                }
              >
                <SelectTrigger
                  size="lg"
                  id="group-default-workflow-root"
                  className="w-28"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="project">Project</SelectItem>
                  <SelectItem value="global">Global</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field
            id="group-topic-notes"
            label="Topic notes"
            hint="Sessions in this group receive your notes on their next turn."
          >
            <Textarea
              id="group-topic-notes"
              value={notes}
              maxLength={8192}
              onChange={event => setNotes(event.target.value)}
            />
          </Field>
          <Field id="group-note-editor" label="Who can edit topic notes?">
            <Select value={editor} onValueChange={setEditor}>
              <SelectTrigger id="group-note-editor">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="owner">Only me</SelectItem>
                {editors.map(session => (
                  <SelectItem key={session.id} value={session.id}>
                    Me and {session.title}
                  </SelectItem>
                ))}
                {editor !== 'owner' &&
                  !editors.some(session => session.id === editor) && (
                    <SelectItem value={editor} disabled>
                      Previously selected session
                    </SelectItem>
                  )}
              </SelectContent>
            </Select>
          </Field>
          {!parsed.success && (
            <StatusMessage tone="error">
              {parsed.error.issues[0]?.message}
            </StatusMessage>
          )}
        </div>
        <DialogFooter>
          <DialogCancel disabled={saving} onClick={() => onOpenChange(false)} />
          <Button
            size="lg"
            type="button"
            disabled={saving || !parsed.success}
            onClick={async () => {
              if (!parsed.success) return;
              setSaving(true);
              const saved = await onSave(
                parsed.data,
                notes !== (originalNotes?.text ?? '') ||
                  editor !== (originalNotes?.editorSessionId ?? 'owner')
                  ? {
                      expectedVersion: originalNotes?.version ?? 0,
                      text: notes,
                      editorSessionId: editor === 'owner' ? null : editor,
                    }
                  : undefined,
              );
              setSaving(false);
              if (saved) onOpenChange(false);
            }}
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
