import { useState, type ReactNode } from 'react';
import type { ResolvedGateRule, ResolvedStep } from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import { stepDraftOf, type StepDraft } from '@/entities/workflow-graph';
import {
  StepInspector,
  type InspectorIssue,
  type InspectorMode,
} from '@/widgets/workflow-graph-editor/inspector';
import { InspectorGateRules } from '@/widgets/workflow-graph-editor/inspector/gate-rules';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { buildCatalog } from './workflow-catalog';
import { PreloadScope } from './preload-scope';

const noop = () => undefined;

type StepHarnessProps = {
  step: ResolvedStep | StepDraft;
  mode?: InspectorMode;
  usedBy?: string[];
  statuses?: ProviderStates;
  issues?: InspectorIssue[];
  renamable?: boolean;
  afterFields?: ReactNode;
};

const draftOf = (step: ResolvedStep | StepDraft): StepDraft =>
  'source' in step ? stepDraftOf(step) : step;

export const StepHarness = ({
  step,
  mode = 'edit',
  usedBy = [],
  statuses,
  issues = [],
  renamable = false,
  afterFields,
}: StepHarnessProps) => {
  const [draft, setDraft] = useState(() => draftOf(step));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <StepInspector
        step={draft}
        mode={mode}
        renamable={renamable}
        afterFields={afterFields}
        usedBy={usedBy}
        hostId="local"
        statuses={statuses}
        directory={PROJECT_DIRECTORY}
        issues={issues}
        onChange={setDraft}
        onSave={noop}
        onDelete={noop}
      />
    </div>
  );
};

export const GateRulesSlot = ({
  step,
  rules,
}: {
  step: string;
  rules: ResolvedGateRule[];
}) => (
  <PreloadScope
    overrides={{
      subscribe: () => noop,
      workflows: {
        listDefinitions: async () => buildCatalog({ gateRules: rules }),
      },
    }}
  >
    <InspectorGateRules
      initial={rules}
      directory={PROJECT_DIRECTORY}
      hostId="local"
      step={step}
      workflow="standard"
    />
  </PreloadScope>
);
