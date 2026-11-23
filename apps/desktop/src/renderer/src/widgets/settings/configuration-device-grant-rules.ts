import type {
  ConfigurationArea,
  ConfigurationGrant,
  ConfigurationGrantArea,
} from '@nesvo/contracts';

export type EditableGrant = Omit<ConfigurationGrant, 'direct'> & {
  direct?: boolean;
};

export const configurationAreaLabels: Record<ConfigurationArea, string> = {
  settings: 'Settings',
  computer: 'Computer settings',
  'session-settings': 'Session settings',
  operations: 'Integrations and trust',
  defaults: 'Defaults',
  appearance: 'Appearance',
  'inbox-rules': 'Inbox rules',
  workflows: 'Workflows',
  steps: 'Workflow steps',
  lessons: 'Lessons',
  'gate-rules': 'Gate rules',
  'session-groups': 'Session groups',
  budgets: 'Budgets',
  automations: 'Automations',
  authority: 'Permissions',
  'launch-policy': 'Workflow launches',
  'setup-profile': 'Setup profile',
  'setup-profile-file': 'Profile file',
  'setup-review': 'Setup reviews',
};

export const grantAreaLabels: Record<ConfigurationGrantArea, string> = {
  ...configurationAreaLabels,
  decisions: 'Pending decisions',
  all: 'All areas',
};

export const verbLabels = { read: 'Read', propose: 'Propose', apply: 'Apply' };

export const grantNeedsConfirmation = (grants: readonly EditableGrant[]) =>
  grants.some(
    grant =>
      grant.direct ||
      grant.area === 'all' ||
      grant.area === 'decisions' ||
      grant.area === 'authority',
  );

export const grantSummary = (grant: EditableGrant) =>
  [
    grantAreaLabels[grant.area],
    grant.verbs.map(verb => verbLabels[verb]).join(', '),
    ...(grant.direct ? ['direct apply'] : []),
    ...(grant.projects.length ? [grant.projects.join(', ')] : []),
  ].join(' · ');

export const grantStatement = (grants: readonly EditableGrant[]) => {
  const lines: string[] = [];
  const all = grants.find(grant => grant.area === 'all');
  if (all)
    lines.push(
      all.direct && all.verbs.includes('apply')
        ? 'Read and change every setting on this computer without asking you, including permissions, Full access and pending decisions.'
        : `${all.verbs.map(verb => verbLabels[verb]).join(', ')} every setting on this computer.`,
    );
  for (const grant of grants) {
    if (grant.area === 'all') continue;
    if (grant.area === 'decisions' && grant.verbs.includes('apply'))
      lines.push('Answer pending Inbox items and operation approvals for you.');
    else if (grant.direct && grant.verbs.includes('apply'))
      lines.push(
        `Apply ${grantAreaLabels[grant.area].toLowerCase()} changes immediately, without your confirmation.`,
      );
  }
  return lines;
};

export const invalidGrants = (grants: readonly EditableGrant[]) =>
  !grants.length ||
  grants.some(
    grant => !grant.verbs.length || (!grant.global && !grant.projects.length),
  );
