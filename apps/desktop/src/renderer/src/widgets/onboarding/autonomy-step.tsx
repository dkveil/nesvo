import type { Computer } from '@nesvo/contracts';
import { AutonomySettings } from '@/features/computer-autonomy/autonomy-settings';
import { useComputerAutonomy } from '@/features/computer-autonomy/use-computer-autonomy';
import { SettingsRows } from '@/shared/ui/settings-section';
import { DiskSpaceSetting } from '@/widgets/settings/disk-space-setting';
import { RestrictionsSettings } from '@/widgets/settings/restrictions-settings';
import { chooseAutonomyFolder } from '@/features/computer-autonomy/use-computer-autonomy';

type Props = { computer: Computer | undefined };

export function AutonomyStep({ computer }: Props) {
  const autonomy = useComputerAutonomy(computer ? [computer] : []);
  const hostId = computer?.id ?? 'local';
  return (
    <div className="space-y-4">
      <AutonomySettings
        chooseDirectory={chooseAutonomyFolder}
        onboarding
        view={autonomy.view(hostId)}
        loading={autonomy.supported(hostId)}
        local={hostId === 'local'}
        computerName={computer?.name ?? 'Local'}
        sessions={[]}
        automations={[]}
        onExecute={input => autonomy.execute(hostId, input)}
        onHistory={() => undefined}
      />
      <RestrictionsSettings onboarding />
      {computer && (
        <SettingsRows>
          <DiskSpaceSetting computer={computer} showComputer={false} />
        </SettingsRows>
      )}
    </div>
  );
}
