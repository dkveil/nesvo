import type { SessionFailureCause } from '@nesvo/contracts';
import { interruptionLabels } from './interruption-labels';

const stoppedLabel = 'Stopped';

export function failureTitle(cause: SessionFailureCause) {
  switch (cause.kind) {
    case 'sign-in-required':
      return `Sign in to ${cause.provider}`;
    case 'usage-limit':
      return cause.limitKind === 'rate'
        ? `${cause.provider} rate limit reached`
        : `${cause.provider} usage limit reached`;
    case 'provider-disconnected':
      return `${cause.provider} disconnected`;
    case 'interrupted':
      return cause.reason === 'stopped'
        ? stoppedLabel
        : interruptionLabels[cause.reason];
    case 'provider-error':
      return `${cause.provider} returned an error`;
  }
}

export function disconnectDetails(
  cause: Extract<SessionFailureCause, { kind: 'provider-disconnected' }>,
) {
  return [
    cause.exitCode == null ? '' : `Exit code ${cause.exitCode}`,
    cause.signal ? `Signal ${cause.signal}` : '',
  ].filter(Boolean);
}
