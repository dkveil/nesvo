import { createContext, useContext } from 'react';
import type { DesktopApi, WorkflowsApi } from '@nesvo/contracts';

export type WorkflowGateHost = Pick<
  WorkflowsApi,
  'decideGate' | 'getRun' | 'assistantUndo'
> &
  Pick<DesktopApi, 'gateRules'>;

export const desktopWorkflowGateHost: WorkflowGateHost = {
  decideGate: (...args) => window.nesvo.workflows.decideGate(...args),
  getRun: (...args) => window.nesvo.workflows.getRun(...args),
  assistantUndo: (...args) => window.nesvo.workflows.assistantUndo(...args),
  gateRules: (...args) => window.nesvo.gateRules(...args),
};

export const WorkflowGateHostContext = createContext<WorkflowGateHost>(
  desktopWorkflowGateHost,
);

export function useWorkflowGateHost() {
  return useContext(WorkflowGateHostContext);
}
