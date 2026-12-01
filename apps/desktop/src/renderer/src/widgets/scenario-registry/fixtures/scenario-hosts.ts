import type { WorkflowGateHost } from '@/features/workflow-gate-decision/workflow-gate-host';
import type { SkillApi } from '@/features/select-skill/skill-api-context';

const pending = () => new Promise<never>(() => undefined);

export const scenarioGateHost = (
  overrides: Partial<WorkflowGateHost> = {},
): WorkflowGateHost => ({
  decideGate: pending,
  getRun: pending,
  assistantUndo: pending,
  gateRules: pending,
  ...overrides,
});

export const scenarioSkillApi: SkillApi = {
  discoverSkills: pending,
  listClaudeCommands: pending,
};

export const openNothing = () => undefined;
