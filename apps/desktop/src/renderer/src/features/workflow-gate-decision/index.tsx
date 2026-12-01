import { useState } from 'react';
import {
  decideWorkflowGateSchema,
  type HumanDecisionAnswer,
} from '@nesvo/contracts';
import { TypedGateInput } from './typed-gate-input';
import { errorDetail } from '@/entities/session';
import type { WorkflowRun, WorkflowStepRecord } from '@/entities/workflow';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Disclosure } from '@/shared/ui/disclosure';
import { StatusMessage } from '@/shared/ui/status-message';
import { useWorkflowGateHost } from './workflow-gate-host';
import { Text } from '@/shared/ui/text';
import {
  DecisionActions,
  CorrectionForm,
} from '@/entities/review/decision-actions';

type Decision = 'accept' | 'fix' | 'reject';

export function WorkflowGateDecision({
  run,
  step,
  enabled,
  showPreparation = true,
}: {
  run: WorkflowRun;
  step: WorkflowStepRecord;
  enabled: boolean;
  showPreparation?: boolean;
}) {
  const host = useWorkflowGateHost();
  const [editing, setEditing] = useState<'fix' | 'reject' | null>(null);
  const [comment, setComment] = useState('');
  const [approvalNote, setApprovalNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const form = step.decisionForm;
  const typed = form && form.form.kind !== 'binary';
  const decide = async (decision: Decision, answer?: HumanDecisionAnswer) => {
    if (!enabled || busy) return;
    const input = decideWorkflowGateSchema.safeParse({
      runId: run.id,
      stepId: step.id,
      reviewId: step.reviewId,
      version: step.reviewVersion,
      decisionId: crypto.randomUUID(),
      decision,
      ...(answer ? { answer } : {}),
      comment: decision === 'accept' ? approvalNote : comment,
    });
    if (!input.success) {
      setError(input.error.issues[0]?.message ?? 'Check the decision.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await host.decideGate(run.hostId, input.data);
    } catch (reason) {
      setError(errorDetail(reason));
      setBusy(false);
    }
  };
  const cancel = () => {
    setEditing(null);
    setComment('');
    setError('');
  };
  const options = (
    <>
      {typed && (
        <TypedGateInput
          decision={form}
          narrowedPaths={step.recommendation?.narrowedPaths}
          enabled={enabled && !busy}
          onSubmit={answer => void decide('accept', answer)}
        />
      )}
      {(form || run.workflow.decision_memory) && (
        <Disclosure mode="native" title="Approval note">
          <Input
            size="sm"
            aria-label="Approval note"
            value={approvalNote}
            maxLength={4000}
            onChange={event => setApprovalNote(event.target.value)}
            disabled={!enabled || busy}
          />
        </Disclosure>
      )}
    </>
  );
  return (
    <>
      {showPreparation && step.recommendation && (
        <Text as="p" size="ui" tone="muted" className="col-span-full">
          <Text weight="medium" tone="default">
            {step.recommendation.outcome === 'would-approve'
              ? 'Would approve'
              : 'Needs approval'}
          </Text>{' '}
          {step.recommendation.reason}
          {step.recommendation.precedents?.length
            ? ` · Prior decisions ${step.recommendation.precedents.join(', ')}`
            : ''}
        </Text>
      )}
      <DecisionActions
        inline
        form={
          editing ? (
            <CorrectionForm
              id={`${step.id}-${editing}`}
              autoFocus
              label={editing === 'fix' ? 'Fix comment' : 'Reject comment'}
              placeholder={
                editing === 'fix'
                  ? 'What should change?'
                  : 'Why are you rejecting this step?'
              }
              submitLabel={editing === 'fix' ? 'Request fix' : 'Reject step'}
              value={comment}
              onChange={setComment}
              onSubmit={() => void decide(editing)}
              onCancel={cancel}
              disabled={!enabled || busy}
            />
          ) : (
            options
          )
        }
        status={
          (error || busy || !enabled) && (
            <StatusMessage tone={error ? 'error' : busy ? 'loading' : 'info'}>
              {error ||
                (busy ? 'Saving decision…' : 'Reconnect to decide this step.')}
            </StatusMessage>
          )
        }
      >
        {!typed && (
          <Button
            variant="secondary"
            disabled={!enabled || busy}
            onClick={() => void decide('accept')}
          >
            {form ? 'Approve' : 'Accept'}
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={!enabled || busy}
          aria-expanded={editing === 'fix'}
          onClick={() => setEditing('fix')}
        >
          Fix
        </Button>
        <Button
          variant="ghost"
          disabled={!enabled || busy}
          aria-expanded={editing === 'reject'}
          onClick={() => setEditing('reject')}
        >
          Reject
        </Button>
      </DecisionActions>
    </>
  );
}
