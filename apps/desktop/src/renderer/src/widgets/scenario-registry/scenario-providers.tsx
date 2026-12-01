import type { ReactNode } from 'react';
import { SkillApiContext } from '@/features/select-skill/skill-api-context';
import { WorkflowGateHostContext } from '@/features/workflow-gate-decision/workflow-gate-host';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { ExternalLinkContext } from '@/widgets/conversation/external-link-context';
import {
  openNothing,
  scenarioGateHost,
  scenarioSkillApi,
} from './fixtures/scenario-hosts';

const gateHost = scenarioGateHost();

export const ScenarioProviders = ({ children }: { children: ReactNode }) => (
  <TooltipProvider>
    <ExternalLinkContext.Provider value={openNothing}>
      <WorkflowGateHostContext.Provider value={gateHost}>
        <SkillApiContext.Provider value={scenarioSkillApi}>
          {children}
        </SkillApiContext.Provider>
      </WorkflowGateHostContext.Provider>
    </ExternalLinkContext.Provider>
  </TooltipProvider>
);
