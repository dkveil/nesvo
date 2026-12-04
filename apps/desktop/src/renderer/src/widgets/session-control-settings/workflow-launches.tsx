import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { PathInput } from '@/shared/ui/path-input';
import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  WORKFLOW_LAUNCH_ANY,
  workflowLaunchEntrySchema,
  workflowLaunchLimits,
  type DesktopApi,
  type SessionMode,
  type WorkflowLaunchEntry,
  type WorkflowLaunchPolicyState,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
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
import { IconButton } from '@/shared/ui/icon-button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';

type WorkflowLaunchSettingsProps = {
  hostId: string;
  api: Pick<
    DesktopApi,
    'readWorkflowLaunchPolicy' | 'saveWorkflowLaunchPolicy'
  >;
};

const MODES: { mode: SessionMode; label: string }[] = [
  { mode: 'read-only', label: 'Plan / Read-only' },
  { mode: 'accept-edits', label: 'Accept edits' },
  { mode: 'supervised', label: 'Supervised / Workspace edits' },
  { mode: 'auto', label: 'Auto' },
  { mode: 'full-access', label: 'Full access' },
];

const modeLabels = (modes: SessionMode[]) =>
  MODES.filter(({ mode }) => modes.includes(mode))
    .map(({ label }) => label)
    .join(', ');

const entryKey = (entry: WorkflowLaunchEntry) =>
  [entry.workflow, entry.folder, ...entry.modes].join('\n');

export function WorkflowLaunchSettings({
  hostId,
  api,
}: WorkflowLaunchSettingsProps) {
  const [state, setState] = useState<WorkflowLaunchPolicyState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [workflow, setWorkflow] = useState('');
  const [folder, setFolder] = useState('');
  const [modes, setModes] = useState<SessionMode[]>(['read-only']);
  useEffect(() => {
    let current = true;
    api.readWorkflowLaunchPolicy(hostId).then(
      loaded => {
        if (current) setState(loaded);
      },
      failure => {
        if (current) setError(errorDetail(failure));
      },
    );
    return () => {
      current = false;
    };
  }, [api, hostId]);
  const draft = workflowLaunchEntrySchema.safeParse({
    workflow,
    folder,
    modes,
  });
  const save = async (entries: WorkflowLaunchEntry[]) => {
    if (!state) return false;
    setBusy(true);
    setError('');
    try {
      setState(
        await api.saveWorkflowLaunchPolicy(
          {
            actionId: crypto.randomUUID(),
            expectedRevision: state.revision,
            policy: { entries },
          },
          hostId,
        ),
      );
      return true;
    } catch (failure) {
      setError(errorDetail(failure));
      api.readWorkflowLaunchPolicy(hostId).then(setState, () => undefined);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const entries = state?.policy.entries ?? [];
  const full = entries.length >= workflowLaunchLimits.entries;
  return (
    <SettingsSection
      title="Workflow launches"
      description="Coordinators can start workflows covered by these rules. Other launches follow this computer’s autonomy level."
      action={
        state && (
          <Dialog
            open={adding}
            onOpenChange={open => {
              if (busy) return;
              setAdding(open);
              setWorkflow('');
              setFolder('');
              setModes(['read-only']);
              setError('');
            }}
          >
            <DialogTrigger asChild>
              <Button variant="secondary" size="xs" disabled={full}>
                Add launch
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Allow a workflow launch</DialogTitle>
                <DialogDescription>
                  Name a workflow and a folder, or use {WORKFLOW_LAUNCH_ANY} as
                  a wildcard. The run keeps every gate of its workflow.
                </DialogDescription>
              </DialogHeader>
              <Field id="launch-workflow" label="Workflow">
                <Input
                  id="launch-workflow"
                  value={workflow}
                  placeholder="ship-change or *"
                  maxLength={workflowLaunchLimits.workflow}
                  onChange={event => setWorkflow(event.target.value)}
                />
              </Field>
              <Field
                id="launch-folder"
                label="Folder"
                hint="An absolute path. A trailing /* covers the folders below it."
              >
                <PathInput
                  id="launch-folder"
                  value={folder}
                  placeholder="/work/project or *"
                  maxLength={workflowLaunchLimits.folder}
                  onChange={event => setFolder(event.target.value)}
                />
              </Field>
              <Field id="launch-modes" label="Permission modes" as="span">
                <div
                  role="group"
                  aria-labelledby="launch-modes-label"
                  className="grid grid-cols-2 gap-x-4 gap-y-1.5"
                >
                  {MODES.map(({ mode, label }) => (
                    <Label key={mode} className="flex items-center gap-2">
                      <Checkbox
                        checked={modes.includes(mode)}
                        onCheckedChange={checked =>
                          setModes(
                            checked === true
                              ? [...modes, mode]
                              : modes.filter(item => item !== mode),
                          )
                        }
                      />
                      <Text size="ui" weight="normal">
                        {label}
                      </Text>
                    </Label>
                  ))}
                </div>
              </Field>
              {modes.includes('full-access') && (
                <StatusMessage tone="warning">
                  Full access also needs Allow Full access mode in Permissions.
                </StatusMessage>
              )}
              {error && <StatusMessage tone="error">{error}</StatusMessage>}
              <DialogFooter>
                <DialogClose asChild>
                  <DialogCancel disabled={busy} />
                </DialogClose>
                <Button
                  size="lg"
                  disabled={busy || !draft.success}
                  onClick={() => {
                    if (draft.success)
                      void save([...entries, draft.data]).then(saved => {
                        if (saved) setAdding(false);
                      });
                  }}
                >
                  Allow launch
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )
      }
    >
      {!state ? (
        <StatusMessage tone={error ? 'error' : 'loading'}>
          {error || 'Loading workflow launches…'}
        </StatusMessage>
      ) : entries.length === 0 ? (
        <HelperText className="py-3">
          No workflow launch rules. Add a rule here or choose Always allow on a
          launch request in the Inbox.
        </HelperText>
      ) : (
        entries.map((entry, index) => (
          <SettingsRow
            key={entryKey(entry)}
            title={
              entry.workflow === WORKFLOW_LAUNCH_ANY
                ? 'Any workflow'
                : entry.workflow
            }
            description={
              <span className="flex min-w-0 items-center gap-1.5">
                {entry.folder === WORKFLOW_LAUNCH_ANY ? (
                  'Any folder'
                ) : (
                  <MiddleTruncatedText path value={entry.folder} />
                )}
                <span aria-hidden="true">·</span>
                <span className="truncate">{modeLabels(entry.modes)}</span>
              </span>
            }
          >
            <IconButton
              label={`Remove launch ${entry.workflow} in ${entry.folder}`}
              disabled={busy}
              onClick={() =>
                void save(entries.filter((_, position) => position !== index))
              }
            >
              <Trash2 />
            </IconButton>
          </SettingsRow>
        ))
      )}
      {state && !adding && error && (
        <StatusMessage tone="error">{error}</StatusMessage>
      )}
    </SettingsSection>
  );
}
