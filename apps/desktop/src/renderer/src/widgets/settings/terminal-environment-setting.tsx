import { useEffect, useId, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  environmentRemovalPatternSchema,
  environmentShellSchema,
  environmentToolNameSchema,
  environmentVariableNameSchema,
  type Computer,
  type ConfigurationVersion,
  type ShellOrigin,
  type TerminalEnvironmentDiagnostics,
  type TerminalEnvironmentSetting as Setting,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { IconButton } from '@/shared/ui/icon-button';
import { Input } from '@/shared/ui/input';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { List, ListItem } from '@/shared/ui/list';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { SettingsRow } from '@/shared/ui/settings-section';
import { StatusMessage } from '@/shared/ui/status-message';
import { SelectField } from '@/shared/ui/select-field';
import { Switch } from '@/shared/ui/switch';
import { Text } from '@/shared/ui/text';
import { Textarea } from '@/shared/ui/textarea';

type Current = { setting: Setting; version: ConfigurationVersion };

const originLabels: Record<ShellOrigin, string> = {
  setting: 'Nesvo setting',
  profile: 'setup profile',
  'shell-variable': 'SHELL',
  account: 'your account',
  'system-default': 'system default',
  'windows-terminal': 'Windows Terminal',
  vscode: 'VS Code',
  registry: 'registry',
};

const sourceLabels: Record<TerminalEnvironmentDiagnostics['source'], string> = {
  'login-shell': 'Shell',
  launchd: 'launchd PATH and known folders',
  fallback: 'Known folders',
  terminal: 'App launch',
  registry: 'Registry',
  'powershell-profile': 'PowerShell profile',
};

const audienceLabels: Record<
  TerminalEnvironmentDiagnostics['sources'][number]['source'],
  string
> = {
  sessions: 'Sessions',
  'global-workflows': 'Your workflows',
  'trusted-repository-workflows': 'Workflows from trusted repositories',
  'untrusted-workflows': 'Workflows from untrusted sources',
  automations: 'Automations',
  watchers: 'Watchers',
  'worktree-providers': 'Worktree providers',
  recipes: 'Recipes',
};

const linesOf = (text: string) =>
  text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

const shellSummary = (diagnostics: TerminalEnvironmentDiagnostics) =>
  diagnostics.source === 'login-shell'
    ? [
        diagnostics.shell,
        `from ${originLabels[diagnostics.shellOrigin]}`,
        diagnostics.durationMs === null
          ? null
          : `read in ${diagnostics.durationMs} ms`,
      ]
        .filter(Boolean)
        .join(' · ')
    : sourceLabels[diagnostics.source];

function EnvironmentNotices({
  diagnostics,
}: {
  diagnostics: TerminalEnvironmentDiagnostics;
}) {
  const failed = diagnostics.attempts.find(
    attempt => attempt.state !== 'resolved',
  );
  return (
    <>
      {diagnostics.launch.state === 'disk-image' && (
        <StatusMessage
          variant="notice"
          tone="warning"
          title="Nesvo runs from a disk image"
        >
          Move Nesvo to the Applications folder and open it from there, so
          updates and your terminal environment work reliably.
        </StatusMessage>
      )}
      {diagnostics.launch.state === 'read-only' && (
        <StatusMessage
          variant="notice"
          tone="warning"
          title="Nesvo runs from a read-only folder"
        >
          Move Nesvo to the Applications folder and open it from there.
        </StatusMessage>
      )}
      {(diagnostics.source === 'fallback' ||
        diagnostics.source === 'launchd') && (
        <StatusMessage
          variant="notice"
          tone="warning"
          title="Using known folders"
        >
          {`${failed?.detail ?? 'The shell did not report its environment.'} Sessions get ${sourceLabels[diagnostics.source].toLowerCase()} until the shell answers.`}
        </StatusMessage>
      )}
      {diagnostics.source === 'registry' && failed?.step === 'login-shell' && (
        <StatusMessage
          variant="notice"
          tone="warning"
          title="Using the registry environment"
        >
          {`${failed.program ?? 'The shell'}: ${failed.detail ?? 'no answer.'} Sessions get the Windows registry environment without your shell profile.`}
        </StatusMessage>
      )}
      {diagnostics.refresh.state === 'failed' && (
        <StatusMessage
          variant="notice"
          tone="warning"
          title="The last refresh failed"
        >
          {`${diagnostics.refresh.failure ?? 'The shell did not answer.'} New sessions keep the previous environment.`}
        </StatusMessage>
      )}
      {diagnostics.platform === 'win32' &&
        diagnostics.gitBash.state === 'missing' && (
          <StatusMessage
            variant="notice"
            tone="error"
            title="Git Bash was not found"
          >
            Claude Code on Windows needs Git Bash. Install Git for Windows, or
            add CLAUDE_CODE_GIT_BASH_PATH below, then refresh the environment.
          </StatusMessage>
        )}
      {(diagnostics.credentials.gh === 'waiting' ||
        diagnostics.credentials.git === 'waiting') && (
        <StatusMessage
          variant="notice"
          tone="warning"
          title="The system is asking for permission"
        >
          A keychain or sign-in dialog may be waiting for you. Answer it so
          sessions that use gh or Git do not wait.
        </StatusMessage>
      )}
      {diagnostics.slow && (
        <StatusMessage
          variant="notice"
          tone="warning"
          title="Your shell starts slowly"
        >
          {`Reading it took ${diagnostics.durationMs} ms. New sessions wait for it after your shell files change.`}
        </StatusMessage>
      )}
    </>
  );
}

function EnvironmentDetails({
  diagnostics,
}: {
  diagnostics: TerminalEnvironmentDiagnostics;
}) {
  return (
    <div className="space-y-3 px-3 pb-3">
      <KeyValueList
        entries={[
          {
            key: 'source',
            label: 'Source',
            value: sourceLabels[diagnostics.source],
          },
          {
            key: 'shell',
            label: 'Shell',
            value: diagnostics.shell
              ? `${diagnostics.shell} (from ${originLabels[diagnostics.shellOrigin]})`
              : 'None',
          },
          {
            key: 'profile',
            label: 'Shell profile',
            value: diagnostics.loadShellProfile ? 'Loaded' : 'Not loaded',
          },
          {
            key: 'refreshed',
            label: 'Read at',
            value: new Date(diagnostics.capturedAt).toLocaleString(),
          },
          ...(diagnostics.platform === 'win32'
            ? [
                {
                  key: 'git-bash',
                  label: 'Git Bash',
                  value:
                    diagnostics.gitBash.state === 'missing'
                      ? 'Not found. Claude Code on Windows needs Git Bash.'
                      : `${diagnostics.gitBash.path} (${diagnostics.gitBash.state === 'configured' ? 'set by you' : 'found'})`,
                },
              ]
            : []),
          {
            key: 'limits',
            label: 'Open files and umask',
            value:
              diagnostics.limits.openFiles === null &&
              diagnostics.limits.umask === null
                ? 'As inherited'
                : [
                    diagnostics.limits.openFiles === null
                      ? null
                      : `${diagnostics.limits.openFiles} open files`,
                    diagnostics.limits.umask === null
                      ? null
                      : `umask ${diagnostics.limits.umask}`,
                  ]
                    .filter(Boolean)
                    .join(' · '),
          },
          {
            key: 'directories',
            label: 'Project environments',
            value:
              diagnostics.directoryEnvironments === 0
                ? 'None read yet'
                : `${diagnostics.directoryEnvironments} folders with .envrc, .tool-versions, .nvmrc or mise.toml`,
          },
          {
            key: 'gh',
            label: 'GitHub CLI sign-in',
            value: {
              'signed-in': 'Signed in',
              'signed-out': 'Not signed in. Run gh auth login in a terminal.',
              waiting:
                'Waiting for the system. Allow access in the keychain or sign-in dialog.',
              missing: 'gh not found',
              unknown: 'Not checked yet',
            }[diagnostics.credentials.gh],
          },
          {
            key: 'git-credentials',
            label: 'Git credentials',
            value: {
              available: 'A credential helper answers',
              none: 'No stored credential for github.com',
              waiting:
                'Waiting for the system. Allow access in the keychain dialog.',
              unknown: 'Not checked yet',
            }[diagnostics.credentials.git],
          },
          {
            key: 'ssh',
            label: 'SSH agent',
            value:
              diagnostics.sshAgent.state === 'missing'
                ? (diagnostics.sshAgent.detail ?? 'Not found')
                : diagnostics.sshAgent.state === 'pipe'
                  ? 'Named pipe agent'
                  : 'Socket found',
          },
        ]}
      />
      {diagnostics.folders.some(folder => folder.state === 'denied') && (
        <StatusMessage
          variant="notice"
          tone="warning"
          title="macOS blocks some folders"
        >
          {`Nesvo cannot read ${diagnostics.folders
            .filter(folder => folder.state === 'denied')
            .map(folder => folder.path)
            .join(
              ', ',
            )}. Sessions run with Nesvo's permissions, not your terminal's. Allow Nesvo in System Settings › Privacy & Security › Files and Folders, or Full Disk Access.`}
        </StatusMessage>
      )}
      <KeyValueList
        aria-label="Tool visibility"
        entries={diagnostics.tools.map(tool => ({
          key: tool.name,
          label: <Text mono>{tool.name}</Text>,
          value: tool.path ? (
            <MiddleTruncatedText path value={tool.path} />
          ) : (
            <Badge size="xs" tone="warning">
              Not found
            </Badge>
          ),
        }))}
      />
      <KeyValueList
        aria-label="Environment by source"
        entries={diagnostics.sources.map(entry => ({
          key: entry.source,
          label: audienceLabels[entry.source],
          value:
            entry.environment === 'full'
              ? 'Full environment'
              : 'Restricted: secret-named variables are removed and named in the result',
        }))}
      />
      <CodeBlock
        variant="flat"
        label={`${diagnostics.variableNames.length} variable names (values are never shown)`}
        code={diagnostics.variableNames.join('\n')}
        maxHeightClassName="max-h-40"
      />
      {diagnostics.removedNames.length > 0 && (
        <CodeBlock
          variant="flat"
          label="Removed from sessions"
          code={diagnostics.removedNames.join('\n')}
          maxHeightClassName="max-h-24"
        />
      )}
    </div>
  );
}

export function TerminalEnvironmentSetting({
  computer,
  showComputer,
}: {
  computer: Computer;
  showComputer: boolean;
}) {
  const { id, name, status } = computer;
  const connected = status === 'connected';
  const supported = computer.capabilities.includes('terminal-environment');
  const [current, setCurrent] = useState<Current>();
  const [diagnostics, setDiagnostics] =
    useState<TerminalEnvironmentDiagnostics | null>(null);
  const [shell, setShell] = useState('');
  const [removals, setRemovals] = useState('');
  const [tools, setTools] = useState('');
  const [variableName, setVariableName] = useState('');
  const [variableValue, setVariableValue] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showing, setShowing] = useState(false);
  const [reload, setReload] = useState(0);
  const shellId = useId();
  const profileId = useId();
  const active = useRef(true);
  const decided = useRef('');
  const saved = useRef({ shell: '', removals: '', tools: '' });
  const diagnosticsRequest = useRef(0);
  const [confirm, setConfirm] = useState<{
    id: string;
    revision: number;
  } | null>(null);

  useEffect(() => {
    active.current = true;
    if (!connected || !supported) return;
    void window.nesvo.configuration
      .terminalEnvironment({ action: 'read' }, id)
      .then(result => {
        if (!active.current) return;
        if (!result.ok) return setError(result.message);
        if (
          result.kind !== 'read' ||
          result.target.value?.kind !== 'terminal-environment'
        )
          return;
        const setting = result.target.value.value;
        const previous = saved.current;
        const next = {
          shell: setting.shell,
          removals: setting.removeVariables.join('\n'),
          tools: setting.tools.join('\n'),
        };
        saved.current = next;
        setCurrent({ setting, version: result.target.version });
        setShell(draft => (draft === previous.shell ? next.shell : draft));
        setRemovals(draft =>
          draft === previous.removals ? next.removals : draft,
        );
        setTools(draft => (draft === previous.tools ? next.tools : draft));
      })
      .catch(reason => active.current && setError(errorDetail(reason)));
    const request = ++diagnosticsRequest.current;
    void window.nesvo.configuration
      .terminalEnvironmentDiagnostics({ refresh: false }, id)
      .then(
        value =>
          active.current &&
          request === diagnosticsRequest.current &&
          setDiagnostics(value),
      )
      .catch(reason => active.current && setError(errorDetail(reason)));
    return () => {
      active.current = false;
    };
  }, [id, connected, supported, reload]);

  const decide = async (
    proposal: { id: string; revision: number },
    decision: 'accept' | 'dismiss',
    confirmAuthority = false,
  ) => {
    decided.current = proposal.id;
    try {
      const result = await window.nesvo.configuration.decide(
        {
          ...proposal,
          actionId: crypto.randomUUID(),
          decision,
          confirmAuthority,
        },
        id,
      );
      if (!result.ok) setError(result.message);
      return result.ok;
    } catch (reason) {
      setError(errorDetail(reason));
      return false;
    } finally {
      setConfirm(null);
      setReload(value => value + 1);
    }
  };

  const apply = async (next: Setting) => {
    if (!current) return false;
    setSaving(true);
    setError('');
    try {
      const proposal = await window.nesvo.configuration.terminalEnvironment(
        {
          action: 'propose',
          setting: next,
          baseVersion:
            current.version.type === 'revision'
              ? current.version
              : { type: 'revision', revision: 0 },
          actionId: crypto.randomUUID(),
        },
        id,
      );
      if (!proposal.ok) {
        setError(proposal.message);
        setReload(value => value + 1);
        return false;
      }
      if (proposal.kind !== 'submission') return false;
      const pending = {
        id: proposal.receipt.id,
        revision: proposal.receipt.revision,
      };
      if (proposal.change?.classification !== 'authority')
        return await decide(pending, 'accept');
      setConfirm(pending);
      return true;
    } catch (reason) {
      setError(errorDetail(reason));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    setError('');
    const request = ++diagnosticsRequest.current;
    try {
      const value =
        await window.nesvo.configuration.terminalEnvironmentDiagnostics(
          { refresh: true },
          id,
        );
      if (request === diagnosticsRequest.current) setDiagnostics(value);
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setRefreshing(false);
      if (!current) setReload(value => value + 1);
    }
  };

  const disabled = !connected || !supported || !current || saving || !!confirm;
  const setting = current?.setting;
  const shellValid = environmentShellSchema.safeParse(shell.trim()).success;
  const removalLines = linesOf(removals);
  const toolLines = linesOf(tools);
  const removalsValid = removalLines.every(
    line => environmentRemovalPatternSchema.safeParse(line).success,
  );
  const toolsValid = toolLines.every(
    line => environmentToolNameSchema.safeParse(line).success,
  );
  const nameValid =
    environmentVariableNameSchema.safeParse(variableName).success &&
    !setting?.variables.some(
      variable => variable.name.toUpperCase() === variableName.toUpperCase(),
    );
  const suffix = showComputer ? ` · ${name}` : '';

  const unavailable = !connected
    ? 'Connect to this computer to change its terminal environment.'
    : !supported
      ? 'Update the Nesvo host on this computer to manage its terminal environment.'
      : null;

  return (
    <div>
      {diagnostics && (
        <div className="space-y-2 px-3 pt-2">
          <EnvironmentNotices diagnostics={diagnostics} />
        </div>
      )}
      <SettingsRow
        title={`Source shell${suffix}`}
        htmlFor={shellId}
        description={
          error ? (
            <StatusMessage tone="error">{error}</StatusMessage>
          ) : (
            (unavailable ??
            (diagnostics
              ? `Sessions get the environment of a new tab in this shell. Now: ${shellSummary(diagnostics)}.`
              : 'Reading the environment…'))
          )
        }
      >
        <Input
          id={shellId}
          size="sm"
          mono
          className="w-56"
          placeholder="Automatic"
          spellCheck={false}
          disabled={disabled}
          aria-invalid={!shellValid || undefined}
          value={shell}
          onChange={event => setShell(event.target.value)}
        />
        <Button
          variant="outline"
          disabled={
            disabled ||
            !setting ||
            !shellValid ||
            shell.trim() === setting.shell
          }
          onClick={() =>
            setting && void apply({ ...setting, shell: shell.trim() })
          }
        >
          Save
        </Button>
      </SettingsRow>
      <SettingsRow
        title="Load shell profile"
        htmlFor={profileId}
        description="Read the same startup files as a new terminal tab, such as .zshrc, .bashrc or your PowerShell profile. When off, macOS and Linux shells still read their login files, such as .zprofile or .bash_profile."
      >
        <Switch
          id={profileId}
          disabled={disabled}
          checked={setting?.loadShellProfile ?? true}
          onCheckedChange={checked =>
            setting && void apply({ ...setting, loadShellProfile: checked })
          }
        />
      </SettingsRow>
      {diagnostics?.platform === 'win32' && (
        <SettingsRow
          title="Step shell"
          description="Runs command and action steps of workflows. Approved step definitions keep their text, so a step written for one shell may behave differently in another."
        >
          <SelectField
            aria-label={`Step shell on ${name}`}
            size="sm"
            fullWidth={false}
            disabled={disabled}
            value={setting?.stepShell ?? 'cmd'}
            onValueChange={value =>
              setting &&
              void apply({
                ...setting,
                stepShell: value as Setting['stepShell'],
              })
            }
            options={[
              { value: 'cmd', label: 'Command Prompt' },
              { value: 'powershell', label: 'PowerShell' },
              {
                value: 'git-bash',
                label: 'Git Bash',
                disabled: diagnostics.gitBash.state === 'missing',
              },
            ]}
          />
        </SettingsRow>
      )}
      <SettingsRow
        title="Additional variables"
        description="Added to every session, step and automation on this computer. Workflow steps from a repository you have not trusted get secret-named variables only when the step lists them in needs. Values are stored only here and are never shown again."
      />
      <List aria-label="Additional variables" className="px-3">
        {setting?.variables.map(variable => (
          <ListItem
            key={variable.name}
            className="flex min-h-7 items-center gap-3"
          >
            <Text mono size="xs" className="min-w-0 flex-1 truncate">
              {variable.name}
            </Text>
            <Text mono size="xs" tone="muted">
              ••••••
            </Text>
            <IconButton
              label={`Remove ${variable.name}`}
              size={24}
              disabled={disabled}
              onClick={() =>
                void apply({
                  ...setting,
                  variables: setting.variables.filter(
                    item => item.name !== variable.name,
                  ),
                })
              }
            >
              <Trash2 />
            </IconButton>
          </ListItem>
        ))}
      </List>
      <div className="flex items-center gap-2 px-3 pb-2">
        <Input
          size="sm"
          aria-label="Variable name"
          aria-invalid={(!!variableName && !nameValid) || undefined}
          mono
          className="w-48"
          placeholder="NAME"
          spellCheck={false}
          disabled={disabled}
          value={variableName}
          onChange={event => setVariableName(event.target.value)}
        />
        <Input
          size="sm"
          type="password"
          aria-label="Variable value"
          mono
          className="min-w-0 flex-1"
          placeholder="Value"
          autoComplete="off"
          disabled={disabled}
          value={variableValue}
          onChange={event => setVariableValue(event.target.value)}
        />
        <Button
          variant="outline"
          disabled={disabled || !nameValid || !setting}
          onClick={() => {
            if (!setting) return;
            void apply({
              ...setting,
              variables: [
                ...setting.variables,
                {
                  name: variableName,
                  value: { kind: 'set', value: variableValue },
                },
              ],
            }).then(accepted => {
              if (!accepted || !active.current) return;
              setVariableName('');
              setVariableValue('');
            });
          }}
        >
          Add
        </Button>
      </div>
      <SettingsRow
        title="Variables to remove"
        description="One name per line. End a name with * to remove every variable with that prefix."
      >
        <Button
          variant="outline"
          disabled={
            disabled ||
            !setting ||
            !removalsValid ||
            removalLines.join('\n') === setting.removeVariables.join('\n')
          }
          onClick={() =>
            setting && void apply({ ...setting, removeVariables: removalLines })
          }
        >
          Save
        </Button>
      </SettingsRow>
      <div className="px-3 pb-2">
        <Textarea
          aria-label={`Variables to remove on ${name}`}
          aria-invalid={!removalsValid || undefined}
          resize="none"
          rows={2}
          spellCheck={false}
          placeholder="AWS_*"
          mono
          disabled={disabled}
          value={removals}
          onChange={event => setRemovals(event.target.value)}
        />
      </div>
      <SettingsRow
        title="Tools to check"
        description="Diagnostics always check git, gh, node, npm, bun, claude and codex. Add other programs, one per line."
      >
        <Button
          variant="outline"
          disabled={
            disabled ||
            !setting ||
            !toolsValid ||
            toolLines.join('\n') === setting.tools.join('\n')
          }
          onClick={() =>
            setting && void apply({ ...setting, tools: toolLines })
          }
        >
          Save
        </Button>
      </SettingsRow>
      <div className="px-3 pb-2">
        <Textarea
          aria-label={`Tools to check on ${name}`}
          aria-invalid={!toolsValid || undefined}
          resize="none"
          rows={2}
          spellCheck={false}
          placeholder="jq"
          mono
          disabled={disabled}
          value={tools}
          onChange={event => setTools(event.target.value)}
        />
      </div>
      <SettingsRow
        title="Diagnostics"
        description="Which shell was read, variable names, tools and the SSH agent. Values are never shown. PATH is under Additional PATH directories."
      >
        <Button
          variant="ghost"
          disabled={!connected || !supported}
          aria-expanded={showing}
          onClick={() => setShowing(value => !value)}
        >
          {showing ? 'Hide details' : 'Show details'}
        </Button>
        <Button
          variant="outline"
          disabled={!connected || !supported || refreshing}
          onClick={() => void refresh()}
        >
          {refreshing ? 'Refreshing…' : 'Refresh environment'}
        </Button>
      </SettingsRow>
      {showing && diagnostics && (
        <EnvironmentDetails diagnostics={diagnostics} />
      )}
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={open => {
            if (!open && decided.current !== confirm.id)
              void decide(confirm, 'dismiss');
          }}
          title="Change how sessions start"
          description={`The source shell and variables that load code decide which programs run in every session, step and automation on ${name}.`}
          tone="default"
          confirmLabel="Apply"
          onConfirm={() => decide(confirm, 'accept', true)}
        />
      )}
    </div>
  );
}
