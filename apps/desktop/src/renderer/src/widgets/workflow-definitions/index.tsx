import { Heading } from '@/shared/ui/heading';
import { Spinner } from '@/shared/ui/spinner';
import { Separator } from '@/shared/ui/separator';
import { ListItem, List } from '@/shared/ui/list';
import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { ListGroup } from '@/shared/ui/list-group';
import { PathInput } from '@/shared/ui/path-input';
import { useEffect, useRef, useState } from 'react';
import type { Computer, DefinitionScope, WorkflowsApi } from '@nesvo/contracts';
import { Plus, RefreshCw, Share2, SquarePen, Workflow } from 'lucide-react';
import { StatusIcon } from '@/entities/status';
import {
  phaseLabels,
  phaseOrder,
  type DefinitionCatalog,
  type DefinitionIssue,
  type ResolvedWorkflow,
  type ResolvedStep,
} from '@/entities/workflow';
import { errorDetail } from '@/entities/session';
import { Disclosure } from '@/shared/ui/disclosure';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { DisabledHint } from '@/shared/ui/disabled-hint';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageColumn } from '@/shared/ui/page-column';
import { Field } from '@/shared/ui/field';
import { IconButton } from '@/shared/ui/icon-button';
import { ListRow } from '@/shared/ui/list-row';
import { SectionLabel } from '@/shared/ui/section-label';
import { computerOptions } from '@/entities/computer/computer-options';
import { StatusMessage } from '@/shared/ui/status-message';
import { SelectField } from '@/shared/ui/select-field';
import { Hint } from '@/shared/ui/tooltip';
import { AddedByAssistantBadge } from '@/widgets/workflow-assistant/added-by-assistant-badge';

export type EditorDraft = {
  name: string;
  description: string;
  body: string;
  scope: DefinitionScope;
};

export type EditorTarget = {
  hostId: string;
  directory: string;
  workflowName: string | null;
  catalog: DefinitionCatalog;
  draft?: EditorDraft;
};

type Props = {
  computers: Computer[];
  hostId: string;
  directory: string;
  api: Pick<WorkflowsApi, 'listDefinitions'>;
  onEdit?: (target: EditorTarget) => void;
  onFlows: () => void;
  onCreate?: (source: { hostId: string; directory: string }) => void;
  onShare?: (target: {
    hostId: string;
    directory: string;
    workflowName: string;
  }) => void;
  refreshToken?: number;
  highlighted?: string[];
  onSourceChange?: (source: { hostId: string; directory: string }) => void;
};

type CatalogState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; catalog: DefinitionCatalog };

const scopeLabels = { global: 'Global', project: 'Project' } as const;

const fileName = (path: string) => path.split(/[\\/]/).at(-1) ?? path;

const normalized = (path: string) => path.replace(/\\/g, '/').toLowerCase();

const issueScope = (catalog: DefinitionCatalog, issue: DefinitionIssue) => {
  const path = normalized(issue.path);
  if (
    catalog.roots.project &&
    path.startsWith(normalized(catalog.roots.project))
  )
    return 'Project';
  if (catalog.roots.global && path.startsWith(normalized(catalog.roots.global)))
    return 'Global';
  return 'Project';
};

const phaseCounts = (workflow: ResolvedWorkflow) =>
  phaseOrder
    .map(phase => ({
      phase,
      count: workflow.steps.filter(step => step.phase === phase).length,
    }))
    .filter(item => item.count > 0)
    .map(item => `${phaseLabels[item.phase]} ${item.count}`)
    .join(' · ');

const workflowIssueCount = (
  catalog: DefinitionCatalog,
  workflow: ResolvedWorkflow,
) => {
  const paths = new Set(
    [workflow.source.path, ...workflow.steps.map(step => step.source.path)].map(
      normalized,
    ),
  );
  return catalog.issues.filter(issue => paths.has(normalized(issue.path)))
    .length;
};

const stepMeta = (step: ResolvedStep) =>
  [
    step.type[0]!.toUpperCase() + step.type.slice(1),
    step.skill ? `Skill ${step.skill}` : '',
    `Timeout ${step.timeout}`,
    step.retries ? `Retries ${step.retries}` : '',
    step.on_fail === 'fix' ? 'Sends failures back for a fix' : '',
    step.needs.length ? `Needs ${step.needs.join(', ')}` : '',
    scopeLabels[step.source.scope],
  ]
    .filter(Boolean)
    .join(' · ');

