import { useEffect, useRef, useState } from 'react';
import {
  toolPathDirectoriesSchema,
  type Computer,
  type ConfigurationVersion,
  type ToolPathDiagnostics,
  type ToolPathSource,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { ListGroup } from '@/shared/ui/list-group';
import { ListRow } from '@/shared/ui/list-row';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { Field } from '@/shared/ui/field';
import { StatusMessage } from '@/shared/ui/status-message';
import { Textarea } from '@/shared/ui/textarea';

type Setting = { directories: string[]; version: ConfigurationVersion };
type Proposal = { id: string; revision: number };

const sourceLabels: Record<ToolPathSource, string> = {
  setting: 'Setting',
  profile: 'Profile',
  'login-shell': 'Login shell',
  inherited: 'App launch',
  fallback: 'Known location',
};

const loginShellLabels: Record<
  ToolPathDiagnostics['loginShell']['state'],
  string
> = {
  pending: 'Reading',
  resolved: 'Read',
  failed: 'Not read',
  'timed-out': 'Timed out',
  disabled: 'Turned off',
  unsupported: 'Not used on this system',
};

const linesOf = (text: string) =>
  text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

function ToolPathDetails({
  diagnostics,
}: {
  diagnostics: ToolPathDiagnostics;
}) {
  const { loginShell } = diagnostics;
  return (
    <div className="space-y-2 px-3 pb-3">
      <KeyValueList
        entries={[
          {
            key: 'login-shell',
            label: 'Login shell',
            value: [
              loginShellLabels[loginShell.state],
              loginShell.shell,
              loginShell.durationMs === null
                ? null
                : `${loginShell.durationMs} ms`,
              loginShell.detail,
            ]
              .filter(Boolean)
              .join(' · '),
          },
        ]}
      />
      <ListGroup
        as="div"
        role="list"
        aria-label="Effective PATH"
        className="max-h-72 overflow-y-auto"
      >
        {diagnostics.entries.map(entry => (
          <ListRow
            key={entry.directory}
            role="listitem"
            density="compact"
            title={<MiddleTruncatedText path value={entry.directory} />}
            trailing={
              <>
                {!entry.exists && (
                  <Badge size="xs" tone="warning">
                    Missing
                  </Badge>
                )}
                {entry.sources.map(source => (
                  <Badge key={source} size="xs" appearance="outline">
                    {sourceLabels[source]}
                  </Badge>
                ))}
              </>
            }
          />
        ))}
      </ListGroup>
      {diagnostics.ignored.map(item => (
        <StatusMessage key={item.source + item.directory} tone="warning">
          {`${item.directory} (${sourceLabels[item.source]}): ${item.reason}`}
        </StatusMessage>
      ))}
    </div>
  );
}

export function ToolPathSetting({
  computer,
  showComputer,
}: {
  computer: Computer;
  showComputer: boolean;
}) {
  const { id, name, status } = computer;
  const connected = status === 'connected';
  const supported = computer.capabilities.includes('tool-path');
  const [current, setCurrent] = useState<Setting>();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [confirm, setConfirm] = useState<Proposal | null>(null);
  const [diagnostics, setDiagnostics] = useState<ToolPathDiagnostics | null>(
    null,
  );
  const [showing, setShowing] = useState(false);
  const decided = useRef('');
  useEffect(() => {
    if (!connected || !supported) return;
    let active = true;
    void window.nesvo.configuration.toolPath({ action: 'read' }, id).then(
      result => {
        if (!active) return;
        if (!result.ok) return setError(result.message);
        if (result.kind !== 'read' || result.target.value?.kind !== 'tool-path')
          return;
        const directories = result.target.value.value;
        setCurrent({ directories, version: result.target.version });
        setDraft(directories.join('\n'));
      },
      reason => {
        if (active) setError(errorDetail(reason));
      },
    );
    if (showing)
      void window.nesvo.configuration.toolPathDiagnostics(id).then(
        value => {
          if (active) setDiagnostics(value);
        },
        reason => {
          if (active) setError(errorDetail(reason));
        },
      );
    return () => {
      active = false;
    };
  }, [id, connected, supported, refresh, showing]);

  const directories = linesOf(draft);
  const valid = toolPathDirectoriesSchema.safeParse(directories).success;
  const unchanged =
    !!current && directories.join('\n') === current.directories.join('\n');
  const disabled = !connected || !supported || !current || saving;

  const decide = async (
    proposal: Proposal,
    decision: 'accept' | 'dismiss',
    confirmAuthority = false,
  ) => {
    decided.current = proposal.id;
    setSaving(true);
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
      setError(result.ok ? '' : result.message);
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setSaving(false);
      setConfirm(null);
      setRefresh(value => value + 1);
    }
  };

  const save = async () => {
    if (!current || !valid) return;
    setSaving(true);
    setError('');
    try {
      const proposal = await window.nesvo.configuration.toolPath(
        {
          action: 'propose',
          directories,
          baseVersion: current.version,
          actionId: crypto.randomUUID(),
        },
        id,
      );
      if (!proposal.ok) {
        setError(proposal.message);
        setRefresh(value => value + 1);
        return;
      }
      if (proposal.kind !== 'submission') return;
      const pending = {
        id: proposal.receipt.id,
        revision: proposal.receipt.revision,
      };
      if (proposal.change?.classification === 'authority') setConfirm(pending);
      else await decide(pending, 'accept');
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setSaving(false);
    }
  };

  const title = showComputer
    ? `Additional PATH directories · ${name}`
    : 'Additional PATH directories';
  const fieldId = `tool-path-${id}`;
  return (
    <div>
      <Field
        id={fieldId}
        label={title}
        className="px-3 py-2"
        hint={
          !connected
            ? 'Connect to this computer to change the setting.'
            : !supported
              ? 'Update the Nesvo host on this computer to change the setting.'
              : 'Sessions, automations and checks look here first. One absolute directory, or one starting with ~/, per line.'
        }
        messages={error ? [{ severity: 'error', message: error }] : []}
        aside={
          <span className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              disabled={!connected || !supported}
              aria-expanded={showing}
              onClick={() => setShowing(value => !value)}
            >
              {showing ? 'Hide PATH' : 'Show PATH'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={disabled || unchanged || !valid}
              onClick={() => void save()}
            >
              Save
            </Button>
          </span>
        }
      >
        <Textarea
          id={fieldId}
          aria-invalid={!valid || undefined}
          resize="none"
          rows={2}
          spellCheck={false}
          placeholder="~/tools/bin"
          disabled={disabled}
          value={draft}
          onChange={event => setDraft(event.target.value)}
        />
      </Field>
      {showing && diagnostics && <ToolPathDetails diagnostics={diagnostics} />}
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={open => {
            if (!open && decided.current !== confirm.id)
              void decide(confirm, 'dismiss');
          }}
          title="Add PATH directories"
          description={`Programs in these directories can run in every session and automation on ${name}.`}
          tone="default"
          confirmLabel="Add directories"
          onConfirm={() => decide(confirm, 'accept', true)}
        />
      )}
    </div>
  );
}
