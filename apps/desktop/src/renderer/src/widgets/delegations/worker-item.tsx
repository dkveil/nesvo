import { useId, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import type {
  DecideDelegationInput,
  DecideWorkerPlanInput,
} from '@nesvo/contracts';
import { modelLabel, modeLabel, type Session } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { IconButton } from '@/shared/ui/icon-button';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { ListRow } from '@/shared/ui/list-row';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import { WorkerPlan } from './worker-plan';
import { workerStatus } from './worker-status';
import { ListItem } from '@/shared/ui/list';
import { Text } from '@/shared/ui/text';
import { DecisionActions } from '@/entities/review/decision-actions';

type Delegation = Session['delegations'][number];

type WorkerItemProps = {
  title: string;
  delegation: Delegation | undefined;
  child: Session | undefined;
  current: boolean;
  elapsed: string;
  canDecide: boolean;
  canDecidePlan: boolean;
  deciding: boolean;
  onDecision: (decision: DecideDelegationInput['decision']) => void;
  onPlanDecision: (
    decision: DecideWorkerPlanInput['decision'],
    correction?: string,
  ) => void;
  onOpen: () => void;
  worktreeAction?: ReactNode;
  restartAction?: ReactNode;
};

export function WorkerItem({
  title,
  delegation,
  child,
  current,
  elapsed,
  canDecide,
  canDecidePlan,
  deciding,
  onDecision,
  onPlanDecision,
  onOpen,
  worktreeAction,
  restartAction,
}: WorkerItemProps) {
  const status = workerStatus(delegation, child);
  const pending = current && delegation?.status === 'pending';
  const [toggled, setToggled] = useState<boolean | null>(null);
  const expanded = toggled ?? false;
  const detailsId = useId();
  const finished = !status.attention && status.variant !== 'spinner';
  const result = child?.worktree?.workerResolution;
  const resultLabel =
    result === 'merge'
      ? 'Merged'
      : result === 'discard'
        ? 'Discarded'
        : child?.worktree?.state === 'removed'
          ? 'Worktree removed'
          : status.state;
  return (
    <ListItem
      role="group"
      aria-label={title}
      data-worker-row=""
      id={delegation ? `delegation-${delegation.id}` : undefined}
    >
      <ListRow
        leading={
          <StatusDot tone={status.tone} variant={status.variant} size="md" />
        }
        title={title}
        description={
          pending && delegation?.scope ? delegation.scope : undefined
        }
        trailing={
          <>
            {(status.attention || finished) && (
              <Text
                size="ui"
                tone={
                  status.attention && status.tone !== 'neutral'
                    ? status.tone
                    : undefined
                }
              >
                {resultLabel}
              </Text>
            )}
            {elapsed && (
              <Text size="ui" tabular>
                {elapsed}
              </Text>
            )}
          </>
        }
        aria-expanded={delegation ? expanded : undefined}
        aria-controls={delegation ? detailsId : undefined}
        mainProps={{
          'aria-label': [title, resultLabel, elapsed, delegation && 'details']
            .filter(Boolean)
            .join(', '),
        }}
        onClick={delegation ? () => setToggled(!expanded) : onOpen}
        actionsPlacement="visible"
        actions={
          <>
            {restartAction}
            {worktreeAction}
            {child && (
              <IconButton size={24} label={`Open ${title}`} onClick={onOpen}>
                <ChevronRight />
              </IconButton>
            )}
          </>
        }
      />
      {pending && (
        <DecisionActions
          className="pr-2 pb-2 pl-7"
          status={
            (deciding || !canDecide) && (
              <StatusMessage tone={deciding ? 'loading' : 'info'}>
                {deciding
                  ? 'Sending decision…'
                  : 'This proposal is inactive. Check the connection and session status.'}
              </StatusMessage>
            )
          }
        >
          <Button
            type="button"
            size="xs"
            variant="secondary"
            disabled={!canDecide}
            onClick={() => onDecision('accept')}
          >
            Approve worker
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={!canDecide}
            onClick={() => onDecision('decline')}
          >
            Decline
          </Button>
        </DecisionActions>
      )}
      {current && delegation?.status === 'plan-ready' && (
        <div className="pr-2 pb-2 pl-7">
          <WorkerPlan
            key={delegation.planRound}
            plan={delegation.plan ?? ''}
            round={delegation.planRound}
            canDecide={canDecidePlan}
            deciding={deciding}
            onDecision={onPlanDecision}
          />
        </div>
      )}
      {delegation && (
        <Text
          as="div"
          size="xs"
          id={detailsId}
          hidden={!expanded}
          className="space-y-2 pr-2 pb-2 pl-7"
        >
          <Text
            as="p"
            size="xs"
            tone="muted"
            relaxed
            breakAnywhere
            className="whitespace-pre-wrap"
          >
            {delegation.task}
          </Text>
          <KeyValueList
            entries={[
              {
                key: 'scope',
                label: 'Scope',
                value: (
                  <span className="whitespace-pre-wrap">
                    {delegation.scope}
                  </span>
                ),
              },
              {
                key: 'directory',
                label: 'Directory',
                value: delegation.directory,
              },
              {
                key: 'runtime',
                label: 'Runs with',
                value: [
                  delegation.provider,
                  modelLabel(delegation.model),
                  modeLabel(delegation.provider, delegation.mode),
                  ...(delegation.planFirst ? ['Plan first'] : []),
                ].join(' · '),
              },
            ]}
          />
          {delegation.error &&
            child?.interruption?.reason !== 'host-restart' && (
              <StatusMessage tone="error" className="whitespace-pre-wrap">
                {child?.interruption?.reason === 'provider-disconnected'
                  ? 'The provider disconnected before confirming this worker’s result.'
                  : delegation.error}
              </StatusMessage>
            )}
        </Text>
      )}
    </ListItem>
  );
}
