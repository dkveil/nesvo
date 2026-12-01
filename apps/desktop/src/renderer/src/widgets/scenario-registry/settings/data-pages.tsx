import { sessionGroupListSchema, type Computer } from '@nesvo/contracts';
import { SettingsSection } from '@/shared/ui/settings-section';
import { DataPrivacySettings } from '@/widgets/settings/data-privacy-settings';
import { DataSettings } from '@/widgets/settings/data-settings';
import { DiskSpaceSetting } from '@/widgets/settings/disk-space-setting';
import { ToolPathSetting } from '@/widgets/settings/tool-path-setting';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { buildGroup } from '../fixtures/housekeeping';
import { diskSpaceRead, toolPathRead } from './configuration-fixtures';
import {
  resolved,
  settingsApi,
  type SettingsApiOverrides,
} from './settings-api';
import { SettingsFrame } from './settings-frame';
import { settingsId } from './settings-fixtures';

const CLIENTS_GROUP_ID = settingsId(41);
const RESEARCH_GROUP_ID = settingsId(42);

export type DataPageProps = {
  computers?: Computer[];
  overrides?: SettingsApiOverrides;
};

export const DataPage = ({
  computers = [localComputer()],
  overrides,
}: DataPageProps) => (
  <SettingsFrame
    page="data"
    api={settingsApi({
      transcriptRetention: resolved({ days: 30, purgedSessions: 0 }),
      listSessionGroups: resolved(
        sessionGroupListSchema.parse({ revision: 1, groups: [] }),
      ),
      listOrphanedSessionWorktrees: resolved([]),
      ...overrides,
    })}
  >
    {preload => <DataSettings api={preload} computers={computers} />}
  </SettingsFrame>
);

const groups = (context: ScenarioContext) =>
  sessionGroupListSchema.parse({
    revision: 3,
    groups: [
      buildGroup({
        clock: context.clock,
        id: CLIENTS_GROUP_ID,
        name: 'Clients',
      }),
      buildGroup({
        clock: context.clock,
        id: RESEARCH_GROUP_ID,
        name: 'Research',
        parentId: CLIENTS_GROUP_ID,
      }),
    ],
  });

type PrivacyPageProps = {
  context: ScenarioContext;
  days?: number | null;
  localConnected?: boolean;
  overrides?: SettingsApiOverrides;
};

export const PrivacyPage = ({
  context,
  days = 30,
  localConnected = true,
  overrides,
}: PrivacyPageProps) => (
  <SettingsFrame
    page="data"
    api={settingsApi({
      transcriptRetention: resolved({ days, purgedSessions: 0 }),
      listSessionGroups: resolved(groups(context)),
      ...overrides,
    })}
  >
    {preload => (
      <DataPrivacySettings api={preload} localConnected={localConnected} />
    )}
  </SettingsFrame>
);

type FilesPageProps = {
  computer?: Computer;
  overrides?: SettingsApiOverrides;
  kind: 'disk' | 'path';
};

export const FilesPage = ({
  computer = localComputer(),
  overrides,
  kind,
}: FilesPageProps) => (
  <SettingsFrame
    page="about"
    api={settingsApi({
      configuration: {
        diskSpace: resolved(diskSpaceRead(5)),
        toolPath: resolved(toolPathRead(['~/tools/bin'])),
        ...overrides?.configuration,
      },
    })}
  >
    {() =>
      kind === 'disk' ? (
        <SettingsSection title="Files">
          <DiskSpaceSetting computer={computer} showComputer={false} />
        </SettingsSection>
      ) : (
        <SettingsSection title="Command line tools">
          <ToolPathSetting computer={computer} showComputer={false} />
        </SettingsSection>
      )
    }
  </SettingsFrame>
);
