import { useState } from 'react';
import type { DecideWorkerPlanInput } from '@nesvo/contracts';
import { Button } from '@/shared/ui/button';
import { StatusMessage } from '@/shared/ui/status-message';
import { MessageBody } from '@/widgets/conversation/message-body';
import {
  DecisionActions,
  CorrectionForm,
} from '@/entities/review/decision-actions';
import { Separator } from '@/shared/ui/separator';
import { SectionLabel } from '@/shared/ui/section-label';
import { Text } from '@/shared/ui/text';

type Props = {
  plan: string;
  round: number;
  canDecide: boolean;
  deciding: boolean;
  onDecision: (
    decision: DecideWorkerPlanInput['decision'],
    correction?: string,
  ) => void;
};

export function WorkerPlan({
  plan,
  round,
  canDecide,
  deciding,
  onDecision,
}: Props) {
  const [correction, setCorrection] = useState('');
  return (
    <section aria-label="Worker plan" className="space-y-2 py-2">
      <Separator className="mb-2" />
      <SectionLabel as="h3">
        {round > 1 ? `Revised plan ${round}` : 'Proposed plan'}
      </SectionLabel>
      <Text as="div" size="ui">
        <MessageBody body={plan || 'The worker returned an empty plan.'} />
      </Text>
      <DecisionActions
        form={
          <CorrectionForm
            id={`worker-plan-${round}`}
            label="Correction"
            placeholder="Describe what the plan should change"
            submitLabel="Send correction"
            maxLength={4000}
            value={correction}
            disabled={!canDecide}
            onChange={setCorrection}
            onSubmit={text => onDecision('correct', text)}
          />
        }
        status={
          <StatusMessage tone={deciding ? 'loading' : 'info'}>
            {deciding
              ? 'Sending decision…'
              : canDecide
                ? 'Accepting lets the worker continue with the access shown above. A correction asks for a revised plan without changes. Declining ends the worker without changes.'
                : 'This plan is inactive. Check the connection and session status.'}
          </StatusMessage>
        }
      >
        <Button
          type="button"
          disabled={!canDecide}
          onClick={() => onDecision('accept')}
        >
          Accept plan
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={!canDecide}
          onClick={() => onDecision('decline')}
        >
          Decline worker
        </Button>
      </DecisionActions>
    </section>
  );
}
