import type { ScheduledJobApproval, SessionMode } from '@nesvo/contracts';
import { formatDateTime } from '@/shared/lib/format-date';
import { Button } from '@/shared/ui/button';
import { HelperText } from '@/shared/ui/helper-text';
import { StatusMessage } from '@/shared/ui/status-message';

type AutomationApprovalProps = {
  approval: ScheduledJobApproval | undefined;
  mode: SessionMode;
  editing?: boolean;
  pending?: boolean;
  onApprove?: () => void;
};

const approvers: Record<
  NonNullable<ScheduledJobApproval['approvedBy']>,
  string
> = {
  owner: 'you',
  profile: 'your setup profile review',
  policy: 'your autonomy setting',
};

export function AutomationApproval({
  approval,
  mode,
  editing = false,
  pending = false,
  onApprove,
}: AutomationApprovalProps) {
  if (mode === 'read-only' && approval?.state !== 'withheld')
    return editing ? null : (
      <HelperText>Read-only automations need no approval.</HelperText>
    );
  if (approval?.state === 'withheld')
    return (
      <StatusMessage
        variant="notice"
        tone="warning"
        data-automation-approval="withheld"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            Approval needed. {approval.reason}
            {editing ? ' Saving here approves what you see.' : ''}
          </span>
          {onApprove && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={onApprove}
            >
              Approve
            </Button>
          )}
        </span>
      </StatusMessage>
    );
  if (editing)
    return (
      <HelperText data-automation-approval="on-save">
        Saving approves this exact definition.
      </HelperText>
    );
  if (approval?.state !== 'approved' || !approval.approvedAt) return null;
  return (
    <HelperText data-automation-approval="approved">
      Approved by {approvers[approval.approvedBy ?? 'owner']} on{' '}
      {formatDateTime(approval.approvedAt)}
    </HelperText>
  );
}
