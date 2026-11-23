import type {
  ConfigurationChange,
  ConfigurationOperation,
  ConfigurationOperationKey,
  ConfigurationTarget,
} from '@nesvo/contracts';
import { SessionError } from './sessions/service';
import {
  configurationHash,
  ConfigurationRefusal,
  PreEffectRefusal,
  type ConfigurationSlot,
  type ConfigurationWriter,
} from './workflows/configuration-changes';
import type { ConfigurationSnapshot } from './workflows/assistant-change-store';

type Classification = ConfigurationChange['classification'];
type Input<Key extends ConfigurationOperationKey> = Extract<
  ConfigurationOperation,
  { key: Key }
>['input'];

export type ConfigurationOperationDomain<
  Key extends ConfigurationOperationKey,
> = {
  label: string;
  reads?: readonly string[];
  undo: string;
  read: (signal: AbortSignal) => unknown;
  run: (input: Input<Key>, signal: AbortSignal) => unknown;
  risk: (input: Input<Key>) => Classification;
};

export type ConfigurationOperationDomains = {
  [Key in ConfigurationOperationKey]: ConfigurationOperationDomain<Key>;
};

function refusal(error: unknown): never {
  if (error instanceof ConfigurationRefusal) throw error;
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String(error.code)
      : '';
  const message =
    error instanceof Error ? error.message.slice(0, 400) : 'The action failed.';
  throw new ConfigurationRefusal(
    error instanceof SessionError && code === 'busy'
      ? 'busy'
      : code === 'conflict'
        ? 'conflict'
        : 'invalid-request',
    message || 'The action failed.',
  );
}

export function operationsConfiguration(
  domains: ConfigurationOperationDomains,
  signal: AbortSignal,
): ConfigurationWriter {
  const queues = new Map<string, Promise<unknown>>();
  const slot = (
    key: ConfigurationOperationKey,
    state: unknown,
  ): ConfigurationSlot<Promise<void>> => {
    const domain = domains[key] as ConfigurationOperationDomain<typeof key>;
    const before: ConfigurationSnapshot = {
      identity: `operations:${key}`,
      label: domain.label,
      dependencies: key,
      value: { kind: 'operation-state', value: { key, state } },
      version: {
        type: 'hash',
        hash: configurationHash(JSON.stringify(state ?? null)),
      },
    };
    const operation = (value: ConfigurationSnapshot['value']) => {
      if (value?.kind !== 'operation' || value.value.key !== key)
        throw new ConfigurationRefusal(
          'invalid-request',
          'The value does not match this area.',
        );
      const { input } = value.value;
      if ('action' in input && domain.reads?.includes(input.action))
        throw new ConfigurationRefusal(
          'invalid-request',
          'Read this area with config get instead.',
        );
      return input as Input<typeof key>;
    };
    return {
      undoRefusal: domain.undo,
      read: () => before,
      prepare({ draft }, current, restore) {
        if (restore) throw new ConfigurationRefusal('unsupported', domain.undo);
        const input = operation(draft);
        return {
          classification: domain.risk(input),
          after: {
            ...current,
            value: draft,
            version: {
              type: 'hash',
              hash: configurationHash(JSON.stringify([current.version, draft])),
            },
          },
        };
      },
      async write({ to }) {
        let input: Input<typeof key>;
        try {
          input = operation(to.value);
        } catch (error) {
          if (error instanceof ConfigurationRefusal)
            throw new PreEffectRefusal(error.code, error.message);
          throw error;
        }
        await domain.run(input, signal);
      },
    };
  };
  return {
    kind: 'file',
    async locked(target: ConfigurationTarget, work) {
      if (target.area !== 'operations')
        throw new ConfigurationRefusal(
          'unsupported',
          'Choose an operation area.',
        );
      const prior = queues.get(target.key) ?? Promise.resolve();
      let release!: () => void;
      const gate = new Promise<void>(resolve => (release = resolve));
      const chained = prior.then(() => gate);
      queues.set(target.key, chained);
      await prior;
      try {
        const domain = domains[target.key];
        let state: unknown;
        try {
          state = await domain.read(signal);
        } catch (error) {
          refusal(error);
        }
        return await work(slot(target.key, state));
      } finally {
        release();
        if (queues.get(target.key) === chained) queues.delete(target.key);
      }
    },
  };
}
