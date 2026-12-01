import { useId, useState } from 'react';
import type {
  DecideGateRuleInput,
  GateRuleEdit,
  GateRuleProposal,
} from '@nesvo/contracts';
import { gateRuleEditSchema } from '@nesvo/contracts';
import { ArrowUpRight } from 'lucide-react';
import { errorDetail } from '@/entities/session';
import { hostKey } from '@/shared/lib/host-key';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { Field } from '@/shared/ui/field';
import { SavedInField } from '@/shared/ui/saved-in-field';
import { Input } from '@/shared/ui/input';
import { DecisionRow } from '@/entities/review/decision-row';
import { DecisionActions } from '@/entities/review/decision-actions';
import { HelperText } from '@/shared/ui/helper-text';
import { RelativeTime } from '@/shared/ui/relative-time';
import { Text } from '@/shared/ui/text';
import { SelectField } from '@/shared/ui/select-field';
import { StatusMessage } from '@/shared/ui/status-message';
import { Textarea } from '@/shared/ui/textarea';

type Props = {
  row: GateRuleProposal;
  hostId: string;
  location: string;
  title: string;
  onSession: (key: string) => void;
  onSaved: (row: GateRuleProposal, hostId: string) => void;
};

export function GateRuleRow({
  row,
  hostId,
  location,
  title,
  onSession,
  onSaved,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { proposal } = row;
  const precedent = row.origin === 'precedent';
  const learned = row.origin === 'mapping' || row.origin === 'route';
  const sourceLabel =
    row.origin === 'mapping'
      ? 'Recorded evidence'
      : `From your ${row.decisionKind === 'accept' ? 'Approve' : row.decisionKind === 'fix' ? 'Fix' : 'Reject'} ${precedent || learned ? 'decision' : 'comment'}`;
  const label = precedent
    ? 'Decision precedent'
    : row.origin === 'mapping'
      ? 'Project command mapping'
      : row.origin === 'route'
        ? 'Workflow route proposal'
        : 'Gate rule proposal';

  const decide = async (
    decisionFields:
      { action: 'accept' | 'dismiss' } | { action: 'edit'; edit: GateRuleEdit },
  ) => {
    const decision: DecideGateRuleInput = {
      proposalId: row.id,
      revision: row.revision,
      decisionId: crypto.randomUUID(),
      ...decisionFields,
    };
    setBusy(true);
    setError('');
    try {
      const overview = await window.nesvo.gateRules(
        { action: 'decide', decision },
        hostId,
      );
      const saved = overview.proposals.find(item => item.id === row.id);
      if (saved?.status === 'accepted' || saved?.status === 'dismissed')
        onSaved(saved, hostId);
      if (saved?.status === 'stale') setEditing(false);
    } catch (reason) {
      setError(errorDetail(reason));
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(proposal.body.check);
    } catch (reason) {
      setError(errorDetail(reason));
    }
  };

  return (
    <article aria-label={label} data-host-id={hostId}>
      <DecisionRow
        heading={
          <>
            <Text as="p" weight="medium" tone="muted">
              {label}
            </Text>
            <Button
              variant="link"
              size="inline"
              className="max-w-full min-w-0"
              onClick={() =>
                onSession(hostKey(row.taskSessionId ?? row.sessionId, hostId))
              }
            >
              <span className="truncate">{title}</span>
              <Text tone="muted" className="flex">
                <ArrowUpRight className="size-3" />
              </Text>
            </Button>
            {location && (
              <Text as="p" tone="muted">
                {location}
              </Text>
            )}
          </>
        }
        details={
          <>
            <Text
              as="div"
              size="2xs"
              tone="muted"
              className="flex flex-wrap items-center gap-2"
            >
              <span>
                {precedent
                  ? 'Decision at'
                  : learned
                    ? 'Workflow evidence from'
                    : 'Proposes a gate rule for'}{' '}
                {proposal.steps.join(', ')} · {row.workflow}
              </span>
              <Badge size="xs">
                {precedent
                  ? 'Precedent'
                  : proposal.kind === 'check'
                    ? 'Check suggestion'
                    : 'Instruction'}
              </Badge>
              <span>{row.scope === 'project' ? 'Project' : 'Global'}</span>
              <RelativeTime at={row.createdAt} ago />
            </Text>
            {row.current && (
              <HelperText breakAnywhere>
                Replaces: {row.current.rule}
              </HelperText>
            )}
            <Text
              as="p"
              size="ui"
              breakAnywhere
              className="whitespace-pre-wrap"
            >
              {proposal.body.rule}
            </Text>
            <HelperText breakAnywhere>
              {sourceLabel}: “{proposal.quote}”
            </HelperText>
            {proposal.kind === 'check' && (
              <Text as="div" size="xs" tone="muted" className="space-y-1">
                <Text as="p" mono breakAnywhere>
                  {proposal.body.check}
                </Text>
                {!learned && <p>Apply the check in your project when ready.</p>}
                {/\b(?:curl|wget|gh\s+pr|git\s+push|rm\s+-rf)\b/i.test(
                  proposal.body.check,
                ) && (
                  <StatusMessage tone="warning">
                    Review this suggestion for network access or changes before
                    using it.
                  </StatusMessage>
                )}
                <Button
                  variant="link"
                  size="inline"
                  onClick={() => void copy()}
                >
                  Copy suggestion
                </Button>
              </Text>
            )}
            <Disclosure
              mode="native"
              title="Proposal details"
              triggerTone="muted"
            >
              <Text as="p" breakAnywhere className="mb-1">
                {proposal.justification}
              </Text>
              <Button
                variant="link"
                size="inline"
                onClick={() => onSession(hostKey(row.sessionId, hostId))}
              >
                {row.origin ? 'Open source session' : 'Open proposal session'}
              </Button>
            </Disclosure>
          </>
        }
      >
        <DecisionActions
          inline
          form={
            editing && (
              <GateRuleEditor
                key={row.revision}
                row={row}
                busy={busy}
                onSave={edit => void decide({ action: 'edit', edit })}
                onCancel={() => setEditing(false)}
              />
            )
          }
          status={
            (error || row.error) && (
              <StatusMessage tone="error">{error || row.error}</StatusMessage>
            )
          }
        >
          {row.status === 'pending' && (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy || editing}
              onClick={() => void decide({ action: 'accept' })}
            >
              Accept
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => setEditing(open => !open)}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => void decide({ action: 'dismiss' })}
          >
            Dismiss
          </Button>
        </DecisionActions>
      </DecisionRow>
    </article>
  );
}

