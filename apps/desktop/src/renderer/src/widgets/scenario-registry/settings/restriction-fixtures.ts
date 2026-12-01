import {
  restrictionDefinitions,
  restrictionKeys,
  restrictionStatusSchema,
  type RestrictionStatus,
} from '@nesvo/contracts';

export const defaultRestrictionValues = Object.fromEntries(
  restrictionKeys.map(key => [key, restrictionDefinitions[key].default]),
);

export const restrictionStatus = (
  values: Record<string, boolean | string> = {},
  pins: Record<string, boolean | string> = {},
): RestrictionStatus =>
  restrictionStatusSchema.parse({
    values: { ...defaultRestrictionValues, ...values },
    pins,
  });
