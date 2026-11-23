import type { ConfigurationChange } from '@nesvo/contracts';
import { decisionId } from './service';
import type { PendingDecision } from './session-decisions';

export function configurationDecision(
  change: ConfigurationChange,
): PendingDecision[] {
  if (change.status !== 'pending') return [];
  const key = `configuration/${change.id}/${change.revision}`;
  const project =
    'scope' in change.target && change.target.scope.kind === 'project'
      ? change.target.scope.root
      : null;
  return [
    {
      category: 'configuration-change',
      key,
      summary: `${change.operation === 'delete' ? 'Remove' : 'Change'} ${change.label ?? change.target.area}`,
      subject: { project },
      undo: 'Settings › Change history',
      ...(change.classification === 'authority'
        ? { open: 'This change needs your confirmation in the desktop.' }
        : {}),
      request: {
        method: 'decide-config-proposal',
        input: {
          id: change.id,
          revision: change.revision,
          actionId: decisionId(key),
          decision: 'accept',
          confirmAuthority: false,
          reviewRevocation: false,
        },
      },
    },
  ];
}
