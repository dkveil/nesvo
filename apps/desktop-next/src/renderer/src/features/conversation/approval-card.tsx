import { useState } from 'react';
import type {
  Approval,
  ApprovalDecision,
  ApprovalStatus,
} from '@nesvo/contracts-next';
import { ShieldCheck } from 'lucide-react';
import { errorMessage } from '@/features/workspace/use-workspace';
import { Button } from '@/shared/ui/button';
import { CodeBlock } from '@/shared/ui/code-block';
import { HelperText } from '@/shared/ui/helper-text';
import { StatusMessage } from '@/shared/ui/status-message';
import { Text } from '@/shared/ui/text';

const STATUS_TEXT: Record<ApprovalStatus, string> = {
  pending: 'Waiting for you',
  allowed: 'Allowed once',
  declined: 'Declined',
  withdrawn: 'Withdrawn by the agent',
  interrupted: 'Not answered: the turn ended',
};

const STATUS_TONE: Record<ApprovalStatus, 'muted' | 'success' | 'error'> = {
  pending: 'muted',
  allowed: 'success',
  declined: 'error',
  withdrawn: 'muted',
  interrupted: 'muted',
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
  const [isDetailOpen, setDetailOpen] = useState(false);
  const isPending = approval.status === 'pending';
  const hasDetail = Boolean(
    approval.detail && approval.detail !== approval.subject,
  );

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
      data-decision-kind="operation"
      className="min-w-0"
    >
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 py-2 text-left text-ui text-foreground">
        <div className="col-start-1 row-start-1 flex min-h-7 min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
            <ShieldCheck
              aria-hidden="true"
              className="size-3.5 text-warning-foreground"
            />
            Operation approval
          </span>
          <p className="min-w-0 truncate font-medium" title={approval.title}>
            {approval.title}
          </p>
        </div>
        <div className="col-start-2 row-start-1 flex min-h-7 items-center justify-end gap-2">
          {isPending ? (
            <>
              <Button
                variant="secondary"
                disabled={isBusy}
                onClick={() => void decide('allow')}
              >
                Allow once
              </Button>
              <Button
                variant="ghost"
                disabled={isBusy}
                onClick={() => void decide('decline')}
              >
                Decline
              </Button>
            </>
          ) : (
            <Text role="status" size="xs" tone={STATUS_TONE[approval.status]}>
              {STATUS_TEXT[approval.status]}
            </Text>
          )}
        </div>
        <div className="col-span-2 col-start-1 row-start-2 min-w-0 space-y-1.5">
          <CodeBlock
            code={approval.subject}
            aria-label="Operation"
            wrap
            maxHeightClassName="max-h-60"
          />
          {approval.reason || hasDetail ? (
            <div className="flex min-w-0 items-center gap-x-3 text-xs leading-5 text-muted-foreground">
              {approval.reason ? (
                <HelperText
                  className="min-w-0 truncate"
                  title={approval.reason}
                >
                  {approval.reason}
                </HelperText>
              ) : null}
              {hasDetail ? (
                <Button
                  variant="quiet"
                  size="xs"
                  className="shrink-0"
                  aria-expanded={isDetailOpen}
                  onClick={() => setDetailOpen(open => !open)}
                >
                  {isDetailOpen ? 'Hide' : 'Details'}
                </Button>
              ) : null}
            </div>
          ) : null}
          {hasDetail && isDetailOpen ? (
            <CodeBlock
              code={approval.detail}
              aria-label="Details"
              wrap
              maxHeightClassName="max-h-64"
            />
          ) : null}
          {error ? <StatusMessage tone="error">{error}</StatusMessage> : null}
        </div>
      </div>
    </article>
  );
}
