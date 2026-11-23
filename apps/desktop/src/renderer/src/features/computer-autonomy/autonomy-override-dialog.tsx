import { useState } from 'react';
import {
  autonomyCategories,
  autonomyCategorySchema,
  autonomyScopeLabels,
  autonomyScopeSchema,
  computerAutonomyLevelLabels,
  computerAutonomyLevelSchema,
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
  DialogTrigger,
} from '@/shared/ui/dialog';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

type Target = { id: string; label: string };
type ScopeKind = Exclude<AutonomyScope['kind'], 'computer'>;

type AutonomyOverrideDialogProps = {
  disabled: boolean;
  sessions: Target[];
  automations: Target[];
  onSave: (input: ComputerAutonomyInput) => void;
};

const kinds: ScopeKind[] = ['project', 'workflow', 'automation', 'session'];
const every = 'every';

export function AutonomyOverrideDialog({
  disabled,
  sessions,
  automations,
  onSave,
}: AutonomyOverrideDialogProps) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ScopeKind>('project');
  const [target, setTarget] = useState('');
  const [category, setCategory] = useState(every);
  const [level, setLevel] = useState<ComputerAutonomyLevel>('ask');
  const choices =
    kind === 'session' ? sessions : kind === 'automation' ? automations : null;
  const scope = autonomyScopeSchema.safeParse(
    kind === 'project'
      ? { kind, root: target.trim() }
      : kind === 'workflow'
        ? { kind, name: target.trim() }
        : kind === 'automation'
          ? { kind, automationId: target }
          : { kind, sessionId: target },
  );
  return (
    <Dialog
      open={open}
      onOpenChange={value => {
        setOpen(value);
        if (!value) setTarget('');
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" size="xs" disabled={disabled}>
          Add override
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add autonomy override</DialogTitle>
          <DialogDescription>
            Choose where the level differs from this computer and for which
            decisions.
          </DialogDescription>
        </DialogHeader>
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
        </div>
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
          ) : (
            <Input
              id="autonomy-target"
              value={target}
              onChange={event => setTarget(event.target.value)}
            />
          )}
        </Field>
        <Field id="autonomy-category" label="Decisions">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="autonomy-category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={every}>Every decision</SelectItem>
              {autonomyCategories.map(item => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <DialogFooter>
          <DialogClose asChild>
            <DialogCancel />
          </DialogClose>
          <Button
            size="lg"
            disabled={!scope.success}
            onClick={() => {
              if (!scope.success) return;
              onSave({
                action: 'set-override',
                scope: scope.data,
                category:
                  category === every
                    ? null
                    : autonomyCategorySchema.parse(category),
                level,
              });
              setOpen(false);
              setTarget('');
            }}
          >
            Add override
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