function GateRuleEditor({
  row,
  busy,
  onSave,
  onCancel,
}: {
  row: GateRuleProposal;
  busy: boolean;
  onSave: (edit: GateRuleEdit) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const { proposal } = row;
  const [edit, setEdit] = useState({
    description: proposal.description,
    steps: proposal.steps.join(', '),
    body: proposal.body,
    kind: proposal.kind,
    scope: row.scope,
  });
  const parsed = gateRuleEditSchema.safeParse({
    ...edit,
    steps: edit.steps
      .split(',')
      .map(step => step.trim())
      .filter(Boolean),
  });
  return (
    <form
      className="grid gap-x-4 gap-y-2 sm:grid-cols-2"
      aria-label="Edit gate rule"
      onSubmit={event => {
        event.preventDefault();
        if (parsed.success && !busy) onSave(parsed.data);
      }}
    >
      <Field label="Description" id={`${id}-description`}>
        <Input
          id={`${id}-description`}
          value={edit.description}
          onChange={event =>
            setEdit({ ...edit, description: event.target.value })
          }
        />
      </Field>
      <Field label="Rule" id={`${id}-rule`} className="sm:col-span-2">
        <Textarea
          id={`${id}-rule`}
          resize="none"
          rows={2}
          value={edit.body.rule}
          onChange={event =>
            setEdit({
              ...edit,
              body: { ...edit.body, rule: event.target.value },
            })
          }
        />
      </Field>
      <Field label="Why" id={`${id}-why`}>
        <Input
          id={`${id}-why`}
          value={edit.body.why}
          onChange={event =>
            setEdit({
              ...edit,
              body: { ...edit.body, why: event.target.value },
            })
          }
        />
      </Field>
      <Field label="Check" id={`${id}-check`}>
        <Input
          id={`${id}-check`}
          value={edit.body.check}
          onChange={event =>
            setEdit({
              ...edit,
              body: { ...edit.body, check: event.target.value },
            })
          }
        />
      </Field>
      <Field label="Target steps (comma-separated)" id={`${id}-steps`}>
        <Input
          id={`${id}-steps`}
          value={edit.steps}
          onChange={event => setEdit({ ...edit, steps: event.target.value })}
        />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Field label="Kind" id={`${id}-kind`}>
          <SelectField
            value={edit.kind}
            onValueChange={kind => {
              if (kind === 'instruction' || kind === 'check')
                setEdit({ ...edit, kind });
            }}
            id={`${id}-kind`}
            options={[
              { value: 'instruction', label: 'Instruction' },
              { value: 'check', label: 'Check suggestion' },
            ]}
          />
        </Field>
        <SavedInField
          id={`${id}-scope`}
          scope={edit.scope}
          className="min-w-0 flex-1"
          disabled={busy}
          onChange={scope => setEdit({ ...edit, scope })}
        />
      </div>
      {!parsed.success && (
        <StatusMessage tone="error" className="sm:col-span-2">
          {parsed.error.issues[0]?.message}
        </StatusMessage>
      )}
      <div className="flex justify-end gap-1 sm:col-span-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={busy || !parsed.success}>
          Save rule
        </Button>
      </div>
    </form>
  );
}
