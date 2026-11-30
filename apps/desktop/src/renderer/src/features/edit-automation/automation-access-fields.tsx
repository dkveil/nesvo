import {
  scheduledJobPermissionLabels,
  scheduledJobPermissionNames,
  shellDenyWarning,
  type ScheduledJobConcurrency,
  type ScheduledJobPermissionName,
  type ScheduledJobWorkspace,
  type SessionMode,
} from '@nesvo/contracts';
import {
  ModeIcon,
  modeDescription,
  modeLabel,
  type Provider,
} from '@/entities/session';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { Field } from '@/shared/ui/field';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { AutomationRulesField } from './automation-rules-field';
import { errorMessages } from './field-messages';
import type { AutomationEditorState } from './use-automation-editor';

type SectionProps = { editor: AutomationEditorState };

export const FULL_ACCESS_SETTING =
  'Settings › Permissions › Allow Full access mode';

const automationModeDescription = (provider: Provider, mode: SessionMode) =>
  mode === 'accept-edits'
    ? 'Edits files without asking. Shell commands run when a rule below allows them.'
    : mode === 'auto'
      ? 'Claude Code’s own review approves routine actions. Pushes and calls it escalates need a rule below.'
      : mode === 'supervised'
        ? 'Edits files in the workspace. Commands that ask for approval run when a rule below allows them.'
        : mode === 'full-access'
          ? 'Runs commands and edits with your account’s access to files and the network, without asking. Rules are not needed.'
          : modeDescription(provider, mode);

const workspaceOptions: Record<
  ScheduledJobWorkspace,
  { label: string; hint: string }
> = {
  worktree: {
    label: 'Managed worktree',
    hint: 'Nesvo creates a worktree from the checked-out commit and keeps it for review.',
  },
  repository: {
    label: 'Repository folder',
    hint: 'Runs in the folder itself, on whatever branch is checked out there.',
  },
  'self-managed': {
    label: 'Worktree the task creates',
    hint: 'Starts in the folder. Add a rule such as git worktree * so the task can create its own. Nesvo does not manage or remove it.',
  },
};

const permissionHints: Record<ScheduledJobPermissionName, string> = {
  pushBranches: 'A push that matches a rule runs without asking.',
  forcePush: 'Force pushes too.',
  publishExternally: 'Publish approved comments or reviews.',
  pushDefaultBranch: 'Pushes to the default branch too.',
  anyGitCommand:
    'Any Git command includes aliases, plumbing commands and config changes, which can run other programs.',
};

const pushLabels: Record<ScheduledJobPermissionName, string> = {
  pushBranches: 'Branches',
  forcePush: 'Force',
  publishExternally: 'Publication',
  pushDefaultBranch: 'Default',
  anyGitCommand: 'Any Git',
};

const concurrencyLabels: Record<ScheduledJobConcurrency, string> = {
  skip: 'Skip the run and tell me',
  queue: 'Wait for the previous run',
};

