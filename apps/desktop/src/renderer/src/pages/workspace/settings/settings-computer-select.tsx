import { ComputerSelect } from '@/entities/computer/computer-select';
import type { useSessions } from '../use-sessions';
import type { Dispatch, SetStateAction } from 'react';

type SettingsComputerSelectProps = {
  store: ReturnType<typeof useSessions>;
  settingsHostId: string;
  setAccountSettingsHostId: Dispatch<SetStateAction<string | undefined>>;
};

export function SettingsComputerSelect({
  store,
  settingsHostId,
  setAccountSettingsHostId,
}: SettingsComputerSelectProps) {
  return (
    <ComputerSelect
      computers={store.computers}
      value={settingsHostId}
      onChange={setAccountSettingsHostId}
      aria-label="Account computer"
      className="w-52"
      hideSingle
    />
  );
}
