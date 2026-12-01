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
import { Disclosure } from '@/shared/ui/disclosure';
import { Image } from '@/shared/ui/figure';
import { HelperText } from '@/shared/ui/helper-text';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { List, ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';
import { SectionLabel } from '@/shared/ui/section-label';
import { SelectField } from '@/shared/ui/select-field';
import { StatusMessage } from '@/shared/ui/status-message';
import { PolicyOverride } from '@/features/workflow-gate-decision/policy-override';
import { WorkflowGateDecision } from '@/features/workflow-gate-decision';
import { ChildQueue } from './child-queue';
import { CheckObservation } from './check-observation';
import { useWorkflowGateHost } from '@/features/workflow-gate-decision/workflow-gate-host';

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
  const host = useWorkflowGateHost();
  const [history, setHistory] = useState<WorkflowDecisionRefusal[]>([]);
  useEffect(() => {
    let active = true;
    void host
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
  }, [host, hostId, runId, stepId]);
  if (!history.length) return null;
  return (
    <section className="space-y-1.5" aria-label="Decision history">
      <SectionLabel inset>Decision history</SectionLabel>
      <List className="space-y-1.5">
        {history.map(entry => (
          <ListItem key={entry.id}>
            <Text size="xs" relaxed>
              {titleCase(entry.actor.kind.replaceAll('-', ' '))}
              {entry.actor.id && (
                <Text tone="muted"> · {entry.actor.id.slice(0, 8)}</Text>
              )}
              {' · Answer refused (human-only)'}
            </Text>
            <Text as="div" size="xs" tone="muted" relaxed>
              {formatDateTime(entry.at)}
            </Text>
          </ListItem>
        ))}
      </List>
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
      <Image
        alt="Browser screenshot"
        src={`data:${evidence.image.mime};base64,${evidence.image.data}`}
      />
    );
  if (evidence.status !== 'text' || evidence.text === null)
    return (
      <HelperText className="px-1 py-1">
        {evidence.status === 'too-large'
          ? 'This file is too large to preview.'
          : evidence.status === 'binary'
            ? 'This file is not text.'
            : 'The file is no longer available.'}
      </HelperText>
    );
  return <CodeBlock aria-label="Evidence preview" code={evidence.text} wrap />;
}

const LINE_BREAK = String.fromCharCode(10);

