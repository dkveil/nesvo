import { Panel, Toolbar } from '@/shared/ui/panel';
import { Text } from '@/shared/ui/text';
import {
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  Handle,
  NodeToolbar,
  Position,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { Copy, Plus, Trash2, Zap } from 'lucide-react';
import type { StepType } from '@nesvo/contracts';
import {
  stepStateLabels,
  stepStateTones,
  type StepDisplayState,
} from '@/entities/workflow';
import { StepStateIcon } from '@/entities/workflow/step-state-icon';
import {
  isDraftStep,
  NODE_HEIGHT_PX,
  NODE_WIDTH_PX,
  phaseTones,
  START_NODE_WIDTH_PX,
  stepTypeLabels,
  type EdgeCondition,
  type EditorNode,
  type NodeIssue,
} from '@/entities/workflow-graph';
import { StatusIcon } from '@/entities/status';
import { AddTile } from '@/shared/ui/add-tile';
import { Badge } from '@/shared/ui/badge';
import { IconButton } from '@/shared/ui/icon-button';
import { StatusDot } from '@/shared/ui/status-dot';
import { AddedByAssistantBadge } from '@/widgets/workflow-assistant/added-by-assistant-badge';
import { HOVER_LINGER_MS } from './canvas-types';
import { StepGlyph } from './step-glyph';

export type RunBadge = { state: StepDisplayState; attempts: number };

export type StepNodeData = {
  editor: EditorNode;
  issues: NodeIssue[];
  run: RunBadge | null;
  addedByAssistant: boolean;
  freeSuccess: boolean;
  freeFailure: boolean;
  onAdd?: (when: EdgeCondition, event: ReactMouseEvent) => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  summary?: string;
  width?: number;
};
export type StepNode = Node<StepNodeData, 'step'>;

export type StartNodeData = {
  workflowName: string;
  automations: number;
  onAdd: (event: ReactMouseEvent) => void;
};
export type StartNode = Node<StartNodeData, 'start'>;

export type PlaceholderNodeData = { onAdd: (event: ReactMouseEvent) => void };
export type PlaceholderNode = Node<PlaceholderNodeData, 'placeholder'>;

export type EditorCanvasNode = StepNode | StartNode | PlaceholderNode;

const stepNodeSize = { width: NODE_WIDTH_PX, height: NODE_HEIGHT_PX };

const startNodeSize = { width: START_NODE_WIDTH_PX, height: NODE_HEIGHT_PX };

const stepDetail = (step: EditorNode['step']) => {
  if (step.type === 'human') return 'Waits for your decision';
  if (step.type === 'agent')
    return step.skill
      ? `Skill ${step.skill}`
      : step.runs_in === 'new'
        ? 'Agent, own session'
        : 'Agent';
  if (step.type !== 'command' && step.type !== 'action')
    return stepTypeLabels[step.type];
  const line = step.body
    .split('\n')
    .map(item => item.trim())
    .find(item => item && !item.startsWith('#'));
  if (line) return line;
  return step.type === 'action' ? 'Action' : 'Command';
};

const useLinger = () => {
  const [hovered, setHovered] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enter = () => {
    if (timer.current) clearTimeout(timer.current);
    setHovered(true);
  };
  const leave = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setHovered(false), HOVER_LINGER_MS);
  };
  return { hovered, enter, leave };
};

function AddButton({
  id,
  when,
  top,
  hidden,
  onClick,
}: {
  id: string;
  when: EdgeCondition;
  top: number;
  hidden?: boolean;
  onClick: (event: ReactMouseEvent) => void;
}) {
  return (
    <IconButton
      size={20}
      shape="round"
      hidden={hidden}
      tone={when === 'failure' ? 'danger' : 'default'}
      data-node-add={id}
      data-node-add-when={when}
      label={
        when === 'failure'
          ? `Add a step after ${id} fails`
          : `Add a step after ${id}`
      }
      surface="floating"
      className="nodrag nopan absolute top-0 right-0"
      style={{
        transform: 'translate(calc(100% + 12px), calc(' + top + 'px - 50%))',
      }}
      onPointerDown={event => event.stopPropagation()}
      onClick={event => {
        event.stopPropagation();
        onClick(event);
      }}
    >
      <Plus aria-hidden="true" />
    </IconButton>
  );
}

