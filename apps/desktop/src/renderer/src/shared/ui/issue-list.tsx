import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { InlineCode } from '@/shared/ui/inline-code';
import { ListGroup } from '@/shared/ui/list-group';
import { StatusMessage } from '@/shared/ui/status-message';

type Issue = {
  severity: 'error' | 'warning';
  message: string;
  line?: number | null;
  field?: string;
  choices?: readonly string[];
};
export function IssueList({
  issues,
  label,
  onSelectLine,
}: {
  issues: Issue[];
  label: string;
  onSelectLine?: (line: number) => void;
}) {
  if (!issues.length) return null;
  return (
    <ListGroup aria-label={label}>
      {issues.map((issue, index) => (
        <li key={index} className="space-y-1 py-1.5">
          {(issue.field || issue.line) && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {issue.field && <InlineCode>{issue.field}</InlineCode>}
              {issue.line &&
                (onSelectLine ? (
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => onSelectLine(issue.line!)}
                  >
                    Line {issue.line}
                  </Button>
                ) : (
                  <span>Line {issue.line}</span>
                ))}
            </div>
          )}
          <StatusMessage
            tone={issue.severity === 'error' ? 'error' : 'warning'}
          >
            {issue.message}
          </StatusMessage>
          {!!issue.choices?.length && (
            <Disclosure
              mode="native"
              title="Allowed values"
              triggerTone="muted"
            >
              <ul className="flex flex-wrap gap-1.5">
                {issue.choices.map(value => (
                  <li key={value}>
                    <Badge>
                      <InlineCode>{value}</InlineCode>
                    </Badge>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
        </li>
      ))}
    </ListGroup>
  );
}
