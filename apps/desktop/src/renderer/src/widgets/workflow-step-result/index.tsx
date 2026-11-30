import { toneText } from '@/entities/status/tone';
import { useEffect, useRef, useState } from 'react';
import type { WorkflowDecisionRefusal, WorkflowsApi } from '@nesvo/contracts';
import {
  ExternalLink,
  FileText,
  Inbox,
  Link,
  MessageSquare,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { errorDetail } from '@/entities/session';
import {
  formatDuration,
  phaseLabels,
  workflowSteps,
  stepStateLabels,
  stepStateTones,
  type Evidence,
  type WorkflowEvidence,
  type WorkflowRun,
  type WorkflowStepRecord,
} from '@/entities/workflow';
import { StepStateIcon } from '@/entities/workflow/step-state-icon';
import { stepTypeLabels } from '@/entities/workflow-graph';
import { hostKey } from '@/shared/lib/host-key';
import { formatDateTime } from '@/shared/lib/format-date';
import { insideFolder } from '@/shared/lib/inside-folder';
import { useNow } from '@/shared/lib/use-now';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { NativeDisclosure } from '@/shared/ui/disclosure';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { SectionLabel } from '@/shared/ui/section-label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusMessage } from '@/shared/ui/status-message';
import { PolicyOverride } from '@/features/workflow-gate-decision/policy-override';
import { WorkflowGateDecision } from '@/features/workflow-gate-decision';
import { ChildQueue } from './child-queue';
import { CheckObservation } from './check-observation';

export type InboxTarget = {
  hostId: string;
  runId: string;
  stepId: string;
  reviewId: string | null;
};

type Props = {
  run: WorkflowRun;
  steps: WorkflowStepRecord[];
  index: number;
  api: Pick<WorkflowsApi, 'readEvidence'>;
  onInbox: (target: InboxTarget) => void;
  onSession: (key: string) => void;
};

const evidenceIcons: Record<Evidence['kind'], LucideIcon> = {
  log: ScrollText,
  text: FileText,
  file: FileText,
  screenshot: FileText,
  link: Link,
  steps: ScrollText,
};

const SECOND_MS = 1000;

function DecisionHistory({
  hostId,
  runId,
  stepId,
}: {
  hostId: string;
  runId: string;
  stepId: string;
}) {
  const [history, setHistory] = useState<WorkflowDecisionRefusal[]>([]);
  useEffect(() => {
    let active = true;
    void window.nesvo.workflows
      .getRun(hostId, runId)
      .then(detail => {
        if (active)
          setHistory(
            detail.decisionRefusals?.filter(entry => entry.stepId === stepId) ??
              [],
          );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [hostId, runId, stepId]);
  if (!history.length) return null;
  return (
    <section className="space-y-1.5" aria-label="Decision history">
      <SectionLabel>Decision history</SectionLabel>
      <ul className="space-y-1.5">
        {history.map(entry => (
          <li key={entry.id} className="leading-5">
            <span className="capitalize">
              {entry.actor.kind.replaceAll('-', ' ')}
            </span>
            {entry.actor.id && (
              <span className="text-muted-foreground">
                {' '}
                · {entry.actor.id.slice(0, 8)}
              </span>
            )}
            {' · Answer refused (human-only)'}
            <div className="text-muted-foreground">
              {formatDateTime(entry.at)}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const stateNotes: Partial<Record<WorkflowStepRecord['state'], string>> = {
  pending: 'This step has not started.',
  'awaiting-human': 'Waiting for your decision in the Inbox.',
  interrupted: 'The step stopped before it reported a result.',
  uncertain:
    'The external action may have run. Check its effect before you resume the workflow.',
  skipped: 'This step was skipped.',
};

type PreviewState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; evidence: WorkflowEvidence };

function EvidencePreview({ state }: { state: PreviewState }) {
  if (state.status === 'loading')
    return (
      <StatusMessage tone="loading" className="px-1 py-1">
        Loading preview…
      </StatusMessage>
    );
  if (state.status === 'error')
    return (
      <StatusMessage tone="error" className="px-1 py-1">
        {state.message}
      </StatusMessage>
    );
  const { evidence } = state;
  if (evidence.image)
    return (
      <img
        alt="Browser screenshot"
        src={`data:${evidence.image.mime};base64,${evidence.image.data}`}
        className="max-w-full object-contain"
      />
    );
  if (evidence.status !== 'text' || evidence.text === null)
    return (
      <p className="px-1 py-1 text-2xs text-muted-foreground">
        {evidence.status === 'too-large'
          ? 'This file is too large to preview.'
          : evidence.status === 'binary'
            ? 'This file is not text.'
            : 'The file is no longer available.'}
      </p>
    );
  return <CodeBlock aria-label="Evidence preview" code={evidence.text} wrap />;
}

const LINE_BREAK = String.fromCharCode(10);

const evidenceNote = (item: Evidence) => {
  const text = item.text ?? '';
  if (!text.startsWith(item.label)) return text;
  const line = text.indexOf(LINE_BREAK);
  return line < 0 ? '' : text.slice(line + 1);
};

const SUMMARY_PREVIEW_CHARACTERS = 320;
const SUMMARY_PREVIEW_LINES = 6;

function Summary({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long =
    text.length > SUMMARY_PREVIEW_CHARACTERS ||
    text.split(LINE_BREAK).length > SUMMARY_PREVIEW_LINES;
  return (
    <div className="space-y-1">
      <p
        className={cn(
          'leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]',
          long && !expanded && 'line-clamp-6',
        )}
      >
        {text}
      </p>
      {long && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}
          className="-ml-2 text-muted-foreground"
        >
          {expanded ? 'Show less' : 'Show more'}
        </Button>
      )}
    </div>
  );
}

export function StepResult({
  run,
  steps,
  index,
  api,
  onInbox,
  onSession,
}: Props) {
  const now = useNow(SECOND_MS);
  const view = workflowSteps(run, steps)[index];
  const attempts = steps
    .filter(record => record.index === index && record.attempt > 0)
    .sort((a, b) => a.attempt - b.attempt);
  const [attempt, setAttempt] = useState<number | null>(null);
  const record =
    attempts.find(item => item.attempt === attempt) ??
    attempts.at(-1) ??
    view?.record ??
    null;
  const [previews, setPreviews] = useState<Record<string, PreviewState>>({});
  const requests = useRef(0);
  useEffect(() => {
    requests.current += 1;
  }, [record?.id]);
  if (!view) return null;
  const local = (text: string) => insideFolder(text, run.directory);
  const { definition } = view;
  const result = record?.result ?? null;
  const state = record?.state ?? 'pending';
  const duration = result
    ? formatDuration(result.durationMs)
    : state === 'running' && record?.startedAt
      ? formatDuration(now - Date.parse(record.startedAt))
      : '';
  const preview = async (item: Evidence, key: string) => {
    if (!record || !item.path) return;
    if (previews[key] && previews[key].status !== 'error') {
      setPreviews(previous =>
        Object.fromEntries(
          Object.entries(previous).filter(([entry]) => entry !== key),
        ),
      );
      return;
    }
    const request = requests.current;
    setPreviews(previous => ({ ...previous, [key]: { status: 'loading' } }));
    try {
      const evidence = await api.readEvidence(run.hostId, {
        runId: run.id,
        stepId: record.id,
        path: item.path,
      });
      if (request === requests.current)
        setPreviews(previous =>
          previous[key]
            ? { ...previous, [key]: { status: 'loaded', evidence } }
            : previous,
        );
    } catch (failure) {
      if (request === requests.current)
        setPreviews(previous =>
          previous[key]
            ? {
                ...previous,
                [key]: {
                  status: 'error',
                  message: `Could not read the evidence. ${errorDetail(failure)}`,
                },
              }
            : previous,
        );
    }
  };
  const children = result?.items ?? record?.children;
  const outputs = Object.entries(result?.outputs ?? {}).filter(
    ([key]) => !children || key !== 'items',
  );
  const evidence = result?.evidence ?? [];
  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 font-medium',
              toneText[stepStateTones[state]],
            )}
          >
            <StepStateIcon state={state} />
            {stepStateLabels[state]}
          </span>
          {duration && (
            <span className="text-muted-foreground tabular-nums">
              {duration}
            </span>
          )}
          {record?.iteration && (
            <span className="text-muted-foreground">
              Iteration {record.iteration}
            </span>
          )}
          {record && attempts.length > 1 && (
            <span className="text-muted-foreground">
              Attempt {record.attempt}
            </span>
          )}
        </div>
        <p className="text-2xs text-muted-foreground">
          {[
            stepTypeLabels[definition.type],
            phaseLabels[definition.phase],
            definition.skill ? `Skill ${definition.skill}` : '',
            definition.on_fail === 'fix'
              ? definition.type === 'check'
                ? 'Needs attention on failure'
                : 'Sends failures back for a fix'
              : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {attempts.length > 1 && (
        <Select
          value={String(record?.attempt ?? '')}
          onValueChange={value => setAttempt(Number(value))}
        >
          <SelectTrigger aria-label="Attempt history" size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {attempts.map(item => (
              <SelectItem key={item.id} value={String(item.attempt)}>
                {item.iteration ? `Iteration ${item.iteration} · ` : ''}
                Attempt {item.attempt} · {stepStateLabels[item.state]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {record &&
        (definition.type === 'human' ||
          definition.type === 'external-task') && (
          <DecisionHistory
            key={record.id}
            hostId={run.hostId}
            runId={run.id}
            stepId={record.id}
          />
        )}
      {record?.skip ? (
        <p className="leading-5 text-muted-foreground [overflow-wrap:anywhere]">
          {record.state === 'unreached'
            ? record.skip.reason
            : `Skipped: ${record.skip.reason}`}
        </p>
      ) : result?.check ? (
        <>
          {(!result.check.invocations.length ||
            result.summary.startsWith('Timed out')) && (
            <p className="leading-5">{result.summary}</p>
          )}
          <CheckObservation
            check={result.check}
            profile={run.projectProfile}
            hostId={run.hostId}
          />
        </>
      ) : result ? (
        <Summary
          key={record?.id}
          text={local(result.summary) || 'No summary was reported.'}
        />
      ) : (
        <p className="leading-5 text-muted-foreground">
          {state === 'running'
            ? 'Running. The result appears here when the step finishes.'
            : record?.state === 'awaiting-human' && record.decisionForm
              ? null
              : (stateNotes[state] ?? 'No result was reported.')}
        </p>
      )}
      {result?.notes?.map(note => (
        <p
          key={note}
          className="text-2xs leading-4 text-muted-foreground [overflow-wrap:anywhere]"
        >
          {note}
        </p>
      ))}
      {!!result?.attempts?.length && (
        <section aria-label="Attempts" className="space-y-0.5">
          <SectionLabel className="px-0">Attempts</SectionLabel>
          {result.attempts.map(item => (
            <NativeDisclosure
              key={item.attempt}
              className="-mx-2"
              contentClassName="space-y-1.5 pr-2"
              icon={
                <StepStateIcon
                  state={item.status === 'accepted' ? 'passed' : 'failed'}
                />
              }
              title={`Attempt ${item.attempt} · ${item.status === 'accepted' ? 'passed' : 'failed'}`}
            >
              <p className="leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]">
                {item.summary || 'No findings were reported.'}
              </p>
              {item.findings.map((finding, position) => (
                <p
                  key={position}
                  className="leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]"
                >
                  <span className="text-foreground">{finding.label}</span>
                  {finding.text ? ` — ${finding.text}` : ''}
                </p>
              ))}
            </NativeDisclosure>
          ))}
        </section>
      )}
      {record?.state === 'passed' &&
        run.status === 'passed' &&
        record.decision?.actor === 'policy' && (
          <PolicyOverride
            hostId={run.hostId}
            runId={run.id}
            stepId={record.id}
          />
        )}
      {record?.state === 'awaiting-human' && record.decisionForm && (
        <WorkflowGateDecision key={record.id} run={run} step={record} enabled />
      )}
      {(definition.type === 'human' || record?.reviewId) && record && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() =>
            onInbox({
              hostId: run.hostId,
              runId: run.id,
              stepId: record.id,
              reviewId: record.reviewId,
            })
          }
        >
          <Inbox />
          Open in Inbox
        </Button>
      )}
      {children && (
        <ChildQueue
          items={children}
          hostId={run.hostId}
          onSession={onSession}
        />
      )}
      {record?.sessionId && !children && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => onSession(hostKey(record.sessionId!, run.hostId))}
        >
          <MessageSquare />
          Open step session
        </Button>
      )}
      {outputs.length > 0 && (
        <section aria-label="Outputs" className="space-y-1">
          <SectionLabel className="px-0">Outputs</SectionLabel>
          <KeyValueList
            className="font-mono text-2xs"
            entries={outputs.map(([key, value]) => ({
              key,
              label: key,
              value: <span className="select-text">{local(value)}</span>,
            }))}
          />
        </section>
      )}
      {evidence.length > 0 && (
        <section aria-label="Evidence" className="space-y-1">
          <SectionLabel className="px-0">Evidence</SectionLabel>
          <ul className="space-y-1">
            {evidence.map((item, position) => {
              const Icon = evidenceIcons[item.kind];
              const key = `${record?.id}:${position}`;
              const previewable =
                (item.kind === 'log' || item.kind === 'text') && !!item.path;
              return (
                <li key={key} className="space-y-1">
                  <div className="flex h-7 min-w-0 items-center gap-2">
                    <Icon
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span
                      className="min-w-0 flex-1 truncate"
                      title={item.label}
                    >
                      {local(item.label)}
                    </span>
                    {item.rule && (
                      <span className="font-mono text-2xs text-muted-foreground">
                        {item.rule}
                      </span>
                    )}
                    {previewable && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        aria-expanded={!!previews[key]}
                        onClick={() => void preview(item, key)}
                      >
                        {previews[key] ? 'Hide' : 'Preview'}
                      </Button>
                    )}
                  </div>
                  {item.url && (
                    <p className="flex items-center gap-1.5 pl-6 font-mono text-2xs text-muted-foreground select-text [overflow-wrap:anywhere]">
                      <ExternalLink
                        className="size-3 shrink-0"
                        aria-hidden="true"
                      />
                      {item.url}
                    </p>
                  )}
                  {evidenceNote(item) && (
                    <p className="pl-6 text-2xs leading-5 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
                      {local(evidenceNote(item))}
                    </p>
                  )}
                  {item.path && !previewable && (
                    <p className="pl-6 font-mono text-2xs text-muted-foreground [overflow-wrap:anywhere]">
                      {item.path}
                    </p>
                  )}
                  {previews[key] && <EvidencePreview state={previews[key]} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {result?.cost.usd != null && (
        <p className="text-2xs text-muted-foreground">
          {[
            result.cost.provider,
            `$${result.cost.usd.toFixed(2)}`,
            result.cost.inputTokens != null
              ? `${result.cost.inputTokens.toLocaleString('en-US')} input tokens`
              : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
    </div>
  );
}
