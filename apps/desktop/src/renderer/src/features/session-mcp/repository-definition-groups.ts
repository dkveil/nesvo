import type { Tone } from '@/entities/status/tone';
import type { McpRepositoryDefinition } from '@nesvo/contracts';

const definitionKinds = [
  { label: 'Instructions', pattern: /(^|:)instructions:/ },
  { label: 'MCP servers', pattern: /(^|:)server:|^mcp:/ },
  { label: 'Hooks', pattern: /(^|:)hook:|^hook:|(^|:)hooks-disabled$/ },
  { label: 'Commands', pattern: /(^|:)commands$/ },
  { label: 'Subagents', pattern: /(^|:)agents$/ },
  { label: 'Skills', pattern: /(^|:)skills$/ },
  { label: 'Output styles', pattern: /(^|:)output-styles$/ },
  { label: 'Settings', pattern: /(^|:)settings:/ },
  { label: 'Inbox rules', pattern: /(^|:)inbox-rule:/ },
] as const;

const otherKind = 'Other definitions';

export type RepositoryDefinitionGroup = {
  label: string;
  definitions: McpRepositoryDefinition[];
};

export const groupRepositoryDefinitions = (
  definitions: McpRepositoryDefinition[],
): RepositoryDefinitionGroup[] => {
  const groups = new Map<string, McpRepositoryDefinition[]>(
    [...definitionKinds.map(kind => kind.label), otherKind].map(label => [
      label,
      [],
    ]),
  );
  for (const definition of definitions) {
    const label =
      definitionKinds.find(kind => kind.pattern.test(definition.id))?.label ??
      otherKind;
    groups.get(label)?.push(definition);
  }
  return [...groups]
    .filter(([, members]) => members.length)
    .map(([label, members]) => ({ label, definitions: members }));
};

const redundantKindSegment = /^(Project|Local) (MCP server|hooks)$/;

export const definitionMeta = (detail: string) =>
  detail
    .split(' · ')
    .map(segment => segment.trim().replace(redundantKindSegment, '$1'))
    .filter(Boolean);

export const changeBadges = {
  added: { label: 'New', tone: 'info' },
  changed: { label: 'Changed', tone: 'warning' },
  removed: { label: 'Removed', tone: 'neutral' },
} as const satisfies Record<
  NonNullable<McpRepositoryDefinition['change']>,
  { label: string; tone: Tone }
>;

export const approvalBadges = {
  approved: { label: 'Approved', tone: 'neutral' },
  withheld: { label: 'Withheld', tone: 'warning' },
  advisory: { label: 'Advisory', tone: 'neutral' },
} as const satisfies Record<
  NonNullable<McpRepositoryDefinition['approval']>,
  { label: string; tone: Tone }
>;
