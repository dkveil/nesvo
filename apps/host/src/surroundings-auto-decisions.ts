import type { ConfigurationChange, ConfigurationValue } from '@nesvo/contracts';
import type { SurroundingsDecisionRequest } from './surroundings-decisions';

export const surroundingsRequests = (
  change: ConfigurationChange,
  draft: ConfigurationValue | null,
): SurroundingsDecisionRequest[] => {
  const target = change.target;
  const risk = change.classification === 'authority' ? 'authority' : 'routine';
  if (target.area === 'watchers' && change.operation !== 'delete') {
    const requests: SurroundingsDecisionRequest[] = [
      { category: 'watcher-command', scope: target.id, risk: 'routine' },
    ];
    if (draft?.kind === 'watchers' && draft.value.startWithApp)
      requests.push({
        category: 'watcher-start-with-app',
        scope: target.id,
        risk: 'routine',
      });
    return requests;
  }
  if (target.area === 'external-wake' && change.operation !== 'delete')
    return [
      draft?.kind === 'external-wake' && draft.value.writeCapable
        ? {
            category: 'watcher-write-wake',
            scope: target.id,
            risk: 'authority',
          }
        : { category: 'watcher-routing', scope: target.id, risk: 'routine' },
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
