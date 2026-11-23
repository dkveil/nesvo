import { useState } from 'react';
import { Toast, ToastRegion } from '@/shared/ui/toast';
import { useDesktopUpdates } from './use-desktop-updates';

export function UpdateReadyToast() {
  const api = window.nesvo.updates;
  const { status, run } = useDesktopUpdates(api);
  const [dismissedVersion, setDismissedVersion] = useState<string>();
  if (status?.phase !== 'ready' || dismissedVersion === status.availableVersion)
    return null;
  return (
    <ToastRegion
      label="Desktop updates"
      className="top-12 right-4 bottom-auto left-auto items-end px-0"
    >
      <Toast
        title="Update ready"
        description={`Nesvo ${status.availableVersion}`}
        action={{
          label: 'Restart to install',
          onClick: () => run(api.restart),
        }}
        onDismiss={() => setDismissedVersion(status.availableVersion)}
        dismissLabel="Dismiss update notification"
      />
    </ToastRegion>
  );
}
