import { useState } from 'react';
import {
  autonomyCategories,
  autonomyScopeLabels,
  computerAutonomyLevelDescriptions,
  computerAutonomyLevelLabels,
  computerAutonomyLevelSchema,
  type AutonomyOverride,
  type AutonomyScope,
  type ComputerAutonomyInput,
  type ComputerAutonomyLevel,
  type ComputerAutonomyResult,
} from '@nesvo/contracts';
import { Ellipsis } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Disclosure } from '@/shared/ui/disclosure';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { IconButton } from '@/shared/ui/icon-button';
import { ListRow } from '@/shared/ui/list-row';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { Hint } from '@/shared/ui/tooltip';
import { AutonomyOverrideDialog } from './autonomy-override-dialog';
import type { AutonomyView } from './use-computer-autonomy';

type Target = { id: string; label: string };

export type AutonomySettingsProps = {
  view: AutonomyView | null;
  loading: boolean;
  local: boolean;
  computerName: string;
  sessions: Target[];
  automations: Target[];
  onExecute: (input: ComputerAutonomyInput) => Promise<ComputerAutonomyResult>;
  onHistory: () => void;
  chooseDirectory: () => Promise<string | null>;
  onboarding?: boolean;
};

const levels = computerAutonomyLevelSchema.options;
const connectedCategories = autonomyCategories.filter(
  category => category.stage === 'connected',
);
const levelTone = (level: ComputerAutonomyLevel) =>
  level === 'full' ? 'warning' : 'neutral';
const lastSegment = (path: string) =>
  path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;

function scopeName(scope: AutonomyScope, sessions: Target[], jobs: Target[]) {
  if (scope.kind === 'computer') return '';
  if (scope.kind === 'project') return lastSegment(scope.root);
  if (scope.kind === 'workflow') return scope.name;
  if (scope.kind === 'automation')
    return (
      jobs.find(job => job.id === scope.automationId)?.label ??
      'Removed automation'
    );
  return (
    sessions.find(session => session.id === scope.sessionId)?.label ??
    'Removed session'
  );
}

