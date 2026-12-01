import type { ComputerAutonomyResult } from '@nesvo/contracts';
import { AutonomySettings } from '@/features/computer-autonomy/autonomy-settings';
import type { AutonomyView } from '@/features/computer-autonomy/use-computer-autonomy';
import { SettingsFrame } from './settings-frame';
import { NIGHTLY_AUTOMATION_ID, RELEASE_SESSION_ID } from './settings-fixtures';

const sessions = [{ id: RELEASE_SESSION_ID, label: 'Release checklist' }];
const automations = [{ id: NIGHTLY_AUTOMATION_ID, label: 'Nightly triage' }];

type AutonomyPageProps = {
  view: AutonomyView | null;
  loading?: boolean;
  onboarding?: boolean;
  onExecute?: () => Promise<ComputerAutonomyResult>;
};

const pendingResult = () => new Promise<never>(() => undefined);

export const AutonomyPage = ({
  view,
  loading = false,
  onboarding,
  onExecute = pendingResult,
}: AutonomyPageProps) => (
  <SettingsFrame page="autonomy">
    {() => (
      <AutonomySettings
        view={view}
        loading={loading}
        local
        computerName="Studio Mac"
        sessions={sessions}
        automations={automations}
        onExecute={onExecute}
        onHistory={() => undefined}
        chooseDirectory={async () => null}
        onboarding={onboarding}
      />
    )}
  </SettingsFrame>
);
