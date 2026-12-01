import { CheckRow } from '@/shared/ui/check-row';
import { ListGroup } from '@/shared/ui/list-group';
import { useId, useRef, useState } from 'react';
import {
  RESUME_CONTINUATION_LEAD,
  resumeContinuationText,
  type Computer,
  type PromptSkill,
} from '@nesvo/contracts';
import { sessionProjectLabel, type Session } from '@/entities/session';
import { entityKey } from '@/shared/lib/host-key';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  Dialog,
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { EmptyState } from '@/shared/ui/empty-state';
import { Field } from '@/shared/ui/field';
import { Label } from '@/shared/ui/label';
import { StatusMessage } from '@/shared/ui/status-message';
import { PromptTextarea } from '@/features/select-skill/prompt-textarea';
import { pendingSkillQuery } from '@/features/select-skill/skill-command';
import type { ResumeCandidate } from './resume-candidates';
import { ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidates: ResumeCandidate[];
  computers: Computer[];
  resume: (
    session: Session,
    messageId: string,
    text: string,
    skill?: PromptSkill,
  ) => Promise<string | null>;
};

const LEAD_LIMIT = 2000;

const statusLabels: Partial<Record<Session['status'], string>> = {
  failed: 'Failed',
  interrupted: 'Interrupted',
  stopped: 'Stopped',
};

const sessionCount = (count: number) =>
  `${count} session${count === 1 ? '' : 's'}`;

