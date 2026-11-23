import type {
  ConfigurationChange,
  ConfigurationGrant,
  ConfigurationGrantArea,
  ConfigurationGrantHint,
} from '@nesvo/contracts';

export type ConfigurationDecisionCategory =
  'configuration-change' | 'pending-decision' | 'device-grant';

export type ConfigurationDecisionRisk = ConfigurationChange['classification'];

export type ConfigurationDecisionScope = {
  area: ConfigurationGrantArea;
  project?: string;
  grants: readonly ConfigurationGrant[] | null;
};

export type ConfigurationDecisionRequest = {
  category: ConfigurationDecisionCategory;
  scope: ConfigurationDecisionScope;
  risk: ConfigurationDecisionRisk;
};

export type ConfigurationDecisionOutcome = 'allow' | 'ask';

function covers(grant: ConfigurationGrant, scope: ConfigurationDecisionScope) {
  if (!grant.verbs.includes('apply')) return false;
  if (grant.area === 'all') return grant.global;
  if (grant.area !== scope.area) return false;
  return scope.project === undefined
    ? grant.global
    : grant.projects.includes(scope.project);
}

export function resolveConfigurationDecision({
  category,
  scope,
  risk,
}: ConfigurationDecisionRequest): ConfigurationDecisionOutcome {
  if (category === 'device-grant' || !scope.grants) return 'ask';
  const matching = scope.grants.filter(grant => covers(grant, scope));
  if (category === 'pending-decision')
    return matching.some(grant => grant.area === 'decisions' || grant.direct)
      ? 'allow'
      : 'ask';
  if (risk === 'direct') return matching.length ? 'allow' : 'ask';
  return matching.some(grant => grant.direct) ? 'allow' : 'ask';
}

export function requiredGrant(
  category: ConfigurationDecisionCategory,
  area: ConfigurationGrantArea,
  risk: ConfigurationDecisionRisk,
): ConfigurationGrantHint {
  return {
    area: category === 'pending-decision' ? 'decisions' : area,
    verb: 'apply',
    direct: category === 'configuration-change' && risk !== 'direct',
  };
}

export function grantMessage(hint: ConfigurationGrantHint) {
  return hint.direct
    ? `Saved as a preview for the owner. A device grant with direct apply for the ${hint.area} area, or for all areas, applies this change without a desktop confirmation.`
    : `Saved as a preview for the owner. An apply grant for the ${hint.area} area applies this change directly.`;
}