function DefinitionStep({
  step,
  index,
}: {
  step: ResolvedStep;
  index: number;
}) {
  const [open, setOpen] = useState(false);
  const details = !!step.body.trim() || step.notes.length > 0;
  const meta = stepMeta(step);
  const title = (
    <span className="flex min-w-0 items-center gap-2.5">
      <Text weight="medium" className="shrink-0">
        {step.name}
      </Text>
      <Text
        size="2xs"
        tone="muted"
        className="min-w-0 flex-1 truncate text-right"
      >
        {meta}
      </Text>
    </span>
  );
  const leading = (
    <Text size="2xs" tabular className="w-4 text-center">
      {index + 1}
    </Text>
  );
  return (
    <ListItem data-definition-step={step.name}>
      {details ? (
        <ListRow
          leading={leading}
          title={title}
          disclosure={open ? 'open' : 'closed'}
          onClick={() => setOpen(value => !value)}
          mainProps={{ title: meta }}
        />
      ) : (
        <ListRow leading={leading} title={title} />
      )}
      {open && (
        <div className="space-y-1.5 pt-1 pr-2 pb-2 pl-8">
          {step.body.trim() && (
            <CodeBlock
              code={step.body.trim()}
              wrap
              maxHeightClassName="max-h-40"
            />
          )}
          {step.notes.map(note => (
            <HelperText key={note}>{note}</HelperText>
          ))}
        </div>
      )}
    </ListItem>
  );
}

function WorkflowDetail({ workflow }: { workflow: ResolvedWorkflow }) {
  const phases = phaseOrder
    .map(phase => ({
      phase,
      steps: workflow.steps
        .map((step, index) => ({ step, index }))
        .filter(item => item.step.phase === phase),
    }))
    .filter(group => group.steps.length > 0);
  return (
    <ListGroup
      as="section"
      aria-label={`${workflow.name} steps`}
      className="min-w-0"
    >
      <div className="space-y-0.5 px-3 py-3">
        <Heading as="h3" level="section">
          {workflow.name}
        </Heading>
        {workflow.description && (
          <HelperText>{workflow.description}</HelperText>
        )}
        <Disclosure
          mode="native"
          title={`${scopeLabels[workflow.source.scope]} definition`}
          triggerTone="muted"
        >
          <HelperText className="break-all">{workflow.source.path}</HelperText>
        </Disclosure>
        {workflow.notes.map(note => (
          <HelperText key={note}>{note}</HelperText>
        ))}
      </div>
      {phases.map(group => (
        <div key={group.phase} className="p-1">
          <SectionLabel inset as="h4" count={group.steps.length}>
            {phaseLabels[group.phase]}
          </SectionLabel>
          <List ordered className="space-y-px">
            {group.steps.map(({ step, index }) => (
              <DefinitionStep key={step.name} step={step} index={index} />
            ))}
          </List>
        </div>
      ))}
    </ListGroup>
  );
}

