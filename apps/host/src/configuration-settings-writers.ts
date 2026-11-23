import type {
  ComputerSettingKey,
  ComputerSettingValue,
  ConfigurationChange,
  ConfigurationTarget,
  ConfigurationValue,
  LessonSettings,
  Session,
  SessionSettingKey,
  SessionSettingValue,
  SetCoordinatorWakeInput,
  CoordinatorWakeState,
} from '@nesvo/contracts';
import { SessionError } from './sessions/service';
import {
  configurationHash,
  configurationText,
  ConfigurationRefusal,
  type ConfigurationSlot,
  type ConfigurationWriter,
} from './workflows/configuration-changes';
import type {
  ConfigurationIntent,
  ConfigurationSnapshot,
} from './workflows/assistant-change-store';

type Classification = ConfigurationChange['classification'];

type Wake = {
  state: (sessionId: string | null) => CoordinatorWakeState;
  set: (input: SetCoordinatorWakeInput) => CoordinatorWakeState;
};

export type ComputerSettingPorts = {
  retention: () => number | null;
  setRetention: (days: number | null) => void;
  lessonSettings: () => LessonSettings;
  saveLessonSettings: (settings: LessonSettings) => void;
  wake: Wake;
};

export type SessionSettingPorts = {
  snapshot: (id: string) => Session | undefined;
  rename: (id: string, title: string) => void;
  setPinned: (id: string, pinned: boolean) => void;
  setArchived: (id: string, archived: boolean) => void;
  select: (
    id: string,
    model: string,
    effort: Session['effort'],
    fromDevice: boolean,
  ) => void;
  assignWorkflow: (
    id: string,
    workflow: Session['workflow'],
    reviewEveryResult: boolean,
  ) => Promise<void>;
  wake: Wake;
};

function version(value: ConfigurationValue) {
  return {
    type: 'hash' as const,
    hash: configurationHash(JSON.stringify(value)),
  };
}

function refused(error: unknown): never {
  if (error instanceof ConfigurationRefusal) throw error;
  if (error instanceof SessionError)
    throw new ConfigurationRefusal(
      error.code === 'busy' ? 'busy' : 'invalid-request',
      error.message,
    );
  throw error;
}

function hashedSlot<Effect>(
  identity: string,
  label: string,
  dependencies: string,
  current: () => ConfigurationValue,
  classify: (
    before: ConfigurationValue | null,
    after: ConfigurationValue,
  ) => Classification,
  save: (value: ConfigurationValue, intent: ConfigurationIntent) => Effect,
): ConfigurationSlot<Effect> {
  const read = (): ConfigurationSnapshot => {
    const value = current();
    return {
      identity,
      label,
      dependencies,
      value,
      version: version(value),
    };
  };
  return {
    read,
    prepare({ draft }, before) {
      if (!draft)
        throw new ConfigurationRefusal(
          'invalid-request',
          'Choose a value for this setting.',
        );
      return {
        classification: classify(before.value, draft),
        after: { ...before, value: draft, version: version(draft) },
      };
    },
    write(intent) {
      if (!intent.to.value)
        throw new ConfigurationRefusal(
          'invalid-request',
          'Choose a value for this setting.',
        );
      try {
        return save(intent.to.value, intent);
      } catch (error) {
        return refused(error);
      }
    },
  };
}

function computerValue(
  draft: ConfigurationValue,
  key: ComputerSettingKey,
): ComputerSettingValue {
  if (draft.kind !== 'computer' || draft.value.key !== key)
    throw new ConfigurationRefusal(
      'invalid-request',
      'The value does not match the setting.',
    );
  return draft.value;
}

function sessionValue(
  draft: ConfigurationValue,
  key: SessionSettingKey,
): SessionSettingValue {
  if (draft.kind !== 'session-settings' || draft.value.key !== key)
    throw new ConfigurationRefusal(
      'invalid-request',
      'The value does not match the setting.',
    );
  return draft.value;
}

const enabling = (
  before: ConfigurationValue | null,
  after: ConfigurationValue,
) =>
  JSON.stringify(after).includes('"enabled":true') &&
  !JSON.stringify(before).includes('"enabled":true');

const computerLabels: Record<ComputerSettingKey, string> = {
  'transcript-retention': 'Transcript retention',
  'lesson-settings': 'Lesson proposals',
  'coordinator-wake': 'Coordinator wake on this computer',
};

