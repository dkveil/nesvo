import { useRef, useState } from 'react';
import { errorDetail, type Session } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';
import type { DecideChildSteering } from './session-mode-host';
import { DecisionActions } from '@/entities/review/decision-actions';

export type SteeringRequest = NonNullable<Session['steeringRequests']>[number];

export type SteeringDecisionActionsProps = {
  child: Session;
  request: SteeringRequest;
  enabled: boolean;
  onDecide: DecideChildSteering;
};

export function SteeringDecisionActions({
  child,
  request,
  enabled,
  onDecide,
}: SteeringDecisionActionsProps) {
  const attempts = useRef(new Map<'accept' | 'decline', string>());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const decide = async (decision: 'accept' | 'decline') => {
    const actionId = attempts.current.get(decision) ?? crypto.randomUUID();
    attempts.current.set(decision, actionId);
    setPending(true);
    setError('');
    try {
      await onDecide(
        {
          sessionId: child.id,
          expectedRunId: request.runId,
          requestId: request.id,
          actionId,
          decision,
        },
        child.hostId,
      );
    } catch (failure) {
      setError(errorDetail(failure));
    } finally {
      setPending(false);
    }
  };
  return (
    <DecisionActions
      inline
      status={error && <StatusMessage tone="error">{error}</StatusMessage>}
    >
      <Button
        size="xs"
        disabled={!enabled || pending}
        onClick={() => void decide('accept')}
      >
        Send feedback
      </Button>
      <Button
        size="xs"
        variant="ghost"
        disabled={!enabled || pending}
        onClick={() => void decide('decline')}
      >
        Decline
      </Button>
    </DecisionActions>
  );
}
