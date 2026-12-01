import type { DesktopApi, DesktopScheduledJob } from '@nesvo/contracts';

const pending = () => new Promise<never>(() => undefined);

export const scheduledJobsStub = (
  jobs: DesktopScheduledJob[],
): DesktopApi['scheduledJobs'] => ({
  list: async () => jobs,
  decideStart: pending,
  resolve: pending,
  save: pending,
  setActive: pending,
  delete: pending,
  runNow: pending,
  listRuns: pending,
});
