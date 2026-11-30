import {
  restrictionDefinitions,
  restrictionsLockFile,
  notificationContentSchema,
  type ConfigurationValue,
  type RestrictionKey,
} from '@nesvo/contracts';
import {
  readRestrictions,
  restrictionRevision,
  writeRestriction,
} from './restrictions';
import {
  ConfigurationRefusal,
  revisionedSlot,
  type ConfigurationWriter,
} from './workflows/configuration-changes';

export function restrictionsWriter(
  directory: string,
  key: RestrictionKey,
): ConfigurationWriter {
  const definition = restrictionDefinitions[key];
  const writable = () => {
    if (readRestrictions(directory).pins[key] !== undefined)
      throw new ConfigurationRefusal(
        'unauthorized',
        `${definition.title} is pinned by ${restrictionsLockFile}.`,
      );
  };
  return {
    kind: 'file',
    locked: async (_target, work) => {
      const slot = revisionedSlot(
        key,
        () => {
          const current = readRestrictions(directory).values[key];
          const value: ConfigurationValue =
            typeof current === 'boolean'
              ? { kind: 'enabled', value: current }
              : {
                  kind: 'notification-content',
                  value: notificationContentSchema.parse(current),
                };
          return { value, revision: restrictionRevision(directory, key) };
        },
        () => undefined,
        (_, after) =>
          'value' in after && after.value === definition.restrictive
            ? 'review'
            : 'authority',
        value => {
          writable();
          if (
            value.kind !==
            (key === 'notification-content'
              ? 'notification-content'
              : 'enabled')
          )
            throw new ConfigurationRefusal(
              'invalid-request',
              'Choose a value for this restriction.',
            );
          return value;
        },
      );
      return await work({
        ...slot,
        read: () => ({ ...slot.read(), label: definition.title }),
        write: async ({ to }, authorize) => {
          authorize();
          writable();
          const value = to.value;
          if (
            value?.kind !== 'enabled' &&
            value?.kind !== 'notification-content'
          )
            throw new ConfigurationRefusal(
              'invalid-request',
              'Choose a value for this restriction.',
            );
          writeRestriction(directory, key, value.value);
        },
      });
    },
  };
}
