import { useState } from 'react';
import {
  autonomyCategories,
  autonomyScopeLabels,
  computerAutonomyLevelDescriptions,
  computerAutonomyLevelLabels,
  computerAutonomyLevelSchema,
  type AutonomyCategory,
  type AutonomyOverride,
  type AutonomyScope,
  type ComputerAutonomyInput,
  type ComputerAutonomyLevel,
  type ComputerAutonomyResult,
} from '@nesvo/contracts';
import { Trash2 } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { IconButton } from '@/shared/ui/icon-button';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { AutonomyOverrideDialog } from './autonomy-override-dialog';
import type { AutonomyView } from './use-computer-autonomy';

type Target = { id: string; label: string };

type AutonomySettingsProps = {
  view: AutonomyView | null;
  computerName: string;
  sessions: Target[];
  automations: Target[];
  onExecute: (input: ComputerAutonomyInput) => Promise<ComputerAutonomyResult>;
  onHistory: () => void;
};

const levels = computerAutonomyLevelSchema.options;
const inherit = 'inherit';
const levelTone = (level: ComputerAutonomyLevel) =>
  level === 'full' ? 'warning' : level === 'auto' ? 'info' : 'neutral';

function scopeText(scope: AutonomyScope, sessions: Target[], jobs: Target[]) {
  if (scope.kind === 'computer') return autonomyScopeLabels.computer;
  const name =
    scope.kind === 'project'
      ? (scope.root.split(/[\\/]/).filter(Boolean).at(-1) ?? scope.root)
      : scope.kind === 'workflow'
        ? scope.name
        : scope.kind === 'automation'
          ? (jobs.find(job => job.id === scope.automationId)?.label ??
            'Removed automation')
          : (sessions.find(session => session.id === scope.sessionId)?.label ??
            'Removed session');
  return `${autonomyScopeLabels[scope.kind]} · ${name}`;
}

