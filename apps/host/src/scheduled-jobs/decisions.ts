export type AutomationDecisionCategory =
  | 'definition-approval'
  | 'tool-call'
  | 'full-access'
  | 'profile-entry'
  | 'concurrent-run';

export type AutomationDecisionRisk = 'routine' | 'network' | 'destructive';

export type AutomationDecisionRequest = {
  category: AutomationDecisionCategory;
  scope: { scheduledJobId: string; directory: string };
  risk: AutomationDecisionRisk;
};

export type AutomationDecision = 'ask' | 'allow';

export type AutomationDecisionResolver = (
  request: AutomationDecisionRequest,
) => AutomationDecision;

export const resolveAutomationDecision: AutomationDecisionResolver = () =>
  'ask';
