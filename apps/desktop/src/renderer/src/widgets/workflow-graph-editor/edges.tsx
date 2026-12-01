import { Panel, Toolbar } from '@/shared/ui/panel';
import { Text } from '@/shared/ui/text';
import type { CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { Plus, Trash2 } from 'lucide-react';
import { GraphInteractionRegion } from '@/shared/ui/graph';
import { IconButton } from '@/shared/ui/icon-button';
import {
  NODE_HEIGHT_PX,
  NODE_WIDTH_PX,
  edgeTones,
  edgeWhenLabels,
  toneColor,
  type EdgeCondition,
} from '@/entities/workflow-graph';

export type ConditionEdgeData = {
  when: EdgeCondition;
  predicate?: string | undefined;
  hovered?: boolean;
  onHover?: (hovering: boolean) => void;
  onInsert?: (event: ReactMouseEvent) => void;
  onDelete?: () => void;
};
export type ConditionEdge = Edge<ConditionEdgeData, 'condition'>;

export function ConditionEdgeView({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
  markerEnd,
}: EdgeProps<ConditionEdge>) {
  const when = data?.when ?? 'success';
  const hovered = data?.hovered ?? false;
  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });
  const color = selected ? 'var(--foreground)' : toneColor[edgeTones[when]];
  const active = hovered || selected;
  const labelTop =
    data?.predicate &&
    Math.abs(targetX - sourceX) < NODE_WIDTH_PX &&
    Math.abs(targetY - sourceY) < NODE_HEIGHT_PX / 2
      ? Math.min(sourceY, targetY) - NODE_HEIGHT_PX / 2 - 14
      : labelY;
  return (
    <>
      <BaseEdge
        id={id}
        data-editor-edge={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={20}
        strokeDasharray={when === 'any' ? '6 4' : undefined}
        style={
          {
            '--xy-edge-stroke': color,
            '--xy-edge-stroke-selected': color,
            '--xy-edge-stroke-width': active ? 2 : 1.5,
          } as CSSProperties
        }
      />
      <EdgeLabelRenderer>
        <div
          className="absolute top-0 left-0 flex flex-col items-center gap-1"
          style={{
            transform: `translate(${labelX}px, ${labelTop}px) translate(-50%, -50%)`,
          }}
          onMouseEnter={() => data?.onHover?.(true)}
          onMouseLeave={() => data?.onHover?.(false)}
        >
          {active && data?.onInsert && (
            <GraphInteractionRegion asChild>
              <Toolbar
                surface="floating"
                label={`Connection ${id}`}
                data-editor-edge-actions={id}
                className="pointer-events-auto min-h-0 p-0.5"
              >
                <IconButton
                  size={24}
                  shape="round"
                  data-edge-insert={id}
                  label={`Insert a step into ${id}`}
                  onClick={event => {
                    event.stopPropagation();
                    data.onInsert?.(event);
                  }}
                >
                  <Plus aria-hidden="true" />
                </IconButton>
                <IconButton
                  size={24}
                  shape="round"
                  tone="danger"
                  data-edge-delete={id}
                  label={`Remove connection ${id}`}
                  onClick={event => {
                    event.stopPropagation();
                    data.onDelete?.();
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </IconButton>
              </Toolbar>
            </GraphInteractionRegion>
          )}
          {(when !== 'success' || data?.predicate) && (
            <Panel
              surface="raised"
              data-editor-edge-label={id}
              className="pointer-events-none w-max max-w-56 px-1.5 py-0 text-center"
            >
              <Text
                size="2xs"
                tone={
                  selected ? 'default' : when === 'failure' ? 'error' : 'muted'
                }
                weight="medium"
                breakAnywhere
              >
                {data?.predicate
                  ? `When ${data.predicate}`
                  : edgeWhenLabels[when]}
              </Text>
            </Panel>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
