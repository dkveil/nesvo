import { PanelStrip } from '@/shared/ui/panel';
import { StatusIcon } from '@/entities/status';
import type { DocumentIssue } from '@/entities/workflow-graph';

type Props = {
  issues: DocumentIssue[];
  banner: string | null;
  open: boolean;
};

export function IssuesStrip({ issues, banner, open }: Props) {
  const listed = open || !!banner;
  if (!listed || (!banner && issues.length === 0)) return null;
  return (
    <PanelStrip
      role={banner ? 'alert' : 'status'}
      data-editor-issues
      className="text-xs"
    >
      {banner && (
        <p className="flex items-center gap-2 text-error-foreground [overflow-wrap:anywhere]">
          <StatusIcon status="error" className="size-3.5" />
          {banner}
        </p>
      )}
      {listed && (
        <ul
          aria-label="Validation issues"
          className="max-h-32 space-y-0.5 overflow-y-auto"
        >
          {issues.map((issue, index) => {
            const error = issue.severity === 'error';
            return (
              <li
                key={`${issue.message}-${index}`}
                className="flex items-start gap-2 leading-5"
              >
                <StatusIcon
                  status={error ? 'error' : 'warning'}
                  label={error ? 'Error' : 'Warning'}
                  className="mt-1 size-3.5"
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {issue.message}
                </span>
              </li>
            );
          })}
          {issues.length === 0 && (
            <li className="text-muted-foreground">No issues.</li>
          )}
        </ul>
      )}
    </PanelStrip>
  );
}