const titleCase = (text: string) =>
  text.replace(/(^|\s)\S/g, letter => letter.toUpperCase());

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
      <Text
        as="p"
        size="xs"
        relaxed
        breakAnywhere
        className={cn(
          'whitespace-pre-wrap',
          long && !expanded && 'line-clamp-6',
        )}
      >
        {text}
      </Text>
      {long && (
        <Button
          type="button"
          variant="quiet"
          size="xs"
          aria-expanded={expanded}
          onClick={() => setExpanded(value => !value)}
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
    <Text as="div" size="xs" className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Text
            weight="medium"
            tone={
              stepStateTones[state] === 'neutral'
                ? 'muted'
                : stepStateTones[state]
            }
            className="inline-flex items-center gap-1.5"
          >
            <StepStateIcon state={state} />
            {stepStateLabels[state]}
          </Text>
          {duration && (
            <Text tone="muted" tabular>
              {duration}
            </Text>
          )}
          {record?.iteration && (
            <Text tone="muted">Iteration {record.iteration}</Text>
          )}
          {record && attempts.length > 1 && (
            <Text tone="muted">Attempt {record.attempt}</Text>
          )}
        </div>
        <HelperText>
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
        </HelperText>
      </div>
      {attempts.length > 1 && (
        <SelectField
          value={String(record?.attempt ?? '')}
          onValueChange={value => setAttempt(Number(value))}
          aria-label="Attempt history"
          size="sm"
          fullWidth={false}
          options={attempts.map(item => ({
            value: String(item.attempt),
            label: `${item.iteration ? `Iteration ${item.iteration} · ` : ''}Attempt ${item.attempt} · ${stepStateLabels[item.state]}`,
          }))}
        />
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
        <Text as="p" tone="muted" relaxed breakAnywhere>
          {record.state === 'unreached'
            ? record.skip.reason
            : `Skipped: ${record.skip.reason}`}
        </Text>
      ) : result?.check ? (
        <>
          {(!result.check.invocations.length ||
            result.summary.startsWith('Timed out')) && (
            <Text as="p" size="xs" relaxed>
              {result.summary}
            </Text>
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
        <Text as="p" size="xs" tone="muted" relaxed>
          {state === 'running'
            ? 'Running. The result appears here when the step finishes.'
            : record?.state === 'awaiting-human' && record.decisionForm
              ? null
              : (stateNotes[state] ?? 'No result was reported.')}
        </Text>
      )}
      {result?.notes?.map(note => (
        <HelperText key={note} breakAnywhere>
          {note}
        </HelperText>
      ))}
      {!!result?.attempts?.length && (
        <section aria-label="Attempts" className="space-y-0.5">
          <SectionLabel>Attempts</SectionLabel>
          {result.attempts.map(item => (
            <Disclosure
              mode="native"
              key={item.attempt}
              contentClassName="space-y-1.5"
              icon={
                <StepStateIcon
                  state={item.status === 'accepted' ? 'passed' : 'failed'}
                />
              }
              title={`Attempt ${item.attempt} · ${item.status === 'accepted' ? 'passed' : 'failed'}`}
            >
              <Text
                as="p"
                size="xs"
                relaxed
                breakAnywhere
                className="whitespace-pre-wrap"
              >
                {item.summary || 'No findings were reported.'}
              </Text>
              {item.findings.map((finding, position) => (
                <Text
                  as="p"
                  key={position}
                  size="xs"
                  relaxed
                  breakAnywhere
                  className="whitespace-pre-wrap"
                >
                  <Text tone="default">{finding.label}</Text>
                  {finding.text ? ` — ${finding.text}` : ''}
                </Text>
              ))}
            </Disclosure>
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
          <SectionLabel>Outputs</SectionLabel>
          <KeyValueList
            entries={outputs.map(([key, value]) => ({
              key,
              label: (
                <Text mono size="2xs">
                  {key}
                </Text>
              ),
              value: (
                <Text mono size="2xs">
                  {local(value)}
                </Text>
              ),
            }))}
          />
        </section>
      )}
      {evidence.length > 0 && (
        <section aria-label="Evidence" className="space-y-1">
          <SectionLabel>Evidence</SectionLabel>
          <List className="space-y-1">
            {evidence.map((item, position) => {
              const Icon = evidenceIcons[item.kind];
              const key = `${record?.id}:${position}`;
              const previewable =
                (item.kind === 'log' || item.kind === 'text') && !!item.path;
              return (
                <ListItem key={key} className="space-y-1">
                  <div className="flex h-7 min-w-0 items-center gap-2">
                    <Text tone="muted" className="flex shrink-0">
                      <Icon className="size-3.5" aria-hidden="true" />
                    </Text>
                    <span
                      className="min-w-0 flex-1 truncate"
                      title={item.label}
                    >
                      {local(item.label)}
                    </span>
                    {item.rule && (
                      <Text mono size="2xs" tone="muted">
                        {item.rule}
                      </Text>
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
                    <HelperText
                      breakAnywhere
                      className="flex items-center gap-1.5 pl-6"
                    >
                      <ExternalLink
                        className="size-3 shrink-0"
                        aria-hidden="true"
                      />
                      <Text mono>{item.url}</Text>
                    </HelperText>
                  )}
                  {evidenceNote(item) && (
                    <HelperText
                      breakAnywhere
                      className="pl-6 whitespace-pre-wrap"
                    >
                      {local(evidenceNote(item))}
                    </HelperText>
                  )}
                  {item.path && !previewable && (
                    <HelperText breakAnywhere className="pl-6">
                      <Text mono>{item.path}</Text>
                    </HelperText>
                  )}
                  {previews[key] && <EvidencePreview state={previews[key]} />}
                </ListItem>
              );
            })}
          </List>
        </section>
      )}
      {result?.cost.usd != null && (
        <HelperText>
          {[
            result.cost.provider,
            `$${result.cost.usd.toFixed(2)}`,
            result.cost.inputTokens != null
              ? `${result.cost.inputTokens.toLocaleString('en-US')} input tokens`
              : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </HelperText>
      )}
    </Text>
  );
}