function CandidateRow({
  candidate,
  checked,
  computerName,
  preview,
  error,
  disabled,
  onCheckedChange,
}: {
  candidate: ResumeCandidate;
  checked: boolean;
  computerName: string;
  preview: string;
  error: string;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const { session, restartOnly } = candidate;
  const details = [
    statusLabels[session.status],
    sessionProjectLabel(session),
    computerName,
    restartOnly ? 'Needs Restart' : '',
  ].filter(Boolean);
  return (
    <ListItem>
      <CheckRow
        data-resume-candidate={session.id}
        density="two-line"
        title={session.title}
        checked={checked}
        disabled={disabled || restartOnly}
        onCheckedChange={value => onCheckedChange(value === true)}
        description={
          <>
            <span className="block truncate">{details.join(' · ')}</span>
            {!restartOnly && (
              <span className="line-clamp-2 whitespace-normal">{preview}</span>
            )}
          </>
        }
      />
      {error && (
        <div className="space-y-0.5 pb-1.5 pl-8 pr-2.5">
          <StatusMessage tone="error">{error}</StatusMessage>
        </div>
      )}
    </ListItem>
  );
}

export function ResumeSessionsDialog({
  open,
  onOpenChange,
  candidates,
  computers,
  resume,
}: Props) {
  const id = useId();
  const [lead, setLead] = useState(RESUME_CONTINUATION_LEAD);
  const [skill, setSkill] = useState<PromptSkill>();
  const [includeDetail, setIncludeDetail] = useState(true);
  const [toggled, setToggled] = useState<ReadonlySet<string>>(() => new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const messageIds = useRef(new Map<string, string>());
  const isChecked = (candidate: ResumeCandidate) =>
    !candidate.restartOnly &&
    candidate.selectedByDefault !== toggled.has(entityKey(candidate.session));
  const selected = candidates.filter(isChecked);
  const target = selected[0]?.session;
  const commonScope =
    !!target &&
    selected.every(
      ({ session }) =>
        session.hostId === target.hostId &&
        session.provider === target.provider &&
        session.directory === target.directory &&
        session.profileId === target.profileId,
    );
  const canResume =
    !!lead.trim() &&
    selected.length > 0 &&
    !pendingSkillQuery(lead) &&
    (!skill || commonScope);
  const textOf = (session: Session) =>
    includeDetail ? resumeContinuationText(session, lead) : lead.trim();
  const computerName = (hostId: string) =>
    computers.length > 1
      ? (computers.find(computer => computer.id === hostId)?.name ?? hostId)
      : '';
  const reset = () => {
    setLead(RESUME_CONTINUATION_LEAD);
    setSkill(undefined);
    setIncludeDetail(true);
    setToggled(new Set());
    setErrors({});
    messageIds.current = new Map();
  };
  const close = (next: boolean) => {
    if (pending) return;
    if (!next) reset();
    onOpenChange(next);
  };
  const toggle = (session: Session) =>
    setToggled(previous => {
      const next = new Set(previous);
      const key = entityKey(session);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const messageIdOf = (session: Session) => {
    const key = entityKey(session);
    const existing = messageIds.current.get(key);
    if (existing) return existing;
    const created = crypto.randomUUID();
    messageIds.current.set(key, created);
    return created;
  };
  const resumeSelected = async () => {
    if (!canResume) return;
    setPending(true);
    const failures: Record<string, string> = {};
    for (const { session } of selected) {
      const error = await resume(
        session,
        messageIdOf(session),
        textOf(session),
        skill,
      );
      if (error) failures[entityKey(session)] = error;
    }
    setPending(false);
    setErrors(failures);
    if (Object.keys(failures).length === 0) {
      reset();
      onOpenChange(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent data-resume-sessions="">
        <DialogHeader>
          <DialogTitle>Resume sessions</DialogTitle>
          <DialogDescription>
            Each selected session receives this message in its own provider
            conversation, folder, group and permission mode. Nothing runs until
            you resume. Sessions without a resumable conversation need Restart.
          </DialogDescription>
        </DialogHeader>
        <Field
          id={id}
          label="Continuation message"
          hint={
            !commonScope
              ? 'Select sessions on the same computer, provider, account and folder to use a skill.'
              : undefined
          }
        >
          <PromptTextarea
            id={id}
            value={lead}
            maxLength={LEAD_LIMIT}
            rows={2}
            disabled={pending}
            skill={skill}
            available={commonScope}
            unavailableMessage="The selected sessions do not share a skill catalog."
            scope={{
              hostId: target?.hostId ?? '',
              provider: target?.provider ?? 'Codex',
              input: { sessionId: target?.id ?? '' },
            }}
            onChange={(value, nextSkill) => {
              setLead(value);
              setSkill(nextSkill);
            }}
          />
        </Field>
        <Label>
          <Checkbox
            checked={includeDetail}
            disabled={pending}
            onCheckedChange={value => setIncludeDetail(value === true)}
          />
          <Text size="xs" weight="normal">
            Add how each session stopped, including its error
          </Text>
        </Label>
        {candidates.length > 0 ? (
          <div className="space-y-1">
            <div className="flex justify-end px-2.5">
              <Text size="2xs" tone="muted" tabular data-resume-count="">
                {selected.length} of {sessionCount(candidates.length)} selected
              </Text>
            </div>
            <ListGroup
              variant="bordered"
              aria-label="Sessions to resume"
              className="max-h-72 overflow-y-auto p-1"
            >
              {candidates.map(candidate => (
                <CandidateRow
                  key={entityKey(candidate.session)}
                  candidate={candidate}
                  checked={isChecked(candidate)}
                  computerName={computerName(candidate.session.hostId)}
                  preview={textOf(candidate.session)}
                  error={errors[entityKey(candidate.session)] ?? ''}
                  disabled={pending}
                  onCheckedChange={() => toggle(candidate.session)}
                />
              ))}
            </ListGroup>
          </div>
        ) : (
          <EmptyState
            size="sm"
            title="No failed, interrupted or stopped sessions."
          />
        )}
        <DialogFooter>
          <DialogCancel onClick={() => close(false)} disabled={pending} />
          <Button
            size="lg"
            disabled={pending || !canResume}
            aria-busy={pending || undefined}
            onClick={() => void resumeSelected()}
          >
            {pending
              ? 'Resuming…'
              : selected.length > 0
                ? `Resume ${sessionCount(selected.length)}`
                : 'Resume selected'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
