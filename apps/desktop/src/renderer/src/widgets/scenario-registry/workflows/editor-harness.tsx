import { useMemo, type ComponentProps } from 'react';
import type {
  Computer,
  DefinitionCatalog,
  DesktopApi,
  DesktopScheduledJob,
  StartWorkflowTaskInput,
} from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import WorkflowGraphEditor from '@/widgets/workflow-graph-editor';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { stubScheduledJobsApi, stubWorkflowsApi } from '../fixtures/stub-api';
import { emptyLessons } from './memory-fixtures';
import { PreloadScope, type PreloadOverrides } from './preload-scope';

type EditorProps = ComponentProps<typeof WorkflowGraphEditor>;

const noop = () => undefined;
const unsubscribe = () => noop;

export type EditorHarnessProps = {
  context: ScenarioContext;
  catalog: DefinitionCatalog;
  workflowName: string | null;
  draft?: EditorProps['draft'];
  workflows?: Partial<DesktopApi['workflows']>;
  jobs?: DesktopScheduledJob[];
  computers?: Computer[];
  statuses?: ProviderStates;
  runOverlay?: EditorProps['runOverlay'];
  assistantAdded?: string[];
  onRun?: (input: StartWorkflowTaskInput) => Promise<void>;
  share?: boolean;
  dock?: EditorProps['dock'];
  preload?: PreloadOverrides;
};

export const EditorHarness = ({
  context,
  catalog,
  workflowName,
  draft,
  workflows = {},
  jobs = [],
  computers = [localComputer()],
  statuses,
  runOverlay,
  assistantAdded,
  onRun,
  share = true,
  dock,
  preload = {},
}: EditorHarnessProps) => {
  const api = useMemo(
    () =>
      stubWorkflowsApi({
        listDefinitions: async () => catalog,
        ...workflows,
      }),
    [catalog, workflows],
  );
  const scheduledJobsApi = useMemo(
    () => stubScheduledJobsApi({ list: async () => jobs }),
    [jobs],
  );
  const overrides = useMemo<PreloadOverrides>(
    () => ({
      subscribe: unsubscribe,
      readLessons: async () => emptyLessons(context.clock),
      ...preload,
      workflows: {
        listDefinitions: api.listDefinitions,
        ...preload.workflows,
      },
    }),
    [api, context.clock, preload],
  );
  return (
    <PreloadScope overrides={overrides}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <WorkflowGraphEditor
          hostId={computers[0]?.id ?? 'local'}
          directory={PROJECT_DIRECTORY}
          workflowName={workflowName}
          catalog={catalog}
          draft={draft}
          api={api}
          scheduledJobsApi={scheduledJobsApi}
          computers={computers}
          statuses={statuses ?? buildProviderStates(context.clock)}
          runPermissions={{ fullAccessEnabled: false }}
          runOverlay={runOverlay}
          assistantAdded={assistantAdded}
          onClose={noop}
          onRun={onRun ?? (async () => undefined)}
          onShare={share ? noop : undefined}
          dock={dock}
        />
      </div>
    </PreloadScope>
  );
};