export function AutomationModeField({ editor }: SectionProps) {
  const { values, pending, change, mode, modes, fullAccess, openPermissions } =
    editor;
  if (values.reviewMode || values.browser) return null;
  const modeRefusals =
    editor.providerStates[values.provider].status?.modeRefusals;
  const offered = [
    ...new Set([
      mode,
      ...modes,
      ...(Object.keys(modeRefusals ?? {}) as SessionMode[]),
    ]),
  ];
  const fullAccessOff = fullAccess === 'off' && modes.includes('full-access');
  return (
    <Field
      id="automation-mode"
      label={values.workflow ? 'Author permission mode' : 'Permission mode'}
      tip={automationModeDescription(values.provider, mode)}
      hint={
        fullAccessOff && (
          <span className="block" data-full-access="off">
            Full access is off on this computer. Turn on {FULL_ACCESS_SETTING}.{' '}
            {openPermissions && (
              <Button
                type="button"
                size="inline"
                variant="link"
                onClick={openPermissions}
              >
                Open Permissions
              </Button>
            )}
          </span>
        )
      }
    >
      <Select
        value={mode}
        disabled={pending || values.redCi}
        onValueChange={next => change({ mode: next as SessionMode })}
      >
        <SelectTrigger
          id="automation-mode"
          size="md"
          className="w-full"
          data-field="mode"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" side="bottom" align="start">
          {offered.map(candidate => (
            <SelectItem
              key={candidate}
              value={candidate}
              disabled={
                !modes.includes(candidate) ||
                (candidate === 'full-access' && fullAccess !== 'on')
              }
            >
              <span className="flex items-center gap-2">
                <ModeIcon mode={candidate} aria-hidden="true" />
                {modeRefusals?.[candidate] ??
                  modeLabel(values.provider, candidate)}
                {candidate === 'full-access' && (
                  <Badge size="sm" tone="warning">
                    {fullAccess === 'on' ? 'No prompts' : 'Off'}
                  </Badge>
                )}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function AutomationWorkspaceField({ editor }: SectionProps) {
  const { values, pending, change, mode } = editor;
  if (mode === 'read-only' || values.reviewMode || values.redCi) return null;
  return (
    <Field
      id="automation-workspace"
      label="Workspace"
      tip={workspaceOptions[values.workspace].hint}
    >
      <Select
        value={values.workspace}
        disabled={pending}
        onValueChange={workspace =>
          change({ workspace: workspace as ScheduledJobWorkspace })
        }
      >
        <SelectTrigger id="automation-workspace" size="md" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" side="bottom" align="start">
          {Object.entries(workspaceOptions).map(([value, option]) => (
            <SelectItem key={value} value={value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function AutomationRuleFields({ editor }: SectionProps) {
  const { values, pending, change, mode, visible } = editor;
  if (mode === 'read-only' || mode === 'full-access' || values.reviewMode)
    return null;
  const selected = scheduledJobPermissionNames.filter(
    name => values.permissions[name],
  );
  const ruleCount = values.rules.length;
  const rulesError = visible('rules');
  const denyWarning = shellDenyWarning(values.rules, values.permissions);
  return (
    <Disclosure
      title="Rules and Git"
      meta={
        rulesError
          ? 'Review rules'
          : [
              `${ruleCount} ${ruleCount === 1 ? 'rule' : 'rules'}`,
              selected.map(name => pushLabels[name]).join(', '),
            ]
              .filter(Boolean)
              .join(' · ')
      }
      defaultOpen={ruleCount === 0}
      contentClassName="space-y-2 pl-2"
    >
      <AutomationRulesField
        hostId={values.hostId}
        rules={values.rules}
        disabled={pending}
        validate={editor.supportsAuthority}
        messages={[
          ...errorMessages(rulesError),
          ...(denyWarning
            ? [{ severity: 'warning' as const, message: denyWarning }]
            : []),
        ]}
        onChange={rules => change({ rules })}
      />
      <Field
        id="automation-pushes"
        label="Git without asking"
        as="span"
        hint={
          selected.length
            ? selected.map(name => permissionHints[name]).join(' ')
            : 'Every push and every unusual Git command waits in the Inbox.'
        }
      >
        <SegmentedControl
          mode="multiple"
          label="Git without asking"
          size="md"
          fullWidth
          disabled={pending}
          value={selected}
          onChange={next => {
            const widerPush =
              next.includes('forcePush') || next.includes('pushDefaultBranch');
            const branches =
              next.includes('pushBranches') ||
              (!selected.includes('pushBranches') && widerPush);
            change({
              permissions: {
                pushBranches: branches,
                forcePush: branches && next.includes('forcePush'),
                pushDefaultBranch:
                  branches && next.includes('pushDefaultBranch'),
                anyGitCommand: next.includes('anyGitCommand'),
                ...(next.includes('publishExternally')
                  ? { publishExternally: true }
                  : {}),
              },
            });
          }}
          options={scheduledJobPermissionNames.map(name => ({
            value: name,
            label: pushLabels[name],
            ariaLabel: scheduledJobPermissionLabels[name],
          }))}
        />
      </Field>
    </Disclosure>
  );
}

export function AutomationConcurrencyField({ editor }: SectionProps) {
  const { values, pending, change } = editor;
  if (values.reviewMode) return null;
  return (
    <Field
      id="automation-concurrency"
      label="If the previous run is still working"
    >
      <Select
        value={values.concurrency}
        disabled={pending}
        onValueChange={concurrency =>
          change({ concurrency: concurrency as ScheduledJobConcurrency })
        }
      >
        <SelectTrigger id="automation-concurrency" size="md" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" side="bottom" align="start">
          {Object.entries(concurrencyLabels).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