const typeTileTone: Record<StepType, 'default' | 'info' | 'warning' | 'error'> =
  {
    command: 'default',
    agent: 'info',
    human: 'warning',
    action: 'error',
    'external-task': 'info',
    'wait-ci': 'info',
    until: 'info',
    probe: 'info',
    check: 'info',
    session: 'info',
    'fan-out': 'info',
  };

export function StepNodeView({
  data,
  selected,
}: Pick<NodeProps<StepNode>, 'data' | 'selected'>) {
  const { editor, issues, run, freeSuccess, freeFailure, addedByAssistant } =
    data;
  const step = editor.step;
  const { hovered, enter, leave } = useLinger();
  const errors = issues.filter(issue => issue.severity === 'error').length;
  const warnings = issues.length - errors;
  const tone = run ? stepStateTones[run.state] : phaseTones[step.phase];
  const routesFailure = step.type !== 'human';
  const editable = !!data.onAdd;
  const subtitle = data.summary ?? stepDetail(step);
  return (
    <>
      {editable && (
        <NodeToolbar
          isVisible={hovered || selected}
          position={Position.Top}
          offset={6}
          align="end"
          className="nodrag nopan"
        >
          <Toolbar
            surface="floating"
            label={`Actions for ${step.name}`}
            onMouseEnter={enter}
            onMouseLeave={leave}
            className="min-h-0 gap-0.5 p-0.5"
          >
            <IconButton
              size={24}
              data-node-duplicate={editor.id}
              label={`Duplicate ${step.name}`}
              shortcut="Ctrl D"
              onClick={event => {
                event.stopPropagation();
                data.onDuplicate?.();
              }}
            >
              <Copy aria-hidden="true" />
            </IconButton>
            <IconButton
              size={24}
              tone="danger"
              data-node-delete={editor.id}
              label={`Remove ${step.name} from the workflow`}
              shortcut="Delete"
              onClick={event => {
                event.stopPropagation();
                data.onDelete?.();
              }}
            >
              <Trash2 aria-hidden="true" />
            </IconButton>
          </Toolbar>
        </NodeToolbar>
      )}
      <Panel
        surface="raised"
        data-editor-node={editor.id}
        data-run-state={run?.state ?? undefined}
        onMouseEnter={enter}
        onMouseLeave={leave}
        title={
          run
            ? `${step.name} · ${stepStateLabels[run.state]}`
            : issues.map(issue => issue.message).join('\n') || undefined
        }
        style={{ ...stepNodeSize, width: data.width ?? stepNodeSize.width }}
        className="relative block px-3 py-0 text-left"
      >
        <div className="min-w-0 flex-1 self-start pt-1.5">
          <div className="flex h-6 items-center gap-2">
            <Text
              data-node-glyph
              tone={typeTileTone[step.type]}
              className="flex size-5 shrink-0 items-center justify-center"
            >
              <StepGlyph type={step.type} className="size-4.5" />
            </Text>
            <Text
              data-node-title
              size="ui"
              weight="medium"
              tone={selected ? 'info' : undefined}
              className="min-w-0 truncate"
            >
              {step.name}
            </Text>
            {isDraftStep(step) && (
              <Badge appearance="outline" size="xs">
                New
              </Badge>
            )}
            {addedByAssistant && !isDraftStep(step) && (
              <AddedByAssistantBadge />
            )}
            <div
              data-node-status
              className="ml-auto flex shrink-0 items-center"
            >
              {run ? (
                <Text
                  size="2xs"
                  tabular
                  className="flex items-center gap-1"
                  aria-label={`${stepStateLabels[run.state]}${run.attempts > 1 ? `, attempt ${run.attempts}` : ''}`}
                >
                  {run.attempts > 1 && (
                    <Text tone="muted">×{run.attempts}</Text>
                  )}
                  <StepStateIcon state={run.state} className="size-4" />
                </Text>
              ) : errors > 0 || warnings > 0 ? (
                <Text size="2xs" tabular className="flex items-center gap-1.5">
                  {errors > 0 && (
                    <Text
                      role="img"
                      aria-label={`${errors} ${errors === 1 ? 'error' : 'errors'}`}
                      tone="error"
                      className="inline-flex items-center gap-0.5"
                    >
                      <StatusIcon status="error" />
                      {errors}
                    </Text>
                  )}
                  {warnings > 0 && (
                    <Text
                      role="img"
                      aria-label={`${warnings} ${warnings === 1 ? 'warning' : 'warnings'}`}
                      tone="warning"
                      className="inline-flex items-center gap-0.5"
                    >
                      <StatusIcon status="warning" />
                      {warnings}
                    </Text>
                  )}
                </Text>
              ) : (
                <StatusDot size="md" tone={tone} />
              )}
            </div>
          </div>
          <Text
            as="div"
            size={editable ? '2xs' : 'xs'}
            tone="muted"
            breakAnywhere
            className="line-clamp-2 pl-7"
          >
            {subtitle}
          </Text>
        </div>
        <Handle
          id="in"
          type="target"
          position={Position.Left}
          aria-label={`Connect into ${step.name}`}
          className="flex size-2.5 items-center justify-center"
          style={
            { '--xy-handle-background-color': 'transparent' } as CSSProperties
          }
        >
          <StatusDot size="md" className="pointer-events-none" />
        </Handle>
        <Handle
          id="success"
          type="source"
          position={Position.Right}
          aria-label={`Connect from ${step.name}`}
          className="flex size-2.5 items-center justify-center"
          style={
            {
              top: routesFailure ? '40%' : undefined,
              '--xy-handle-background-color': 'transparent',
            } as CSSProperties
          }
        >
          <StatusDot size="md" className="pointer-events-none" />
        </Handle>
        {routesFailure && (
          <Handle
            id="failure"
            type="source"
            position={Position.Right}
            aria-label={`Connect from ${step.name} on failure`}
            title="On failure"
            className="flex size-2.5 items-center justify-center"
            style={
              {
                top: '76%',
                '--xy-handle-background-color': 'transparent',
              } as CSSProperties
            }
          >
            <StatusDot size="md" tone="error" className="pointer-events-none" />
          </Handle>
        )}
        {editable && routesFailure && (
          <Text
            aria-hidden="true"
            size="2xs"
            tone="error"
            className={
              hovered || selected || !freeFailure
                ? 'pointer-events-none absolute top-0 right-0'
                : 'hidden'
            }
            style={{
              transform: `translate(calc(100% + ${freeFailure && (hovered || selected) ? 37 : 9}px), calc(${NODE_HEIGHT_PX * 0.76}px - 50%))`,
            }}
          >
            fail
          </Text>
        )}
        {editable && freeSuccess && (
          <AddButton
            id={editor.id}
            when="success"
            top={NODE_HEIGHT_PX * (routesFailure ? 0.4 : 0.5)}
            onClick={event => data.onAdd?.('success', event)}
          />
        )}
        {editable && routesFailure && freeFailure && (
          <AddButton
            id={editor.id}
            when="failure"
            hidden={!hovered && !selected}
            top={NODE_HEIGHT_PX * 0.76}
            onClick={event => data.onAdd?.('failure', event)}
          />
        )}
      </Panel>
    </>
  );
}

