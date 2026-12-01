import type { ComponentProps } from 'react';
import type { Computer } from '@nesvo/contracts';
import { useScheduledJobs } from '@/pages/workspace/operations/automations/use-scheduled-jobs';
import { AutomationDetail } from '@/widgets/automations/automation-detail';

type HistoryProps = Omit<
  ComponentProps<typeof AutomationDetail>,
  | 'runs'
  | 'runsLoading'
  | 'runsError'
  | 'hasMoreRuns'
  | 'onLoadMore'
  | 'onRetryRuns'
> & {
  computers: Computer[];
};

export const AutomationHistory = ({ computers, ...props }: HistoryProps) => {
  const { runs, loadRuns } = useScheduledJobs(computers);
  const history = runs(props.job);
  return (
    <AutomationDetail
      {...props}
      runs={history.runs}
      runsLoading={history.loading}
      runsError={history.error}
      hasMoreRuns={!!history.nextCursor}
      onLoadMore={() => void loadRuns(props.job, history.nextCursor)}
      onRetryRuns={() => void loadRuns(props.job)}
    />
  );
};
