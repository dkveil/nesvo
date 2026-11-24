import { useState } from 'react';
import {
  autonomyCategories,
  autonomyCategorySchema,
  autonomyScopeLabels,
  autonomyScopeSchema,
  computerAutonomyLevelLabels,
  computerAutonomyLevelSchema,
  type AutonomyOverride,
  type AutonomyScope,
  type ComputerAutonomyInput,
  type ComputerAutonomyLevel,
} from '@nesvo/contracts';
import { Button } from '@/shared/ui/button';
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
import { Field } from '@/shared/ui/field';
import { FolderPicker } from '@/shared/ui/folder-picker';
import { Input } from '@/shared/ui/input';
import { PathInput } from '@/shared/ui/path-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

type Target = { id: string; label: string };
type ScopeKind = AutonomyScope['kind'];

type AutonomyOverrideDialogProps = {
  open: boolean;
  editing: AutonomyOverride | null;
  local: boolean;
  sessions: Target[];
  automations: Target[];
  onOpenChange: (open: boolean) => void;
  onSave: (input: ComputerAutonomyInput) => void;
};

const kinds: ScopeKind[] = [
  'project',
  'workflow',
  'automation',
  'session',
  'computer',
];
const every = 'every';

export function AutonomyOverrideDialog(props: AutonomyOverrideDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && (
        <OverrideForm key={props.editing?.id ?? 'new'} {...props} />
      )}
    </Dialog>
  );
}

function OverrideForm({
  editing,
  local,
  sessions,
  automations,
  onSave,
}: AutonomyOverrideDialogProps) {
  const [kind, setKind] = useState<ScopeKind>('project');
  const [target, setTarget] = useState('');
  const [category, setCategory] = useState(every);
  const [level, setLevel] = useState<ComputerAutonomyLevel>(
    editing?.level ?? 'ask',
  );
  const choices =
    kind === 'session' ? sessions : kind === 'automation' ? automations : null;
  const scope = editing
    ? { success: true as const, data: editing.scope }
    : autonomyScopeSchema.safeParse(
        kind === 'computer'
          ? { kind }
          : kind === 'project'
            ? { kind, root: target.trim() }
            : kind === 'workflow'
              ? { kind, name: target.trim() }
              : kind === 'automation'
                ? { kind, automationId: target }
                : { kind, sessionId: target },
      );
  const valid =
    scope.success && (!!editing || kind !== 'computer' || category !== every);
  const levelField = (
    <Field id="autonomy-level" label="Level">
      <Select
        value={level}
        onValueChange={value =>
          setLevel(computerAutonomyLevelSchema.parse(value))
        }
      >
        <SelectTrigger id="autonomy-level">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {computerAutonomyLevelSchema.options.map(item => (
            <SelectItem key={item} value={item}>
              {computerAutonomyLevelLabels[item]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>
          {editing ? 'Change override' : 'Add override'}
        </DialogTitle>
        <DialogDescription>
          {editing
            ? 'Choose the level for this override.'
            : 'Choose where the level differs and for which decisions.'}
        </DialogDescription>
      </DialogHeader>
      {editing ? (
        levelField
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field id="autonomy-scope" label="Applies to">
              <Select
                value={kind}
                onValueChange={value => {
                  setKind(value as ScopeKind);
                  setTarget('');
                }}
              >
                <SelectTrigger id="autonomy-scope">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {kinds.map(item => (
                    <SelectItem key={item} value={item}>
                      {autonomyScopeLabels[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {levelField}
          </div>
          {kind !== 'computer' && (
            <Field
              id="autonomy-target"
              label={autonomyScopeLabels[kind]}
              hint={
                kind === 'project'
                  ? 'The repository folder on this computer.'
                  : kind === 'workflow'
                    ? 'The workflow name as saved in its definition.'
                    : undefined
              }
            >
              {choices ? (
                <Select value={target} onValueChange={setTarget}>
                  <SelectTrigger id="autonomy-target">
                    <SelectValue
                      placeholder={
                        choices.length
                          ? `Choose ${kind === 'session' ? 'a session' : 'an automation'}`
                          : `No ${kind === 'session' ? 'sessions' : 'automations'} on this computer`
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {choices.map(item => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : kind === 'project' ? (
                local ? (
                  <FolderPicker
                    id="autonomy-target"
                    value={target || null}
                    chooseDirectory={window.nesvo.chooseDirectory}
                    onChange={folder => setTarget(folder ?? '')}
                  />
                ) : (
                  <PathInput
                    id="autonomy-target"
                    value={target}
                    placeholder="Absolute path on this computer"
                    onChange={event => setTarget(event.target.value)}
                  />
                )
              ) : (
                <Input
                  id="autonomy-target"
                  value={target}
                  onChange={event => setTarget(event.target.value)}
                />
              )}
            </Field>
          )}
          <Field
            id="autonomy-category"
            label="Decisions"
            hint={
              kind === 'computer'
                ? 'Choose one kind of decision for this computer.'
                : undefined
            }
          >
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="autonomy-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={every}>Every decision</SelectItem>
                {autonomyCategories
                  .filter(item => item.stage === 'connected')
                  .map(item => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
        </>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <DialogCancel />
        </DialogClose>
        <Button
          size="lg"
          disabled={!valid}
          onClick={() => {
            if (!scope.success) return;
            onSave({
              action: 'set-override',
              scope: scope.data,
              category: editing
                ? editing.category
                : category === every
                  ? null
                  : autonomyCategorySchema.parse(category),
              level,
            });
          }}
        >
          {editing ? 'Save' : 'Add override'}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
