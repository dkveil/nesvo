import { useState } from 'react';
import type {
  Approval,
  ApprovalDecision,
  ApprovalStatus,
} from '@nesvo/contracts-next';
import { errorMessage } from '@/features/workspace/use-workspace';
import { Button } from '@/shared/ui/button';

const STATUS_TEXT: Record<ApprovalStatus, string> = {
  pending: 'Waiting for you',
  allowed: 'Allowed once',
  declined: 'Declined',
  withdrawn: 'Withdrawn by the agent',
  interrupted: 'Not answered: the turn ended',
};

export function ApprovalCard({
  approval,
  onDecide,
}: {
  approval: Approval;
  onDecide: (
    approval: Approval,
    decision: ApprovalDecision,
  ) => Promise<unknown>;
}) {
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPending = approval.status === 'pending';

  const decide = async (decision: ApprovalDecision) => {
    setBusy(true);
    setError(null);
    try {
      await onDecide(approval, decision);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article
      aria-label="Approval request"
      data-approval-status={approval.status}
      className="space-y-2 rounded-lg border bg-card px-3 py-2 text-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="font-medium">{approval.title}</p>
          <code className="block rounded bg-code-background px-2 py-1 font-mono text-xs break-all whitespace-pre-wrap">
            {approval.subject}
          </code>
          {approval.reason ? (
            <p className="text-xs text-muted-foreground">{approval.reason}</p>
          ) : null}
        </div>
        {isPending ? (
          <div className="flex shrink-0 gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={isBusy}
              onClick={() => void decide('decline')}
            >
              Decline
            </Button>
            <Button
              size="sm"
              disabled={isBusy}
              onClick={() => void decide('allow')}
            >
              Allow once
            </Button>
          </div>
        ) : (
          <span
            role="status"
            className="shrink-0 text-xs text-muted-foreground"
          >
            {STATUS_TEXT[approval.status]}
          </span>
        )}
      </div>
      {approval.detail && approval.detail !== approval.subject ? (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">
            Details
          </summary>
          <pre className="mt-1 max-h-64 overflow-auto rounded bg-code-background p-2 font-mono whitespace-pre-wrap">
            {approval.detail}
          </pre>
        </details>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-error-foreground">
          {error}
        </p>
      ) : null}
    </article>
  );
}
