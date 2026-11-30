import {
  sessionFailureCauseSchema,
  type Provider,
  type SessionFailureCause,
} from '@nesvo/contracts';

export function providerErrorCause(
  provider: Provider,
  category?: unknown,
): SessionFailureCause {
  const parsed = sessionFailureCauseSchema.safeParse({
    kind: 'provider-error',
    provider,
    ...(category !== undefined ? { category } : {}),
  });
  return parsed.success ? parsed.data : { kind: 'provider-error', provider };
}

export function providerDisconnectCause(
  provider: Provider,
  exit?: { code: number | null; signal: NodeJS.Signals | null },
): SessionFailureCause {
  return {
    kind: 'provider-disconnected',
    provider,
    ...(exit?.code != null ? { exitCode: exit.code } : {}),
    ...(exit?.signal ? { signal: exit.signal } : {}),
  };
}