export function AutonomySettings({
  view,
  loading,
  local,
  computerName,
  sessions,
  automations,
  onExecute,
  onHistory,
  chooseDirectory,
  onboarding = false,
}: AutonomySettingsProps) {
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<ComputerAutonomyInput | null>(null);
  const [dialog, setDialog] = useState<
    { editing: AutonomyOverride | null } | undefined
  >();
  if (!view)
    return (
      <StatusMessage tone={loading ? 'loading' : 'info'}>
        {loading
          ? 'Loading the autonomy level…'
          : 'Connect a computer that supports autonomy levels.'}
      </StatusMessage>
    );
  const { autonomy, live } = view;
  const locked = !live || pending;
  const run = async (input: ComputerAutonomyInput) => {
    setFailure('');
    setNotice('');
    setPending(true);
    try {
      const result = await onExecute(input);
      if (result.resolved != null)
        setNotice(
          result.resolved
            ? `Resolved ${result.resolved} waiting ${result.resolved === 1 ? 'decision' : 'decisions'}.`
            : 'Nothing was waiting for this level.',
        );
      if (result.sessions) {
        const changed = result.sessions.filter(item => item.mode).length;
        const kept = result.sessions.length - changed;
        setNotice(
          `Switched ${changed} ${changed === 1 ? 'session' : 'sessions'}${kept ? `; ${kept} kept their mode` : ''}.`,
        );
      }
    } catch (error) {
      setFailure(
        error instanceof Error
          ? error.message
          : 'The autonomy level could not be saved.',
      );
    } finally {
      setPending(false);
    }
  };
  const request = (input: ComputerAutonomyInput) => {
    if (
      (input.action === 'set-level' || input.action === 'set-override') &&
      input.level === 'full'
    )
      setConfirm(input);
    else void run(input);
  };
  const categoryLabel = (item: AutonomyOverride) =>
    item.category
      ? autonomyCategories.find(category => category.id === item.category)!
          .label
      : 'Every decision';
  return (
    <>
      {!live && (
        <StatusMessage tone="warning">
          {computerName} is offline. This is its last known level.
        </StatusMessage>
      )}
      {autonomy.notes.map(note => (
        <Hint key={note.source} label={note.source}>
          <StatusMessage tone="warning">
            An autonomy entry in {lastSegment(note.source)} was ignored. Only
            the machine-local profile layer can set the level.
          </StatusMessage>
        </Hint>
      ))}
      <SettingsSection
        title="Autonomy level"
        description={
          onboarding
            ? `Applies to ${computerName}.`
            : `How much Nesvo decides for you on ${computerName}.`
        }
        action={
          !onboarding && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton label="More autonomy actions" size={24}>
                  <Ellipsis />
                </IconButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  disabled={locked || autonomy.level === 'ask'}
                  onSelect={() => void run({ action: 'resolve-waiting' })}
                >
                  Resolve waiting items now
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={locked || autonomy.level === 'ask'}
                  onSelect={() => void run({ action: 'apply-to-sessions' })}
                >
                  Apply to existing sessions
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onHistory}>
                  Open automatic history
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      >
        <SettingsRow
          title={computerAutonomyLevelLabels[autonomy.level]}
          description={computerAutonomyLevelDescriptions[autonomy.level]}
        >
          <SegmentedControl
            label="Autonomy level"
            value={autonomy.level}
            disabled={locked}
            options={levels.map(level => ({
              value: level,
              label: computerAutonomyLevelLabels[level],
              tooltip: computerAutonomyLevelDescriptions[level],
            }))}
            onChange={level =>
              level !== autonomy.level &&
              request({ action: 'set-level', level })
            }
          />
        </SettingsRow>
        {(failure || notice) && (
          <div className="px-3 py-2">
            <StatusMessage tone={failure ? 'error' : 'success'}>
              {failure || notice}
            </StatusMessage>
          </div>
        )}
      </SettingsSection>
      {!onboarding && (
        <>
          <Disclosure
            title="Overrides"
            meta={autonomy.overrides.length || undefined}
            contentClassName="space-y-1"
          >
            {autonomy.overrides.length ? (
              autonomy.overrides.map(item => {
                const name = scopeName(item.scope, sessions, automations);
                return (
                  <ListRow
                    key={item.id}
                    className="font-normal"
                    actionsPlacement="visible"
                    title={
                      <Hint
                        label={
                          item.scope.kind === 'project' ? item.scope.root : ''
                        }
                      >
                        <span>
                          {autonomyScopeLabels[item.scope.kind]}
                          {name ? ` · ${name}` : ''}
                          <span className="text-muted-foreground">
                            {' · '}
                            {categoryLabel(item)}
                          </span>
                        </span>
                      </Hint>
                    }
                    trailing={
                      <Badge appearance="outline" tone={levelTone(item.level)}>
                        {computerAutonomyLevelLabels[item.level]}
                      </Badge>
                    }
                    actions={
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton
                            label="Override actions"
                            size={24}
                            disabled={locked}
                          >
                            <Ellipsis />
                          </IconButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onSelect={() => setDialog({ editing: item })}
                          >
                            Change level
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() =>
                              void run({
                                action: 'remove-override',
                                id: item.id,
                              })
                            }
                          >
                            Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    }
                  />
                );
              })
            ) : (
              <p className="px-2">
                Everything follows the level of this computer.
              </p>
            )}
            <div className="px-2 pt-1">
              <Button
                variant="secondary"
                size="xs"
                disabled={locked}
                onClick={() => setDialog({ editing: null })}
              >
                Add override
              </Button>
            </div>
          </Disclosure>
          <Disclosure title="What each level answers">
            {connectedCategories.map(category => (
              <ListRow
                key={category.id}
                className="font-normal"
                title={
                  <Hint label={category.description}>
                    <span>{category.label}</span>
                  </Hint>
                }
                trailing={
                  category.policy === 'hold'
                    ? 'Holds unless overridden'
                    : category.from === 'full'
                      ? `${category.answer} · Full only`
                      : category.answer
                }
              />
            ))}
            <p className="px-2 pt-1">
              Human workflow gates are owner decisions. Session questions and
              items posted from outside also wait.
            </p>
            <p className="px-2">
              At Auto, Claude Code decides risky calls in its own Auto mode.
              Nesvo holds a destructive call only when the provider asks about
              it.
            </p>
          </Disclosure>
        </>
      )}
      <AutonomyOverrideDialog
        open={!!dialog}
        editing={dialog?.editing ?? null}
        local={local}
        sessions={sessions}
        automations={automations}
        chooseDirectory={chooseDirectory}
        onOpenChange={open => !open && setDialog(undefined)}
        onSave={input => {
          setDialog(undefined);
          request(input);
        }}
      />
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={open => !open && setConfirm(null)}
        tone="default"
        title={`Turn on Full on ${computerName}?`}
        description="Nesvo stops asking, including for calls that can delete data or rewrite Git history. Every automatic decision stays in the Inbox history."
        confirmLabel="Turn on Full"
        onConfirm={async () => {
          if (confirm) await run(confirm);
          setConfirm(null);
        }}
      />
    </>
  );
}
