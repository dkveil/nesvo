import { scheduledJobPermissionLabels, type Approval } from '@nesvo/contracts';

export const automationRefusal = (
  note: NonNullable<Approval['automation']>,
): string => {
  const steps = [
    note.settings.length
      ? `turns on ${note.settings.map(name => `“${scheduledJobPermissionLabels[name]}”`).join(' and ')}`
      : '',
    note.rule ? `adds ${note.rule.pattern}` : '',
  ]
    .filter(Boolean)
    .join(' and ');
  return steps
    ? `Outside its rules. Always allow ${steps}.`
    : `Outside its rules. ${note.allowedBy}`;
};