export function AutonomySettings({
  view,
  computerName,
  sessions,
  automations,
  onExecute,
  onHistory,
}: AutonomySettingsProps) {
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<ComputerAutonomyInput | null>(null);
  if (!view)
    return (
      <StatusMessage tone="info">
        Connect a computer that supports autonomy levels.
      </StatusMessage>
    );
  const { autonomy, live } = view;
  const run = async (input: ComputerAutonomyInput) => {
    setFailure('');
    setNotice('');
    setPending(true);
    try {
      const result = await onExecute(input);
      if (result.resolved != null)
        setNotice(
          result.resolved
            ? `${result.resolved} waiting ${result.resolved === 1 ? 'decision was' : 'decisions were'} resolved.`
            : 'Nothing was waiting for this level.',
        );
      if (result.sessions) {
        const changed = result.sessions.filter(item => item.mode).length;
        const kept = result.sessions.length - changed;
        setNotice(
          `${changed} ${changed === 1 ? 'session' : 'sessions'} switched${kept ? `, ${kept} left unchanged` : ''}.`,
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
  const computerOverride = (category: AutonomyCategory) =>
    autonomy.overrides.find(
      item => item.scope.kind === 'computer' && item.category === category,
    );
  const scoped = autonomy.overrides.filter(
    item => item.scope.kind !== 'computer' || !item.category,
  );
  const describeOverride = (item: AutonomyOverride) =>
    [
      item.category
        ? autonomyCategories.find(category => category.id === item.category)!
            .label
        : 'Every decision',
      ...(item.scope.kind === 'project' ? [item.scope.root] : []),
    ].join(' · ');
  return (
    <>
      {!live && (
        <StatusMessage tone="warning">
          {computerName} is offline. This is its last known level; connect to
          change it.
        </StatusMessage>
      )}
      {autonomy.notes.map(note => (
        <StatusMessage key={note.source} tone="warning">
          {note.message} ({note.source})
        </StatusMessage>
      ))}
      <SettingsSection
        title="Autonomy level"
        description={`How much Nesvo decides for you on ${computerName}. One choice covers every decision; overrides below narrow it.`}
        action={
          <Button variant="ghost" size="xs" onClick={onHistory}>
            History
          </Button>
        }
      >
        <SettingsRow title="Current level">
          <SegmentedControl
            label="Autonomy level"
            value={autonomy.level}
            disabled={!live || pending}
            options={levels.map(level => ({
              value: level,
              label: computerAutonomyLevelLabels[level],
            }))}
            onChange={level =>
              level !== autonomy.level &&
              request({ action: 'set-level', level })
            }
          />
        </SettingsRow>
        {levels.map(level => (
          <SettingsRow
            key={level}
            title={computerAutonomyLevelLabels[level]}
            description={computerAutonomyLevelDescriptions[level]}
          >
            {level === autonomy.level && (
              <Badge appearance="outline" tone={levelTone(level)}>
                Current
              </Badge>
            )}
          </SettingsRow>
        ))}
        <SettingsRow
          title="Decisions waiting now"
          description="Raising the level does not answer decisions that were already waiting. A gate that needs an answer only you can give stays open."
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={!live || pending || autonomy.level === 'ask'}
            onClick={() => void run({ action: 'resolve-waiting' })}
          >
            Resolve waiting items now
          </Button>
        </SettingsRow>
        <SettingsRow
          title="Existing sessions"
          description="New sessions start in the matching permission mode. Existing sessions keep their mode until you apply the level to them."
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={!live || pending || autonomy.level === 'ask'}
            onClick={() => void run({ action: 'apply-to-sessions' })}
          >
            Apply to existing sessions
          </Button>
        </SettingsRow>
        {(failure || notice) && (
          <div className="px-3 py-2">
            <StatusMessage tone={failure ? 'error' : 'success'}>
              {failure || notice}
            </StatusMessage>
          </div>
        )}
      </SettingsSection>
      <SettingsSection
        title="Overrides"
        description="The most specific override wins: session, then automation, workflow, project and this computer. An override can be more or less permissive than the level."
        action={
          <AutonomyOverrideDialog
            disabled={!live || pending}
            sessions={sessions}
            automations={automations}
            onSave={input => request(input)}
          />
        }
      >
        {scoped.length ? (
          scoped.map(item => (
            <SettingsRow
              key={item.id}
              title={scopeText(item.scope, sessions, automations)}
              description={describeOverride(item)}
            >
              <Badge appearance="outline" tone={levelTone(item.level)}>
                {computerAutonomyLevelLabels[item.level]}
              </Badge>
              <IconButton
                label="Remove override"
                disabled={!live || pending}
                onClick={() =>
                  void run({ action: 'remove-override', id: item.id })
                }
              >
                <Trash2 />
              </IconButton>
            </SettingsRow>
          ))
        ) : (
          <SettingsRow
            title="No overrides"
            description="Every project, workflow, automation and session follows the level of this computer."
          />
        )}
      </SettingsSection>
      <SettingsSection
        title="Decision categories"
        description="Each category follows the level unless you choose otherwise here."
      >
        {autonomyCategories.map(category => {
          const override = computerOverride(category.id);
          return (
            <SettingsRow
              key={category.id}
              title={category.label}
              description={
                category.connected
                  ? `${category.description} Automatic answer: ${category.answer}.`
                  : `${category.description} Not connected in this version: these still ask at every level.`
              }
            >
              <Select
                value={override?.level ?? inherit}
                disabled={!live || pending || !category.connected}
                onValueChange={value => {
                  if (value === inherit) {
                    if (override)
                      void run({ action: 'remove-override', id: override.id });
                    return;
                  }
                  request({
                    action: 'set-override',
                    scope: { kind: 'computer' },
                    category: category.id,
                    level: computerAutonomyLevelSchema.parse(value),
                  });
                }}
              >
                <SelectTrigger
                  aria-label={`Level for ${category.label}`}
                  className="w-36"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={inherit}>
                    {category.policy === 'hold'
                      ? 'Keeps holding'
                      : 'Follows level'}
                  </SelectItem>
                  {levels.map(level => (
                    <SelectItem key={level} value={level}>
                      {computerAutonomyLevelLabels[level]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingsRow>
          );
        })}
      </SettingsSection>
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={open => !open && setConfirm(null)}
        tone="default"
        title={`Turn on Full on ${computerName}?`}
        description="Nesvo will stop asking. Operations that can delete data or rewrite Git history run without approval, results and plans are accepted for you, and Full access counts as allowed. Every automatic decision stays in the Inbox history."
        confirmLabel="Turn on Full"
        onConfirm={async () => {
          if (confirm) await run(confirm);
          setConfirm(null);
        }}
      />
    </>
  );
}