export default function WorkflowDefinitions({
  computers,
  hostId: initialHostId,
  directory: initialDirectory,
  api,
  onEdit,
  onFlows,
  onCreate,
  onShare,
  refreshToken = 0,
  highlighted = [],
  onSourceChange,
}: Props) {
  const [hostId, setHostId] = useState(initialHostId);
  const [directory, setDirectory] = useState(initialDirectory);
  const initialConnected =
    computers.find(item => item.id === initialHostId)?.status === 'connected';
  const [state, setState] = useState<CatalogState>(
    initialConnected ? { status: 'loading' } : { status: 'idle' },
  );
  const [selectedName, setSelectedName] = useState('');
  const [reviewed, setReviewed] = useState<string[]>([]);
  const request = useRef(0);
  const computer = computers.find(item => item.id === hostId);
  const connected = computer?.status === 'connected';
  const load = (targetHost: string, targetDirectory: string) => {
    onSourceChange?.({ hostId: targetHost, directory: targetDirectory.trim() });
    const current = ++request.current;
    if (
      computers.find(item => item.id === targetHost)?.status !== 'connected'
    ) {
      setState({ status: 'idle' });
      return;
    }
    setState({ status: 'loading' });
    api.listDefinitions(targetHost, { directory: targetDirectory.trim() }).then(
      catalog => {
        if (current === request.current)
          setState({ status: 'loaded', catalog });
      },
      failure => {
        if (current === request.current)
          setState({
            status: 'error',
            message: `Could not read workflows. ${errorDetail(failure)}`,
          });
      },
    );
  };
  const initial = useRef({
    hostId: initialHostId,
    directory: initialDirectory,
    connected: initialConnected,
  });
  useEffect(() => {
    if (!initial.current.connected) return;
    const current = ++request.current;
    api
      .listDefinitions(initial.current.hostId, {
        directory: initial.current.directory.trim(),
      })
      .then(
        catalog => {
          if (current === request.current)
            setState({ status: 'loaded', catalog });
        },
        failure => {
          if (current === request.current)
            setState({
              status: 'error',
              message: `Could not read workflows. ${errorDetail(failure)}`,
            });
        },
      );
  }, [api]);
  const seenToken = useRef(refreshToken);
  useEffect(() => {
    if (seenToken.current === refreshToken) return;
    seenToken.current = refreshToken;
    load(hostId, directory);
  });
  const catalog = state.status === 'loaded' ? state.catalog : null;
  const selected =
    catalog?.workflows.find(workflow => workflow.name === selectedName) ??
    catalog?.workflows[0];
  return (
    <section
      aria-label="Workflows"
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
    >
      <PageColumn className="space-y-4 py-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 px-2">
          <Text size="xs" tone="muted" tabular>
            {!catalog
              ? 'Workflows are read from the files on the chosen computer'
              : catalog.workflows.length === 0
                ? 'No workflows'
                : `${catalog.workflows.length} ${catalog.workflows.length === 1 ? 'workflow' : 'workflows'} · ${catalog.steps.length} ${catalog.steps.length === 1 ? 'step' : 'steps'}${catalog.issues.length ? ` · ${catalog.issues.length} ${catalog.issues.length === 1 ? 'issue' : 'issues'}` : ''}`}
          </Text>
          <div className="flex items-center gap-1">
            <Button variant="ghost" onClick={onFlows}>
              <Workflow />
              Flows
            </Button>
            {onCreate && (
              <DisabledHint
                reason={
                  connected ? '' : 'Connect the computer to create a workflow.'
                }
              >
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!connected}
                  onClick={() => onCreate({ hostId, directory })}
                >
                  <Plus />
                  New workflow
                </Button>
              </DisabledHint>
            )}
          </div>
        </div>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={event => {
            event.preventDefault();
            load(hostId, directory);
          }}
        >
          <Field id="workflows-computer" label="Computer">
            <SelectField
              options={computerOptions(computers)}
              value={hostId}
              fullWidth={false}
              onValueChange={value => {
                setHostId(value);
                load(value, directory);
              }}
              id="workflows-computer"
              size="md"
              className="w-44"
            />
          </Field>
          <Field
            id="workflows-directory"
            label="Project folder"
            className="min-w-48 flex-1"
          >
            <PathInput
              size="md"
              id="workflows-directory"
              placeholder="Absolute path, or blank for global definitions"
              value={directory}
              maxLength={4096}
              onChange={event => setDirectory(event.target.value)}
            />
          </Field>
          <Button
            type="submit"
            variant="outline"
            size="md"
            disabled={!connected || state.status === 'loading'}
          >
            {state.status === 'loading' ? <Spinner /> : <RefreshCw />}
            Read
          </Button>
        </form>
        {!connected && (
          <HelperText>
            {computer?.name ?? 'This computer'} is offline. Connect it to read
            its workflows.
          </HelperText>
        )}
        {state.status === 'loading' && (
          <StatusMessage tone="loading">Reading workflows…</StatusMessage>
        )}
        {state.status === 'error' && (
          <StatusMessage tone="error">{state.message}</StatusMessage>
        )}
        {catalog && (
          <>
            <Disclosure
              mode="native"
              title="Workflow locations"
              triggerTone="muted"
            >
              <Text
                as="div"
                size="xs"
                tone="muted"
                className="space-y-1 break-all"
              >
                {catalog.roots.global && <p>Global · {catalog.roots.global}</p>}
                {catalog.roots.project && (
                  <p>Project · {catalog.roots.project}</p>
                )}
              </Text>
            </Disclosure>
            <div className="flex flex-col gap-4 md:flex-row">
              <ListGroup
                aria-label="Workflow definitions"
                className="h-fit min-w-0 shrink-0 md:w-72"
              >
                {catalog.workflows.map(workflow => {
                  const count = workflowIssueCount(catalog, workflow);
                  const active = selected?.name === workflow.name;
                  return (
                    <ListItem key={workflow.name}>
                      <ListRow
                        data-definition={workflow.name}
                        selected={active}
                        leading={<Workflow aria-hidden="true" />}
                        title={
                          <span className="flex min-w-0 items-center gap-2">
                            <Text weight="medium" className="truncate">
                              {workflow.name}
                            </Text>
                            {highlighted.includes(workflow.name) &&
                              !reviewed.includes(workflow.name) && (
                                <AddedByAssistantBadge />
                              )}
                          </span>
                        }
                        trailing={
                          <>
                            {count > 0 && (
                              <Text tone="warning">
                                {count} {count === 1 ? 'issue' : 'issues'}
                              </Text>
                            )}
                            <span>
                              {workflow.steps.length}{' '}
                              {workflow.steps.length === 1 ? 'step' : 'steps'}
                            </span>
                          </>
                        }
                        actions={
                          <>
                            {onShare && (
                              <IconButton
                                size={24}
                                label={`Share ${workflow.name}`}
                                onClick={() =>
                                  onShare({
                                    hostId,
                                    directory,
                                    workflowName: workflow.name,
                                  })
                                }
                              >
                                <Share2 />
                              </IconButton>
                            )}
                            {onEdit && (
                              <IconButton
                                size={24}
                                label={`Edit ${workflow.name}`}
                                onClick={() =>
                                  onEdit({
                                    hostId,
                                    directory,
                                    workflowName: workflow.name,
                                    catalog,
                                  })
                                }
                              >
                                <SquarePen />
                              </IconButton>
                            )}
                          </>
                        }
                        onClick={() => {
                          setSelectedName(workflow.name);
                          setReviewed(current =>
                            current.includes(workflow.name)
                              ? current
                              : [...current, workflow.name],
                          );
                        }}
                        mainProps={{
                          'aria-pressed': active,
                          'aria-current': undefined,
                          title:
                            [workflow.description, phaseCounts(workflow)]
                              .filter(Boolean)
                              .join(' · ') || undefined,
                        }}
                      />
                    </ListItem>
                  );
                })}
                {catalog.workflows.length === 0 && (
                  <ListItem className="px-2 py-1.5">
                    <HelperText>
                      No valid workflows in this folder or the global folder.
                    </HelperText>
                  </ListItem>
                )}
              </ListGroup>
              {selected ? (
                <div className="min-w-0 flex-1">
                  <WorkflowDetail workflow={selected} />
                  <Separator />
                </div>
              ) : (
                <EmptyState
                  icon={Workflow}
                  title="No workflows yet"
                  description="A workflow is a graph of checks, agents, approvals and actions that runs on a task. Build one in the graph editor."
                  className="min-h-64"
                  action={
                    onCreate && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!connected}
                        onClick={() => onCreate({ hostId, directory })}
                      >
                        New workflow
                      </Button>
                    )
                  }
                />
              )}
            </div>
            {catalog.issues.length > 0 && (
              <section aria-label="Validation issues" className="space-y-1">
                <SectionLabel inset>
                  {catalog.issues.length} validation{' '}
                  {catalog.issues.length === 1 ? 'issue' : 'issues'}
                </SectionLabel>
                <ListGroup variant="bordered" className="p-1">
                  {catalog.issues.map((issue, index) => {
                    const error = issue.severity === 'error';
                    return (
                      <ListItem
                        key={index}
                        className="flex min-h-7 min-w-0 items-start gap-2 px-2 py-1"
                      >
                        <StatusIcon
                          status={error ? 'error' : 'warning'}
                          label={error ? 'Error' : 'Warning'}
                          className="mt-1"
                        />
                        <Text
                          size="xs"
                          relaxed
                          breakAnywhere
                          className="min-w-0 flex-1"
                        >
                          {issue.message}
                        </Text>
                        <Hint label={issue.path}>
                          <Text
                            mono
                            size="2xs"
                            relaxed
                            tone="muted"
                            className="max-w-48 shrink-0 truncate"
                          >
                            {issueScope(catalog, issue)} ·{' '}
                            {fileName(issue.path)}
                            {issue.line ? `:${issue.line}` : ''}
                          </Text>
                        </Hint>
                      </ListItem>
                    );
                  })}
                </ListGroup>
              </section>
            )}
          </>
        )}
      </PageColumn>
    </section>
  );
}
