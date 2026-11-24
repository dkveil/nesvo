import type {
  ConfigurationArea,
  ConfigurationGrant,
  ConfigurationGrantArea,
} from '@nesvo/contracts';

export type EditableGrant = Omit<ConfigurationGrant, 'direct'> & {
  direct?: boolean;
};

export type AccessLevel = 'none' | 'read' | 'propose' | 'apply' | 'direct';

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
  'automation-authority': 'Automation access',
  watchers: 'Session message watchers',
  'external-wake': 'Autonomous wake',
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

export const accessLabels: Record<AccessLevel, string> = {
  none: 'No access',
  read: 'Read',
  propose: 'Propose',
  apply: 'Apply',
  direct: 'Apply without asking',
};

export const decisionLabels: Partial<Record<AccessLevel, string>> = {
  none: 'No access',
  read: 'See',
  apply: 'Answer',
};

export const grantGroups: {
  title: string;
  hint: string;
  areas: ConfigurationGrantArea[];
}[] = [
  {
    title: 'Presentation',
    hint: 'How Nesvo looks and which defaults new sessions use.',
    areas: ['appearance', 'settings', 'defaults', 'session-settings'],
  },
  {
    title: 'Configuration',
    hint: 'Computer settings, definitions, integrations and spending.',
    areas: [
      'computer',
      'operations',
      'inbox-rules',
      'workflows',
      'steps',
      'lessons',
      'gate-rules',
      'session-groups',
      'budgets',
      'automations',
    ],
  },
  {
    title: 'Authority and decisions',
    hint: 'Permission modes, Full access, workflow launches, watchers, autonomous wake and answers to pending decisions.',
    areas: [
      'authority',
      'automation-authority',
      'launch-policy',
      'watchers',
      'external-wake',
      'decisions',
    ],
  },
];

export const levelOf = (grant?: EditableGrant): AccessLevel =>
  !grant
    ? 'none'
    : grant.verbs.includes('apply')
      ? grant.direct
        ? 'direct'
        : 'apply'
      : grant.verbs.includes('propose')
        ? 'propose'
        : 'read';

export const withLevel = (
  grants: readonly EditableGrant[],
  area: ConfigurationGrantArea,
  level: AccessLevel,
): EditableGrant[] => {
  const previous = grants.find(grant => grant.area === area);
  const others = grants.filter(grant => grant.area !== area);
  if (level === 'none') return others;
  const verbs: EditableGrant['verbs'] =
    level === 'read'
      ? ['read']
      : level === 'propose'
        ? ['read', 'propose']
        : area === 'decisions'
          ? ['read', 'apply']
          : ['read', 'propose', 'apply'];
  return [
    ...others,
    {
      area,
      verbs,
      direct: level === 'direct',
      global: previous?.global ?? true,
      projects: previous?.projects ?? [],
    },
  ];
};

export const grantNeedsConfirmation = (grants: readonly EditableGrant[]) =>
  grants.some(
    grant =>
      grant.direct ||
      grant.area === 'all' ||
      grant.area === 'decisions' ||
      grant.area === 'authority',
  );

const listed = (areas: string[]) =>
  areas.length < 2
    ? (areas[0] ?? '')
    : `${areas.slice(0, -1).join(', ')} and ${areas.at(-1)}`;

const byLevel = (grants: readonly EditableGrant[], level: AccessLevel) =>
  grants
    .filter(grant => grant.area !== 'decisions' && levelOf(grant) === level)
    .map(grant => grantAreaLabels[grant.area].toLowerCase());

export const grantSummary = (grants: readonly EditableGrant[]) => {
  const all = grants.find(grant => grant.area === 'all');
  if (all)
    return levelOf(all) === 'direct'
      ? 'All areas without asking'
      : `All areas · ${accessLabels[levelOf(all)].toLowerCase()}`;
  const parts = (['direct', 'apply', 'propose', 'read'] as const).flatMap(
    level => {
      const areas = byLevel(grants, level);
      if (!areas.length) return [];
      const head = accessLabels[level];
      return [
        `${head}: ${areas.slice(0, 3).join(', ')}${areas.length > 3 ? ` +${areas.length - 3}` : ''}`,
      ];
    },
  );
  const decisions = grants.find(grant => grant.area === 'decisions');
  if (decisions)
    parts.push(
      levelOf(decisions) === 'apply' ? 'Answers decisions' : 'Sees decisions',
    );
  return parts.join(' · ') || 'No access';
};

export const grantStatement = (grants: readonly EditableGrant[]) => {
  const all = grants.find(grant => grant.area === 'all');
  if (all)
    return {
      direct:
        'This device can change every setting on this computer and answer pending decisions without asking you.',
      apply:
        'This device can read every setting, apply low-risk changes at once and propose everything else for your confirmation.',
      propose:
        'This device can read every setting and propose changes for your confirmation.',
      read: 'This device can read every setting on this computer.',
      none: '',
    }[levelOf(all)];
  const phrases: { verb: string; level: AccessLevel; tail: string }[] = [
    { verb: 'change', level: 'direct', tail: ' without asking you' },
    {
      verb: 'propose changes to',
      level: 'apply',
      tail: ', applying low-risk ones at once',
    },
    { verb: 'propose changes to', level: 'propose', tail: '' },
    { verb: 'read', level: 'read', tail: '' },
  ];
  const clauses = phrases.flatMap(({ verb, level, tail }) => {
    const areas = byLevel(grants, level);
    return areas.length ? [`${verb} ${listed(areas)}${tail}`] : [];
  });
  const decisions = grants.find(grant => grant.area === 'decisions');
  if (decisions)
    clauses.push(
      levelOf(decisions) === 'apply'
        ? 'answer pending decisions for you'
        : 'see pending decisions',
    );
  return clauses.length
    ? `This device can ${listed(clauses)}.`
    : 'Choose what this device may do.';
};

export const invalidGrants = (grants: readonly EditableGrant[]) =>
  !grants.length ||
  grants.some(
    grant => !grant.verbs.length || (!grant.global && !grant.projects.length),
  );
