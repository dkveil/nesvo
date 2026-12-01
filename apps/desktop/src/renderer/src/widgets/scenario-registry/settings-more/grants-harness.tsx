import { useState } from 'react';
import type { EditableGrant } from '@/widgets/settings/configuration-device-grant-rules';
import { DeviceGrantsEditor } from '@/widgets/settings/configuration-device-grants';

type GrantsHarnessProps = { initial: EditableGrant[] };

export const GrantsHarness = ({ initial }: GrantsHarnessProps) => {
  const [grants, setGrants] = useState(initial);
  return (
    <DeviceGrantsEditor
      areas={['inbox-rules', 'workflows', 'authority', 'watchers']}
      grants={grants}
      decisionsAvailable
      onChange={setGrants}
    />
  );
};
