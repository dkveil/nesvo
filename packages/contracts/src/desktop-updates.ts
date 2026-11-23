import { z } from 'zod';

export const desktopUpdateStatusSchema = z.strictObject({
  phase: z.enum([
    'disabled',
    'idle',
    'checking',
    'current',
    'available',
    'downloading',
    'ready',
    'restarting',
    'error',
  ]),
  automaticDownload: z.boolean(),
  availableVersion: z.string().optional(),
  detail: z.string().optional(),
});

export type DesktopUpdateStatus = z.infer<typeof desktopUpdateStatusSchema>;

export type DesktopUpdatesApi = {
  status: () => Promise<DesktopUpdateStatus>;
  subscribe: (listener: (status: DesktopUpdateStatus) => void) => () => void;
  check: () => Promise<void>;
  download: () => Promise<void>;
  setAutomaticDownload: (enabled: boolean) => Promise<void>;
  restart: () => Promise<void>;
};
