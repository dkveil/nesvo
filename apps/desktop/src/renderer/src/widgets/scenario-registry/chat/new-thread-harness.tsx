import { useState } from 'react';
import type { Computer, DesktopApi } from '@nesvo/contracts';
import type { ProviderStates } from '@/entities/session';
import type { FileReference } from '@/features/file-mentions/references';
import { NewThread, type ThreadSetup } from '@/features/new-thread';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { buildProviderStates } from '../fixtures/provider-states';
import { PROJECT_DIRECTORY } from '../fixtures/sessions';
import { stubApi, stubWorkflowsApi } from '../fixtures/stub-api';

type NewThreadHarnessProps = {
  context: ScenarioContext;
  setup?: Partial<ThreadSetup>;
  statuses?: ProviderStates;
  computers?: Computer[];
  defaultFolders?: Record<string, string | null>;
  gitRepository?: boolean;
  busyReason?: string;
  draft?: string;
  hostApi?: Partial<DesktopApi>;
};

const noop = () => undefined;

export const NewThreadHarness = ({
  context,
  setup: setupOverrides = {},
  statuses,
  computers = [localComputer()],
  defaultFolders = {},
  gitRepository = true,
  busyReason = '',
  draft: initialDraft = '',
  hostApi = {},
}: NewThreadHarnessProps) => {
  const [setup, setSetup] = useState<ThreadSetup>({
    hostId: 'local',
    provider: 'Codex',
    profileId: null,
    model: 'gpt-5.5',
    effort: 'medium',
    mode: 'read-only',
    directory: PROJECT_DIRECTORY,
    ...setupOverrides,
  });
  const [draft, setDraft] = useState(initialDraft);
  const [references, setReferences] = useState<FileReference[]>([]);
  return (
    <NewThread
      setup={setup}
      draft={draft}
      onDraft={setDraft}
      attachments={{
        items: [],
        notice: '',
        api: stubApi(),
        onAdd: noop,
        onPlace: noop,
        onRemove: noop,
        onNotice: noop,
      }}
      references={{ items: references, onChange: setReferences }}
      onSetupChange={setSetup}
      computers={computers}
      defaultFolders={defaultFolders}
      statuses={statuses ?? buildProviderStates(context.clock)}
      profiles={[]}
      onRefreshProvider={noop}
      onManageComputers={noop}
      busyReason={busyReason}
      gitRepository={gitRepository}
      hostApi={stubApi({ workflows: stubWorkflowsApi(), ...hostApi })}
      onAdopted={noop}
      onStart={async () => undefined}
      onStartWorkflow={async () => 'started'}
    />
  );
};
