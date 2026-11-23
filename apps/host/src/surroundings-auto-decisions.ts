import { createHash } from 'node:crypto';
import type { ConfigurationChange, ConfigurationValue } from '@nesvo/contracts';
import type {
  SurroundingsDecisionRequest,
  SurroundingsDecisionResolver,
} from './surroundings-decisions';
import type { ConfigurationChanges } from './workflows/configuration-changes';

const decisionActionId = (change: ConfigurationChange) => {
  const hex = createHash('sha256')
    .update(`${change.id}:${change.revision}:surroundings-allow`)
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

export const surroundingsRequests = (
  change: ConfigurationChange,
  draft: ConfigurationValue | null,
): SurroundingsDecisionRequest[] => {
  const target = change.target;
  const risk = change.classification === 'authority' ? 'authority' : 'routine';
  if (target.area === 'watchers') {
    const requests: SurroundingsDecisionRequest[] = [
      { category: 'watcher-command', scope: target.id, risk },
    ];
    if (draft?.kind === 'watchers' && draft.value.startWithApp)
      requests.push({
        category: 'watcher-start-with-app',
        scope: target.id,
        risk: 'authority',
      });
    return requests;
  }
  if (target.area === 'external-wake')
    return [
      draft?.kind === 'external-wake' && draft.value.writeCapable
        ? { category: 'watcher-write-wake', scope: target.id, risk }
        : { category: 'watcher-routing', scope: target.id, risk },
    ];
  if (target.area === 'setup-review') {
    if (target.id.startsWith('github/'))
      return [{ category: 'profile-repository', scope: target.id, risk }];
    if (target.id.startsWith('externalMessages/'))
      return [
        { category: 'watcher-command', scope: target.id, risk: 'authority' },
      ];
  }
  return [];
};

export const autoDecideSurroundings = async (
  change: ConfigurationChange,
  configuration: Pick<ConfigurationChanges, 'draft' | 'decide'>,
  resolve: SurroundingsDecisionResolver,
) => {
  if (change.status !== 'pending' || change.source.kind === 'owner') return;
  const draft = configuration.draft(change);
  const requests = surroundingsRequests(change, draft);
  if (
    !requests.length ||
    requests.some(request => resolve(request) !== 'allow')
  )
    return;
  await configuration.decide(
    {
      id: change.id,
      revision: change.revision,
      actionId: decisionActionId(change),
      decision: 'accept',
      confirmAuthority: true,
      reviewRevocation: false,
    },
    'system',
  );
};