export function StartNodeView({ data, selected }: NodeProps<StartNode>) {
  const triggers =
    data.automations === 0
      ? 'Run manually'
      : `Manual run · ${data.automations} ${data.automations === 1 ? 'automation' : 'automations'}`;
  return (
    <Panel
      surface="raised"
      data-editor-start
      style={startNodeSize}
      className="relative block px-3 py-0 text-left"
    >
      <div className="min-w-0 flex-1 self-start pt-1.5">
        <div className="flex h-6 items-center gap-2">
          <Text
            data-node-glyph
            tone="info"
            className="flex size-5 shrink-0 items-center justify-center"
          >
            <Zap aria-hidden="true" className="size-4.5" />
          </Text>
          <Text
            data-node-title
            size="ui"
            weight="medium"
            tone={selected ? 'info' : undefined}
          >
            Start
          </Text>
        </div>
        <Text size="2xs" tone="muted" as="div" className="truncate pl-7">
          {triggers}
        </Text>
      </div>
      <Handle
        id="success"
        type="source"
        position={Position.Right}
        isConnectable={false}
        aria-label="Workflow start"
        className="flex size-2.5 items-center justify-center"
        style={
          { '--xy-handle-background-color': 'transparent' } as CSSProperties
        }
      >
        <StatusDot size="md" tone="info" className="pointer-events-none" />
      </Handle>
      <AddButton
        id="__start"
        when="success"
        top={NODE_HEIGHT_PX / 2}
        onClick={data.onAdd}
      />
    </Panel>
  );
}

export function PlaceholderNodeView({ data }: NodeProps<PlaceholderNode>) {
  return (
    <AddTile
      data-add-first
      onClick={data.onAdd}
      style={stepNodeSize}
      title="Add first step"
      description="A check, an agent, an approval or an action"
      className="nodrag nopan"
    />
  );
}
