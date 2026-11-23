export type SurroundingsDecisionCategory =
  | 'watcher-command'
  | 'watcher-start'
  | 'watcher-start-with-app'
  | 'watcher-write-wake'
  | 'watcher-routing'
  | 'profile-repository';

export type SurroundingsDecisionRisk = 'routine' | 'authority';

export type SurroundingsDecisionRequest = {
  category: SurroundingsDecisionCategory;
  scope: string;
  risk: SurroundingsDecisionRisk;
};

export type SurroundingsDecision = 'ask' | 'allow';

export type SurroundingsDecisionResolver = (
  request: SurroundingsDecisionRequest,
) => SurroundingsDecision;

export const resolveSurroundingsDecision: SurroundingsDecisionResolver = () =>
  'ask';
