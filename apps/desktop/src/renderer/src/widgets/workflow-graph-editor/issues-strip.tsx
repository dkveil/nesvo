import { Text } from '@/shared/ui/text';
import { List, ListItem } from '@/shared/ui/list';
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
    <PanelStrip role={banner ? 'alert' : 'status'} data-editor-issues>
      {banner && (
        <Text
          size="xs"
          tone="error"
          breakAnywhere
          as="p"
          className="flex items-center gap-2"
        >
          <StatusIcon status="error" className="size-3.5" />
          {banner}
        </Text>
      )}
      {listed && (
        <List
          aria-label="Validation issues"
          className="max-h-32 space-y-0.5 overflow-y-auto"
        >
          {issues.map((issue, index) => {
            const error = issue.severity === 'error';
            return (
              <ListItem
                key={`${issue.message}-${index}`}
                className="flex items-start gap-2"
              >
                <StatusIcon
                  status={error ? 'error' : 'warning'}
                  label={error ? 'Error' : 'Warning'}
                  className="mt-1 size-3.5"
                />
                <Text size="xs" relaxed breakAnywhere className="min-w-0">
                  {issue.message}
                </Text>
              </ListItem>
            );
          })}
          {issues.length === 0 && (
            <ListItem>
              <Text size="xs" tone="muted">
                No issues.
              </Text>
            </ListItem>
          )}
        </List>
      )}
    </PanelStrip>
  );
}
