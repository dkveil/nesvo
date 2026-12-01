import type { ReactNode } from 'react';
import type { SessionFailureCause } from '@nesvo/contracts';
import { providerCommands, type Provider } from '@/entities/session';
import { useNow } from '@/shared/lib/use-now';
import { Button } from '@/shared/ui/button';
import { DisabledHint } from '@/shared/ui/disabled-hint';
import { Disclosure } from '@/shared/ui/disclosure';
import { InlineCode } from '@/shared/ui/inline-code';
import { List, ListItem } from '@/shared/ui/list';
import { RelativeTime } from '@/shared/ui/relative-time';
import { StatusMessage } from '@/shared/ui/status-message';
import { disconnectDetails, failureTitle } from './failure-notice-copy';
import {
  formatResetTime,
  resetPending,
  showsCountdown,
} from './usage-limit-reset';

type FailedRunCause = Exclude<SessionFailureCause, { kind: 'interrupted' }>;

export type FailureNoticeResend = {
  visible: boolean;
  disabled: boolean;
  onResend: () => void;
};

export type FailureNoticeProps = {
  cause: FailedRunCause;
  error: string;
  computerName: string;
  resend: FailureNoticeResend;
  onCheckProvider: (provider: Provider) => void;
  onOpenProviderSettings?: () => void;
};

const RESET_TICK_MS = 15_000;

function ProviderText({ text }: { text: string }) {
  return text ? <p className="whitespace-pre-wrap">{text}</p> : null;
}

function DetailsList({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <Disclosure title="Details" triggerTone="muted">
      <List className="space-y-0.5">
        {lines.map(line => (
          <ListItem key={line} className="whitespace-pre-wrap">
            {line}
          </ListItem>
        ))}
      </List>
    </Disclosure>
  );
}

function UsageLimitText({
  cause,
  now,
}: {
  cause: Extract<FailedRunCause, { kind: 'usage-limit' }>;
  now: number;
}) {
  const situation =
    cause.limitKind === 'rate'
      ? `${cause.provider} is limiting requests for now.`
      : `Your ${cause.provider} account limit is used up.`;
  if (!cause.resetsAt)
    return (
      <p>
        {situation} {cause.provider} did not report when it resets.
      </p>
    );
  const time = formatResetTime(cause.resetsAt, now);
  if (!resetPending(cause.resetsAt, now))
    return <p>The limit reset at {time}. You can resend the last message.</p>;
  return (
    <p>
      {situation} It resets at{' '}
      <RelativeTime at={cause.resetsAt} now={now} hint={false}>
        {time}
      </RelativeTime>
      {showsCountdown(cause.resetsAt, now) && (
        <>
          {' ('}
          <RelativeTime at={cause.resetsAt} now={now} countdown hint={false} />
          {')'}
        </>
      )}
      . Resend becomes available then.
    </p>
  );
}

function CauseText({
  cause,
  error,
  computerName,
  now,
}: {
  cause: FailedRunCause;
  error: string;
  computerName: string;
  now: number;
}) {
  switch (cause.kind) {
    case 'sign-in-required':
      return (
        <>
          <p>
            {cause.provider} is signed out on {computerName}. Run{' '}
            <InlineCode>{providerCommands[cause.provider].signIn}</InlineCode>{' '}
            in a terminal there, then check again.
          </p>
          <ProviderText text={error} />
        </>
      );
    case 'usage-limit':
      return (
        <>
          <UsageLimitText cause={cause} now={now} />
          <ProviderText text={error} />
        </>
      );
    case 'provider-disconnected':
      return (
        <>
          <p>
            The {cause.provider} process ended before the run finished. Review
            the workspace before continuing.
          </p>
          <DetailsList
            lines={[...disconnectDetails(cause), error].filter(Boolean)}
          />
        </>
      );
    case 'provider-error':
      return (
        <>
          <ProviderText
            text={error || `${cause.provider} did not describe the error.`}
          />
          <DetailsList
            lines={cause.category ? [`Category ${cause.category}`] : []}
          />
        </>
      );
  }
}

export function FailureNotice({
  cause,
  error,
  computerName,
  resend,
  onCheckProvider,
  onOpenProviderSettings,
}: FailureNoticeProps) {
  const now = useNow(RESET_TICK_MS);
  const waitingForReset =
    cause.kind === 'usage-limit' && resetPending(cause.resetsAt, now);
  const actions: ReactNode[] = [];
  if (cause.kind === 'sign-in-required') {
    actions.push(
      <Button
        key="check"
        type="button"
        size="sm"
        variant="ghost"
        onClick={() => onCheckProvider(cause.provider)}
      >
        Check again
      </Button>,
    );
    if (onOpenProviderSettings)
      actions.push(
        <Button
          key="settings"
          type="button"
          size="sm"
          variant="ghost"
          onClick={onOpenProviderSettings}
        >
          Open provider settings
        </Button>,
      );
  }
  if (resend.visible)
    actions.push(
      <DisabledHint
        key="resend"
        reason={waitingForReset ? 'Available after the limit resets' : ''}
      >
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={resend.disabled || waitingForReset}
          onClick={resend.onResend}
        >
          Resend last message
        </Button>
      </DisabledHint>,
    );
  return (
    <StatusMessage
      variant="notice"
      tone="error"
      title={failureTitle(cause)}
      data-failure-cause={cause.kind}
      actions={actions.length ? actions : undefined}
    >
      <div className="space-y-1">
        <CauseText
          cause={cause}
          error={error}
          computerName={computerName}
          now={now}
        />
      </div>
    </StatusMessage>
  );
}

export function DisconnectDetails({
  cause,
}: {
  cause: Extract<FailedRunCause, { kind: 'provider-disconnected' }>;
}) {
  return <DetailsList lines={disconnectDetails(cause)} />;
}
