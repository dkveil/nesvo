import { ComputerSelect } from '@/entities/computer/computer-select';
import type { Dispatch, SetStateAction } from 'react';
import type { WorkspaceStore } from '@/pages/workspace/model/types';

type SettingsComputerSelectProps = {
  store: WorkspaceStore;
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