export function computerSettingsConfiguration(
  ports: ComputerSettingPorts,
  computerId: string,
): ConfigurationWriter {
  return {
    kind: 'database',
    open(target: ConfigurationTarget) {
      if (target.area !== 'computer')
        throw new ConfigurationRefusal(
          'unsupported',
          'Choose a computer setting.',
        );
      const { key } = target;
      const current = (): ConfigurationValue => {
        switch (key) {
          case 'transcript-retention':
            return {
              kind: 'computer',
              value: { key, days: ports.retention() },
            };
          case 'lesson-settings':
            return {
              kind: 'computer',
              value: { key, settings: ports.lessonSettings() },
            };
          case 'coordinator-wake':
            return {
              kind: 'computer',
              value: { key, enabled: ports.wake.state(null).enabled },
            };
        }
      };
      return hashedSlot(
        `computer:${computerId}:${key}`,
        computerLabels[key],
        computerId,
        current,
        (before, after) =>
          key === 'coordinator-wake' && enabling(before, after)
            ? 'authority'
            : 'review',
        (draft, intent) => {
          const value = computerValue(draft, key);
          if (value.key === 'transcript-retention')
            ports.setRetention(value.days);
          else if (value.key === 'lesson-settings')
            ports.saveLessonSettings(value.settings);
          else
            ports.wake.set({
              sessionId: null,
              enabled: value.enabled,
              actionId: intent.record.mutation.actionId,
              expectedRevision: ports.wake.state(null).revision,
            });
        },
      );
    },
  };
}

export function sessionSettingsConfiguration(
  ports: SessionSettingPorts,
): ConfigurationWriter {
  const queues = new Map<string, Promise<unknown>>();
  const slot = (target: ConfigurationTarget) => {
    if (target.area !== 'session-settings')
      throw new ConfigurationRefusal(
        'unsupported',
        'Choose a session setting.',
      );
    const { id, key } = target;
    const session = () => {
      const found = ports.snapshot(id);
      if (!found || found.role === 'worker')
        throw new ConfigurationRefusal(
          'unavailable',
          'Choose an existing operator session.',
        );
      return found;
    };
    const current = (): ConfigurationValue => {
      const found = session();
      switch (key) {
        case 'title':
          return {
            kind: 'session-settings',
            value: { key, title: found.title },
          };
        case 'pinned':
          return {
            kind: 'session-settings',
            value: { key, pinned: found.pinned },
          };
        case 'archived':
          return {
            kind: 'session-settings',
            value: { key, archived: !!found.archivedAt },
          };
        case 'selection':
          return {
            kind: 'session-settings',
            value: { key, model: found.model, effort: found.effort },
          };
        case 'workflow':
          return {
            kind: 'session-settings',
            value: {
              key,
              workflow: found.workflow,
              reviewEveryResult: !!found.reviewEveryResult,
            },
          };
        case 'wake':
          return {
            kind: 'session-settings',
            value: { key, enabled: ports.wake.state(id).enabled },
          };
      }
    };
    const found = session();
    return hashedSlot<Promise<void>>(
      `session-settings:${id}:${key}`,
      configurationText(found.title).slice(0, 160),
      found.provider,
      current,
      (before, after) =>
        key === 'pinned'
          ? 'direct'
          : key === 'wake' && enabling(before, after)
            ? 'authority'
            : 'review',
      async (draft, intent) => {
        const value = sessionValue(draft, key);
        const fromDevice = intent.record.change.source.kind === 'device';
        switch (value.key) {
          case 'title':
            return ports.rename(id, value.title);
          case 'pinned':
            return ports.setPinned(id, value.pinned);
          case 'archived':
            return ports.setArchived(id, value.archived);
          case 'selection':
            return ports.select(id, value.model, value.effort, fromDevice);
          case 'workflow':
            return ports
              .assignWorkflow(id, value.workflow, value.reviewEveryResult)
              .catch(refused);
          case 'wake':
            ports.wake.set({
              sessionId: id,
              enabled: value.enabled,
              actionId: intent.record.mutation.actionId,
              expectedRevision: ports.wake.state(id).revision,
            });
        }
      },
    );
  };
  return {
    kind: 'file',
    async locked(target, work) {
      const key = 'id' in target ? target.id : target.area;
      const prior = queues.get(key) ?? Promise.resolve();
      let release!: () => void;
      const gate = new Promise<void>(resolve => (release = resolve));
      const chained = prior.then(() => gate);
      queues.set(key, chained);
      await prior;
      try {
        return await work(slot(target));
      } finally {
        release();
        if (queues.get(key) === chained) queues.delete(key);
      }
    },
  };
}
